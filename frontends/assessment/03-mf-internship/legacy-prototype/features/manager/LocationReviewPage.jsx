// ===================== LOCATION REVIEW PAGE =====================

function LocationReviewPage() {
  const locations = useStore(s => s.locations || []);
  const users = useStore(s => s.users || []);
  const currentUser = useStore(s => s.currentUser);
  const [activeTab, setActiveTab] = React.useState('inbox');
  const [filter, setFilter] = React.useState('all');
  const [selectedId, setSelectedId] = React.useState(null);
  const [consentPreview, setConsentPreview] = React.useState({ open: false, src: '', name: '', mime: '' });
  const [decisionPopup, setDecisionPopup] = React.useState({ open: false, kind: '', note: '' });

  const studentById = React.useMemo(function () {
    var map = {};
    users.forEach(function (u) {
      map[String(u.id)] = u;
    });
    return map;
  }, [users]);

  const scopedLocations = React.useMemo(function () {
    if (!currentUser) return [];
    var managerSchool = String((currentUser && currentUser.school) || '').trim();
    var managerProvince = String((currentUser && currentUser.province) || '').trim();
    var managerRegion = String((currentUser && currentUser.region) || '').trim();
    return locations.filter(function (loc) {
      var student = studentById[String(loc.studentId || '')];
      if (student && student.role === ROLES.STUDENT) {
        var studentSchool = String(student.school || '').trim();
        var hostSchool = String(student.internshipHostSchool || '').trim();
        var hostedGuest = !!student.internshipGuestActive && hostSchool === managerSchool;
        return studentSchool === managerSchool || hostedGuest;
      }
      return String(loc.province || '').trim() === managerProvince &&
        String(loc.region || '').trim() === managerRegion;
    });
  }, [locations, currentUser, studentById]);

  const reviewableLocations = scopedLocations.filter(function (l) { return l.status && l.status !== 'draft'; });
  const inboxLocations = reviewableLocations.filter(function (l) { return l.status === 'submitted'; });
  const outboxLocations = reviewableLocations.filter(function (l) { return l.status !== 'submitted'; });
  const tabbedLocations = activeTab === 'inbox' ? inboxLocations : outboxLocations;
  const filtered = tabbedLocations.filter(function (l) { return filter === 'all' || l.status === filter; });
  const selected = selectedId ? scopedLocations.find(function (l) { return l.id === selectedId; }) : null;

  function getConsentSource(location) {
    if (!location) return '';
    if (typeof location.consentFileData === 'string' && location.consentFileData) return location.consentFileData;
    if (typeof location.consentFileUrl === 'string' && location.consentFileUrl) return location.consentFileUrl;
    return '';
  }

  function guessConsentMime(location, src) {
    if (location && typeof location.consentFileMime === 'string' && location.consentFileMime) return location.consentFileMime;
    if (typeof src === 'string' && src.indexOf('data:') === 0) {
      const firstPart = src.split(';')[0] || '';
      const mimeFromDataUrl = firstPart.replace('data:', '').trim();
      if (mimeFromDataUrl) return mimeFromDataUrl;
    }
    return '';
  }

  function isImageMime(mime) {
    return String(mime || '').indexOf('image/') === 0;
  }

  function isPdfMime(mime) {
    return String(mime || '') === 'application/pdf';
  }

  function openConsentFile(location) {
    const src = getConsentSource(location);
    if (!src) {
      Actions.showToast('فایل رضایت‌نامه برای مشاهده موجود نیست', 'warning');
      return;
    }
    setConsentPreview({
      open: true,
      src: src,
      name: String((location && location.consentLetterName) || 'رضایت‌نامه'),
      mime: guessConsentMime(location, src)
    });
  }

  function closeConsentPreview() {
    setConsentPreview({ open: false, src: '', name: '', mime: '' });
  }

  function downloadConsentFile(location) {
    const src = getConsentSource(location);
    if (!src) {
      Actions.showToast('فایل رضایت‌نامه برای دانلود موجود نیست', 'warning');
      return;
    }
    const a = document.createElement('a');
    a.href = src;
    a.download = String((location && location.consentLetterName) || 'consent-file');
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function renderConsentPreviewModal() {
    if (!consentPreview.open) return null;
    const mime = consentPreview.mime;
    const isImage = isImageMime(mime);
    const isPdf = isPdfMime(mime) || /\.pdf$/i.test(consentPreview.name);
    return React.createElement(Modal, {
      open: consentPreview.open,
      onClose: closeConsentPreview,
      title: 'پیش‌نمایش رضایت‌نامه',
      size: 'xl',
      footer: React.createElement(Btn, { variant: 'outline', icon: 'download', onClick: function () {
        downloadConsentFile({ consentFileData: consentPreview.src, consentLetterName: consentPreview.name });
      } }, 'دانلود')
    },
      React.createElement('div', { className: 'space-y-3' },
        React.createElement('div', { className: 'text-sm font-semibold text-slate-700' }, consentPreview.name),
        isImage && React.createElement('img', {
          src: consentPreview.src,
          alt: consentPreview.name,
          className: 'w-full max-h-[70vh] object-contain rounded-lg border border-slate-200 bg-slate-50'
        }),
        !isImage && isPdf && React.createElement('iframe', {
          src: consentPreview.src,
          title: consentPreview.name,
          className: 'w-full h-[70vh] rounded-lg border border-slate-200 bg-white'
        }),
        !isImage && !isPdf && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800' },
          'پیش‌نمایش این نوع فایل درون سامانه پشتیبانی نمی‌شود. می‌توانید فایل را دانلود کنید.'
        )
      )
    );
  }

  function openDetail(locationId) {
    setSelectedId(locationId);
  }

  function closeDetail() {
    setSelectedId(null);
    setDecisionPopup({ open: false, kind: '', note: '' });
  }

  function handleApprove(location) {
    Actions.updateLocationStatus(location.id, 'approved', { actorId: currentUser ? currentUser.id : null });
    closeDetail();
  }

  function handleReturn(location, noteInput) {
    const note = String(noteInput || '').trim();
    if (!note) {
      Actions.showToast('برای بازگشت، نوشتن پیام الزامی است.', 'error');
      return;
    }
    Actions.updateLocationStatus(location.id, 'returned', { note: note, actorId: currentUser ? currentUser.id : null });
    closeDetail();
  }

  function openDecisionPopup(kind) {
    if (kind !== 'return') return;
    const label = 'بازگشت جهت اصلاح';
    setDecisionPopup({ open: true, kind: kind, note: '' });
    Actions.showToast('پیام «' + label + '» را در پنجره بازشده وارد کنید.', 'info', { mirrorToNotifications: false });
  }

  function closeDecisionPopup() {
    setDecisionPopup({ open: false, kind: '', note: '' });
  }

  function submitDecisionPopup(location) {
    const note = String(decisionPopup.note || '').trim();
    if (!note) {
      Actions.showToast('لطفا پیام را وارد کنید.', 'error', { mirrorToNotifications: false });
      return;
    }
    if (decisionPopup.kind === 'return') {
      handleReturn(location, note);
      return;
    }
    closeDecisionPopup();
  }

  function renderDecisionPopup(location) {
    if (!decisionPopup.open) return null;
    const title = 'بازگشت جهت اصلاح';
    const placeholder = 'توضیحات اصلاح را بنویسید...';
    const confirmLabel = 'ثبت بازگشت';
    const confirmVariant = 'outline';

    return React.createElement('div', {
      className: 'fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-3 sm:p-4',
      style: { zIndex: 'var(--z-layout-overlay)' }
    },
      React.createElement('div', { className: 'w-full max-w-lg rounded-2xl border border-[var(--border)] bg-white shadow-2xl overflow-hidden slide-up' },
        React.createElement('div', { className: 'px-4 py-3 border-b border-[var(--border)] bg-slate-50 flex items-center justify-between' },
          React.createElement('div', { className: 'font-bold text-slate-800 text-sm' }, title),
          React.createElement('button', {
            onClick: closeDecisionPopup,
            className: 'focus-ring w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center',
            'aria-label': 'بستن'
          }, React.createElement('span', { className: 'material-symbols-outlined text-base' }, 'close'))
        ),
        React.createElement('div', { className: 'p-4 space-y-3' },
          React.createElement('p', { className: 'text-sm text-slate-600' }, 'پیام تصمیم خود را وارد کنید:'),
          React.createElement('textarea', {
            value: decisionPopup.note,
            onChange: function (e) { setDecisionPopup(function (p) { return Object.assign({}, p, { note: e.target.value }); }); },
            placeholder: placeholder,
            className: 'focus-ring w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm resize-none outline-none bg-white',
            rows: 4,
            maxLength: 400
          }),
          React.createElement('div', { className: 'flex items-center justify-end gap-2' },
            React.createElement(Btn, { variant: 'secondary', onClick: closeDecisionPopup }, 'انصراف'),
            React.createElement(Btn, { variant: confirmVariant, onClick: function () { submitDecisionPopup(location); } }, confirmLabel)
          )
        )
      )
    );
  }

  if (selected) {
    const status = selected.status || 'draft';
    const canAct = (status === 'submitted' || status === 'returned') && legacyCanRenderWriteActions('location-review', currentUser);
    return React.createElement(React.Fragment, null,
      React.createElement('div', { className: 'space-y-6 fade-in' },
      LegacyModuleReadOnlyBanner({ route: 'location-review', user: currentUser }),
      React.createElement('button', {
        onClick: closeDetail,
        className: 'focus-ring inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800'
      },
        React.createElement(MIcon, { icon: 'arrow_forward', className: 'text-base' }),
        'بازگشت به لیست بررسی'
      ),

      React.createElement('div', { className: 'flex items-center justify-between flex-wrap gap-3' },
        React.createElement('div', null,
          React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'جزئیات محل کارآموزی'),
          React.createElement('p', { className: 'text-gray-500 text-sm mt-1' }, 'تمام اطلاعات ثبت‌شده هنرجو')
        ),
        React.createElement(StatusBadge, { status: status })
      ),

      React.createElement(Card, { title: 'مشخصات درخواست', padding: false },
        React.createElement('div', { className: 'p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm' },
          [
            { label: 'هنرجو', value: selected.studentName },
            { label: 'کد هنرجو', value: selected.studentId },
            { label: 'تاریخ ثبت', value: selected.createdAt },
            { label: 'تاریخ بروزرسانی', value: selected.updatedAt || '-' },
            { label: 'استان', value: selected.province },
            { label: 'منطقه', value: selected.region },
            { label: 'نام ارگان', value: selected.orgName },
            { label: 'نوع ارگان', value: selected.orgType === 'private' ? 'خصوصی' : 'دولتی' },
            { label: 'زمینه کاری', value: selected.activityField || '-' },
            { label: 'کد شناسایی', value: selected.orgIdentifier || '-' },
            { label: 'شماره تماس ارگان', value: selected.orgPhone || '-' },
            { label: 'سرپرست یا ولی', value: [selected.supervisorFirstName, selected.supervisorLastName].filter(Boolean).join(' ').trim() || selected.guardianName || '-' },
            { label: 'شماره سرپرست یا ولی', value: selected.supervisorPhone || selected.guardianPhone || '-' },
            { label: 'رضایت‌نامه', value: selected.consentLetterName || 'بارگذاری نشده' },
            { label: 'حجم فایل رضایت‌نامه', value: selected.consentFileSize || '-' },
            { label: 'لینک لوکیشن', value: selected.mapLink || '-' }
          ].map(function (item) {
            return React.createElement('div', { key: item.label, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2' },
              React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, item.label),
              React.createElement('div', { className: 'font-semibold text-slate-800 break-words' }, item.value || '-')
            );
          })
        ),
        React.createElement('div', { className: 'px-4 pb-4' },
          React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-slate-50 p-3' },
            React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, 'آدرس کامل'),
            React.createElement('div', { className: 'font-medium text-slate-800 text-sm leading-relaxed' }, selected.orgAddress || '-')
          ),
          getConsentSource(selected) && React.createElement('div', { className: 'mt-3 flex items-center gap-2 flex-wrap' },
            React.createElement(Btn, { size: 'sm', variant: 'secondary', icon: 'visibility', onClick: function () { openConsentFile(selected); } }, 'مشاهده رضایت‌نامه'),
            React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'download', onClick: function () { downloadConsentFile(selected); } }, 'دانلود رضایت‌نامه')
          )
        )
      ),

      selected.correctionNote && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800' },
        React.createElement('div', { className: 'font-semibold mb-1' }, 'توضیح بازگشت'),
        React.createElement('div', null, selected.correctionNote)
      ),


      React.createElement(Card, { title: 'اقدامات مدیر' },
        canAct
          ? React.createElement('div', { className: 'space-y-3' },
            React.createElement('p', { className: 'text-sm text-slate-600' }, 'یکی از گزینه‌های زیر را انتخاب کنید:'),
                React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-2' },
              React.createElement(Btn, { variant: 'success', icon: 'check', onClick: function () { handleApprove(selected); } }, 'تایید'),
              React.createElement(Btn, {
                variant: 'outline',
                icon: 'undo',
                onClick: function () {
                  openDecisionPopup('return');
                }
              }, 'بازگشت جهت اصلاح'),
                )
              )
          : React.createElement('div', { className: 'text-sm text-slate-600' }, 'این درخواست قبلا تعیین وضعیت شده و در حال حاضر قابل اقدام نیست.')
      )
    ),
      renderConsentPreviewModal(),
      renderDecisionPopup(selected)
    );
  }

  return React.createElement(React.Fragment, null,
    React.createElement('div', { className: 'space-y-6 fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'location-review', user: currentUser }),
    React.createElement('div', { className: 'flex items-center justify-between flex-wrap gap-3' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'بررسی محل کارآموزی'),
        React.createElement('p', { className: 'text-gray-500 text-sm mt-1' }, `${inboxLocations.length} در ورودی / ${outboxLocations.length} در خروجی`)
      )
    ),

    React.createElement('div', { className: 'flex gap-2 flex-wrap' },
      [
        { key: 'inbox', label: 'صندوق ورودی', count: inboxLocations.length },
        { key: 'outbox', label: 'صندوق خروجی', count: outboxLocations.length }
      ].map(function (tab) {
        return React.createElement('button', {
          key: tab.key,
          onClick: function () { setActiveTab(tab.key); },
          className: `px-4 py-1.5 rounded-full text-sm font-medium transition-all border ${activeTab === tab.key ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600 hover:border-blue-300'}`
        }, tab.label + ' (' + tab.count + ')');
      })
    ),

    React.createElement('div', { className: 'flex gap-2 flex-wrap' },
      [
        { value: 'all', label: 'همه' },
        { value: 'submitted', label: 'در انتظار' },
        { value: 'returned', label: 'بازگشت داده شده' },
        { value: 'approved', label: 'تایید شده' },
      ].map(function (f) {
        return React.createElement('button', {
          key: f.value,
          onClick: function () { setFilter(f.value); },
          className: `px-4 py-1.5 rounded-full text-sm font-medium transition-all border ${filter === f.value ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600 hover:border-blue-300'}`
        }, f.label);
      })
    ),

    React.createElement(Card, { padding: false },
      React.createElement(Table, {
        columns: [
          { key: 'studentName', label: 'هنرجو' },
          { key: 'orgName', label: 'نام ارگان' },
          { key: 'orgType', label: 'نوع', render: function (v) { return React.createElement(Badge, { variant: v === 'private' ? 'primary' : 'default' }, v === 'private' ? 'خصوصی' : 'دولتی'); } },
          { key: 'province', label: 'استان' },
          { key: 'status', label: 'وضعیت', render: function (v) { return React.createElement(StatusBadge, { status: v }); } },
          { key: 'createdAt', label: 'تاریخ ثبت' },
          {
            key: 'id', label: 'عملیات', render: function (_, row) {
              return React.createElement('div', { className: 'flex gap-2' },
                React.createElement(Btn, { size: 'sm', variant: 'ghost', icon: 'open_in_new', onClick: function () { openDetail(row.id); } }, 'جزئیات')
              );
            }
          }
        ],
        data: filtered,
        emptyMessage: activeTab === 'inbox' ? 'درخواستی در صندوق ورودی یافت نشد' : 'درخواستی در صندوق خروجی یافت نشد'
      })
    )
  ),
    renderConsentPreviewModal()
  );
}

