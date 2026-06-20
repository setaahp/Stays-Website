// ===================== INTERNSHIP LOCATION PAGE (WIZARD) =====================

function InternshipLocationPage({ user }) {
  const locations = useStore(s => s.locations || []);
  const users = useStore(s => s.users || SEED_USERS);
  const hqConsentPdf = useStore(function (s) {
    return (((s.uiState || {}).hqSettings || {}).consentLocationPdf) || null;
  });
  const currentUser = users.find(function (item) { return item.id === user.id; }) || user;
  const myLoc = locations.find(l => l.studentId === user.id);
  const isGuestStudent = !!currentUser.internshipGuestActive;
  const guestOriginSchool = currentUser.internshipGuestOriginSchool || '';
  const guestOriginProvince = currentUser.internshipGuestOriginProvince || '';
  const guestOriginRegion = currentUser.internshipGuestOriginRegion || '';
  const hostSchool = currentUser.school || user.school || '';
  const hostProvince = currentUser.province || user.province || '';
  const hostRegion = currentUser.region || user.region || '';

  const steps = [
    { key: 'confirm', title: 'تایید اطلاعات' },
    { key: 'location', title: 'انتخاب محل کارورزی' },
    { key: 'organization', title: 'اطلاعات ارگان' },
    { key: 'people', title: 'اطلاعات ولی' },
    { key: 'consent', title: 'رضایت‌نامه' }
  ];
  const lastStep = steps.length - 1;

  const LIMITS = {
    orgAddress: 300,
    orgName: 120,
    orgIdentifier: 40,
    fullNamePart: 40,
    phone: 11,
    mapLink: 320,
    consentFileBytes: 1024 * 1024
  };

  function sanitizeTextInput(value, maxLength) {
    const cleaned = String(value == null ? '' : value).replace(/[<>]/g, '');
    if (typeof maxLength === 'number') return cleaned.slice(0, maxLength);
    return cleaned;
  }

  function normalizeTextValue(value) {
    return sanitizeTextInput(value).trim();
  }

  function toEnglishDigits(value) {
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    return String(value == null ? '' : value).replace(/[۰-۹٠-٩]/g, function (ch) {
      const faIndex = persianDigits.indexOf(ch);
      if (faIndex >= 0) return String(faIndex);
      const arIndex = arabicDigits.indexOf(ch);
      return arIndex >= 0 ? String(arIndex) : ch;
    });
  }

  function normalizePhoneInput(value) {
    return toEnglishDigits(value).replace(/\D/g, '').slice(0, LIMITS.phone);
  }

  function normalizePhoneValue(value) {
    return normalizePhoneInput(value);
  }

  function isValidHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_err) {
      return false;
    }
  }

  function composeFullName(firstName, lastName) {
    return [normalizeTextValue(firstName), normalizeTextValue(lastName)].filter(Boolean).join(' ').trim();
  }

  function splitFullName(fullName) {
    const parts = normalizeTextValue(fullName).split(/\s+/).filter(Boolean);
    return {
      firstName: parts[0] || '',
      lastName: parts.slice(1).join(' ')
    };
  }

  const parentNameFromSeed = normalizeTextValue(currentUser.parentName || '');
  const parentPhoneFromSeed = normalizePhoneInput(currentUser.parentPhone || '');
  const parentNameParts = splitFullName(parentNameFromSeed);

  function createInitialForm(location) {
    const source = location || {};
    const legacySupervisorName = composeFullName(source.supervisorFirstName, source.supervisorLastName);
    const legacyCaretakerName = composeFullName(source.caretakerFirstName, source.caretakerLastName);
    const legacyParentName = composeFullName(source.parentFirstName, source.parentLastName);
    const legacyGuardianName = normalizeTextValue(
      source.guardianName || legacySupervisorName || legacyCaretakerName || legacyParentName
    );
    const legacyParts = legacyGuardianName ? legacyGuardianName.split(/\s+/) : [];
    const sourceMapLink = normalizeTextValue(source.mapLink || '');
    const mapLinkFromLegacyCoordinates = (source.mapLat != null && source.mapLng != null)
      ? ('https://www.google.com/maps?q=' + encodeURIComponent(String(source.mapLat) + ',' + String(source.mapLng)))
      : '';
    return {
      id: source.id || '',
      studentConfirmed: !!source.id,
      province: source.province || currentUser.province || user.province || '',
      region: source.region || currentUser.region || user.region || '',
      orgAddress: source.orgAddress || '',
      mapLink: sourceMapLink || mapLinkFromLegacyCoordinates,
      orgType: source.orgType || 'private',
      orgName: source.orgName || '',
      activityField: source.activityField || '',
      orgIdentifier: source.orgIdentifier || '',
      orgPhone: normalizePhoneInput(source.orgPhone || ''),
      supervisorFirstName: source.supervisorFirstName || (legacyParts[0] || ''),
      supervisorLastName: source.supervisorLastName || (legacyParts.slice(1).join(' ') || ''),
      supervisorPhone: normalizePhoneInput(source.supervisorPhone || ''),
      supervisorRole: source.supervisorRole || source.caretakerRole || '',
      parentInfoConfirmed: false,
      consentLetterName: source.consentLetterName || '',
      consentFileSize: source.consentFileSize || '',
      consentFileData: source.consentFileData || source.consentFileUrl || '',
      consentFileMime: source.consentFileMime || ''
    };
  }

  const [showForm, setShowForm] = React.useState(!myLoc);
  const [step, setStep] = React.useState(0);
  const [form, setForm] = React.useState(() => createInitialForm(myLoc));
  const [errors, setErrors] = React.useState({});
  const [isLocating, setIsLocating] = React.useState(false);
  const [consentPreview, setConsentPreview] = React.useState({ open: false, src: '', name: '', mime: '' });

  React.useEffect(function () {
    setShowForm(!myLoc);
    setStep(0);
    setErrors({});
    setConsentPreview({ open: false, src: '', name: '', mime: '' });
    setForm(createInitialForm(myLoc));
  }, [user.id]);

  React.useEffect(function () {
    if (!myLoc) return;
    if (!form.id || form.id !== myLoc.id) {
      setForm(createInitialForm(myLoc));
    }
  }, [myLoc ? myLoc.id : '', form.id]);

  function getDisplayStatus(location) {
    if (!location) return 'draft';
    if (location.status === 'rejected') return 'rejected';
    if (location.status === 'approved') return 'approved';
    if (location.correctionNote) return 'returned';
    if (location.status === 'submitted') return 'submitted';
    return location.status || 'draft';
  }

  function getStatusMessage(status) {
    if (status === 'approved') return 'محل کارورزی شما تایید شد.';
    if (status === 'submitted') return 'محل کارورزی شما ثبت شد و در انتظار تایید است.';
    if (status === 'rejected') return 'محل کارورزی شما رد شده است.';
    if (status === 'returned') return 'محل کارورزی برای اصلاح برگشت داده شده است.';
    return 'فرم شما در وضعیت پیش‌نویس قرار دارد.';
  }

  function getStatusTone(status) {
    if (status === 'approved') return 'bg-emerald-50 border-emerald-200 text-emerald-700';
    if (status === 'submitted') return 'bg-blue-50 border-blue-200 text-blue-700';
    if (status === 'rejected') return 'bg-red-50 border-red-200 text-red-700';
    if (status === 'returned') return 'bg-amber-50 border-amber-200 text-amber-700';
    return 'bg-slate-50 border-slate-200 text-slate-700';
  }

  function getStatusIcon(status) {
    if (status === 'approved') return 'task_alt';
    if (status === 'submitted') return 'hourglass_top';
    if (status === 'rejected') return 'cancel';
    if (status === 'returned') return 'undo';
    return 'draft';
  }

  function getConsentSource(entity) {
    if (!entity) return '';
    if (typeof entity.consentFileData === 'string' && entity.consentFileData) return entity.consentFileData;
    if (typeof entity.consentFileUrl === 'string' && entity.consentFileUrl) return entity.consentFileUrl;
    return '';
  }

  function guessConsentMime(entity, src) {
    if (entity && typeof entity.consentFileMime === 'string' && entity.consentFileMime) return entity.consentFileMime;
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

  function openConsentFile(entity) {
    const src = getConsentSource(entity);
    if (!src) {
      Actions.showToast('فایل رضایت‌نامه قابل مشاهده نیست', 'warning');
      return;
    }
    const mime = guessConsentMime(entity, src);
    setConsentPreview({
      open: true,
      src: src,
      name: String((entity && entity.consentLetterName) || 'رضایت‌نامه'),
      mime: mime
    });
  }

  function closeConsentPreview() {
    setConsentPreview({ open: false, src: '', name: '', mime: '' });
  }

  function downloadConsentFile(entity) {
    const src = getConsentSource(entity);
    if (!src) {
      Actions.showToast('فایل رضایت‌نامه برای دانلود موجود نیست', 'warning');
      return;
    }
    const a = document.createElement('a');
    a.href = src;
    a.download = String((entity && entity.consentLetterName) || 'consent-file');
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

  function openHqConsentFile() {
    if (!hqConsentPdf || !hqConsentPdf.dataUrl) {
      Actions.showToast('فایل مرجع رضایت‌نامه ستاد ثبت نشده است', 'warning');
      return;
    }
    setConsentPreview({
      open: true,
      src: String(hqConsentPdf.dataUrl || ''),
      name: String(hqConsentPdf.name || 'فرم رضایت‌نامه ستاد'),
      mime: String(hqConsentPdf.type || 'application/pdf')
    });
  }

  function downloadHqConsentFile() {
    if (!hqConsentPdf || !hqConsentPdf.dataUrl) {
      Actions.showToast('فایل مرجع رضایت‌نامه ستاد برای دانلود موجود نیست', 'warning');
      return;
    }
    var anchor = document.createElement('a');
    anchor.href = String(hqConsentPdf.dataUrl || '');
    anchor.download = String(hqConsentPdf.name || 'hq-consent.pdf');
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  const openWizard = (location, targetStep) => {
    setForm(createInitialForm(location || myLoc));
    setErrors({});
    setStep(typeof targetStep === 'number' ? targetStep : 0);
    setShowForm(true);
  };

  const handleFileChange = e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    const extension = String(file.name || '').split('.').pop().toLowerCase();
    const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
    if (!allowed.includes(file.type) && !allowedExtensions.includes(extension)) {
      Actions.showToast('فرمت فایل باید PDF، JPG یا PNG باشد', 'error');
      return;
    }
    if (file.size > LIMITS.consentFileBytes) {
      Actions.showToast('حجم فایل رضایت‌نامه باید حداکثر ۱ مگابایت باشد', 'error');
      return;
    }
    const kb = Math.max(1, Math.round(file.size / 1024));
    const reader = new FileReader();
    reader.onload = function () {
      const fileData = typeof reader.result === 'string' ? reader.result : '';
      if (!fileData) {
        Actions.showToast('خواندن فایل رضایت‌نامه ناموفق بود', 'error');
        return;
      }
      setForm(f => ({
        ...f,
        consentLetterName: file.name,
        consentFileSize: kb + 'KB',
        consentFileData: fileData,
        consentFileMime: file.type || ''
      }));
    };
    reader.onerror = function () {
      Actions.showToast('خواندن فایل رضایت‌نامه ناموفق بود', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleLocateCurrent = () => {
    if (!window.navigator || !window.navigator.geolocation) {
      Actions.showToast('مرورگر شما از موقعیت‌یابی پشتیبانی نمی‌کند', 'error');
      return;
    }
    setIsLocating(true);
    window.navigator.geolocation.getCurrentPosition(
      function (pos) {
        const lat = String(pos.coords.latitude.toFixed(6));
        const lng = String(pos.coords.longitude.toFixed(6));
        const mapLink = 'https://www.google.com/maps?q=' + encodeURIComponent(lat + ',' + lng);
        setForm(f => ({
          ...f,
          mapLink: mapLink
        }));
        setIsLocating(false);
        Actions.showToast('لوکیشن فعلی دریافت شد');
      },
      function () {
        setIsLocating(false);
        Actions.showToast('دریافت لوکیشن ناموفق بود', 'error');
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const openMap = () => {
    const manualMapLink = normalizeTextValue(form.mapLink);
    if (manualMapLink) {
      if (!isValidHttpUrl(manualMapLink)) {
        Actions.showToast('لینک لوکیشن معتبر نیست', 'warning');
        return;
      }
      window.open(manualMapLink, '_blank', 'noopener,noreferrer');
      return;
    }
    const query = [normalizeTextValue(form.orgAddress), normalizeTextValue(form.region), normalizeTextValue(form.province)].filter(Boolean).join(' ');
    if (!query) {
      Actions.showToast('ابتدا آدرس یا لینک لوکیشن را وارد کنید', 'warning');
      return;
    }
    const url = 'https://www.google.com/maps?q=' + encodeURIComponent(query);
    window.open(url, '_blank', 'noopener,noreferrer');
    if (!form.mapLink) setForm(f => ({ ...f, mapLink: url }));
  };

  const buildPayload = status => {
  const supervisorFirstName = normalizeTextValue(form.supervisorFirstName);
  const supervisorLastName = normalizeTextValue(form.supervisorLastName);
  const orgAddress = normalizeTextValue(form.orgAddress);
  const orgName = normalizeTextValue(form.orgName);
  const orgIdentifier = normalizeTextValue(form.orgIdentifier);
  const orgPhone = normalizePhoneValue(form.orgPhone);
  const mapLink = normalizeTextValue(form.mapLink);
  const supervisorPhone = normalizePhoneValue(form.supervisorPhone);
  const supervisorRole = normalizeTextValue(form.supervisorRole);
  const supervisorName = composeFullName(supervisorFirstName, supervisorLastName);

  return {
    id: form.id || undefined,
    studentId: user.id,
    studentName: user.name,
    province: form.province,
    region: form.region,
    orgAddress: orgAddress,
    mapLat: '',
    mapLng: '',
    mapLink: mapLink || '',
    orgType: form.orgType,
    orgName: orgName,
    activityField: form.activityField,
    orgIdentifier: orgIdentifier,
    orgPhone: orgPhone,
    supervisorFirstName: supervisorFirstName,
    supervisorLastName: supervisorLastName,
    supervisorPhone: supervisorPhone,
    supervisorRole: supervisorRole,
    caretakerFirstName: '',
    caretakerLastName: '',
    caretakerPhone: '',
    parentFirstName: parentNameParts.firstName,
    parentLastName: parentNameParts.lastName,
    parentPhone: parentPhoneFromSeed,
    guardianName: parentNameFromSeed,
    guardianPhone: parentPhoneFromSeed,
    consentLetterName: form.consentLetterName || '',
    consentFileSize: form.consentFileSize || '',
    consentFileData: form.consentFileData || '',
    consentFileMime: form.consentFileMime || '',
    status: status
  };
};

  const stepErrors = (stepIndex, strictMode) => {
  const e = {};
  const orgAddress = normalizeTextValue(form.orgAddress);
  const orgName = normalizeTextValue(form.orgName);
  const orgIdentifier = normalizeTextValue(form.orgIdentifier);
  const orgPhone = normalizePhoneValue(form.orgPhone); 
  const mapLink = normalizeTextValue(form.mapLink);

  if (stepIndex === 0) {
    if (!form.studentConfirmed) {
      e.studentConfirmed = 'برای ادامه، تایید اطلاعات هنرجو الزامی است';
    }
  }

  if (stepIndex === 1) {
    if (!form.province) e.province = 'استان الزامی است';
    if (!form.region) e.region = 'منطقه الزامی است';
    if (!orgAddress) e.orgAddress = 'آدرس کامل محل کارورزی الزامی است';
    else if (orgAddress.length < 12) e.orgAddress = 'آدرس باید حداقل ۱۲ کاراکتر باشد';
    if (mapLink && !isValidHttpUrl(mapLink)) e.mapLink = 'لینک لوکیشن معتبر نیست';
  }

  if (stepIndex === 2) {
    if (!form.orgType) e.orgType = 'نوع ارگان الزامی است';
    if (!orgName) e.orgName = 'نام ارگان الزامی است';
    else if (orgName.length < 3) e.orgName = 'نام ارگان باید حداقل ۳ کاراکتر باشد';
    if (!form.activityField) e.activityField = 'زمینه کاری ارگان الزامی است';
    if (!orgPhone) e.orgPhone = 'شماره تماس ارگان الزامی است';
    else if (!/^0\d{10}$/.test(orgPhone)) e.orgPhone = 'شماره تماس ارگان باید ۱۱ رقم و با ۰ شروع شود';
    if (orgIdentifier && orgIdentifier.length < 3) e.orgIdentifier = 'کد شناسایی ارگان حداقل ۳ کاراکتر باشد';
  }

  if (stepIndex === 2) {
    if (!normalizeTextValue(form.supervisorFirstName)) e.supervisorFirstName = 'نام کارشناس کارگاه الزامی است';
    if (!normalizeTextValue(form.supervisorLastName)) e.supervisorLastName = 'نام خانوادگی کارشناس کارگاه الزامی است';
    if (!normalizeTextValue(form.supervisorRole)) e.supervisorRole = 'سمت یا عنوان شغلی کارشناس کارگاه الزامی است';
    var supervisorPhone = normalizePhoneValue(form.supervisorPhone);
    if (!supervisorPhone) e.supervisorPhone = 'شماره تماس کارشناس کارگاه الزامی است';
    else if (!/^0\d{10}$/.test(supervisorPhone)) e.supervisorPhone = 'شماره تماس کارشناس کارگاه باید ۱۱ رقم و با ۰ شروع شود';
  }

  if (stepIndex === 3) {
    if (!parentNameFromSeed) e.parentName = 'اطلاعات نام ولی در داده‌های اولیه یافت نشد';
    if (!parentPhoneFromSeed) e.parentPhone = 'شماره تماس ولی در داده‌های اولیه یافت نشد';
    else if (!/^09\d{9}$/.test(parentPhoneFromSeed)) e.parentPhone = 'شماره تماس ولی باید با فرمت 09xxxxxxxxx باشد';
    if (!form.parentInfoConfirmed) e.parentInfoConfirmed = 'برای ادامه، تایید اطلاعات ولی الزامی است';
  }

  if (stepIndex === 4 && strictMode) {
    if (!form.consentLetterName) {
      e.consentLetterName = 'بارگذاری رضایت‌نامه برای ثبت نهایی الزامی است';
    }
  }

  return e;
};

  const goNext = () => {
    const e = stepErrors(step, false);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setStep(s => Math.min(lastStep, s + 1));
  };

  const goPrev = () => {
    setErrors({});
    setStep(s => Math.max(0, s - 1));
  };

  const saveDraft = () => {
    const saved = Actions.addLocation(buildPayload('draft'), { status: 'draft' });
    if (saved && saved.id && !form.id) setForm(f => ({ ...f, id: saved.id }));
    setErrors({});
    setShowForm(false);
  };

  const submitFinal = () => {
    let all = {};
    let firstInvalid = -1;
    for (let i = 0; i <= lastStep; i++) {
      const e = stepErrors(i, true);
      if (firstInvalid === -1 && Object.keys(e).length > 0) firstInvalid = i;
      all = Object.assign(all, e);
    }
    if (firstInvalid >= 0) {
      setErrors(all);
      setStep(firstInvalid);
      return;
    }
    const saved = Actions.addLocation(buildPayload('submitted'), { status: 'submitted' });
    if (saved && saved.id && !form.id) setForm(f => ({ ...f, id: saved.id }));
    setErrors({});
    setShowForm(false);
  };

  const handleCancel = () => {
    if (myLoc) {
      setShowForm(false);
      return;
    }
    Actions.navigate('dashboard');
  };

  const renderSummaryView = () => {
    const status = getDisplayStatus(myLoc);
    const canEdit = status === 'draft' || status === 'rejected' || status === 'returned';
    return React.createElement(React.Fragment, null,
      React.createElement('div', { className: 'space-y-6 fade-in w-full' },
    React.createElement('div', { className: 'page-header' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'text-2xl font-bold text-slate-900' }, 'محل کارآموزی / کارورزی'),
        React.createElement('p', { className: 'text-slate-500 text-sm mt-1' }, 'اطلاعات ثبت‌شده محل کارورزی شما و وضعیت جاری آن')
      ),
      React.createElement('div', { className: 'page-header-actions' },
        canEdit && React.createElement(Btn, { variant: 'outline', icon: 'edit', onClick: () => openWizard(myLoc, 0) }, 'ویرایش و ارسال مجدد')
      )
    ),

    React.createElement('div', { className: `rounded-xl border p-3 flex items-center gap-2 ${getStatusTone(status)}` },
      React.createElement(MIcon, { icon: getStatusIcon(status), className: 'text-lg' }),
      React.createElement('div', { className: 'text-sm font-semibold' },
        getStatusMessage(status),
        React.createElement('span', { className: 'mr-2' }, ' | '),
        React.createElement(StatusBadge, { status: status })
      )
    ),

    React.createElement(Card, { padding: false },
      React.createElement('div', { className: 'p-5 space-y-4' },
        React.createElement('div', { className: 'flex items-center justify-between flex-wrap gap-2' },
          React.createElement('h3', { className: 'font-bold text-slate-900 text-lg' }, myLoc.orgName || '-'),
          React.createElement(StatusBadge, { status: status })
        ),
        React.createElement(Divider),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm' },
          [
            { label: 'نوع ارگان', value: myLoc.orgType === 'private' ? 'خصوصی' : 'دولتی' },
            { label: 'زمینه کاری', value: myLoc.activityField || '-' },
            { label: 'کد شناسایی', value: myLoc.orgIdentifier || '-' },
            { label: 'استان', value: myLoc.province || '-' },
            { label: 'منطقه', value: myLoc.region || '-' },
            { label: 'شماره ارگان', value: myLoc.orgPhone || '-' },
            { label: 'کارشناس کارگاه', value: composeFullName(myLoc.supervisorFirstName, myLoc.supervisorLastName) || '-' },
            { label: 'سمت کارشناس', value: myLoc.supervisorRole || '-' },
            { label: 'شماره تماس کارشناس', value: myLoc.supervisorPhone || '-' },
            { label: 'ولی', value: composeFullName(myLoc.parentFirstName, myLoc.parentLastName) || myLoc.guardianName || composeFullName(myLoc.supervisorFirstName, myLoc.supervisorLastName) || '-' },
            { label: 'شماره تماس ولی', value: myLoc.parentPhone || myLoc.guardianPhone || myLoc.supervisorPhone || '-' },
            { label: 'رضایت‌نامه', value: myLoc.consentLetterName || 'بارگذاری نشده' }
          ].map(item => React.createElement('div', { key: item.label, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2' },
            React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, item.label),
            React.createElement('div', { className: 'font-semibold text-slate-800' }, item.value)
          ))
        ),
        React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-slate-50 p-3' },
          React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, 'آدرس کامل'),
          React.createElement('div', { className: 'font-medium text-slate-800 text-sm leading-relaxed' }, myLoc.orgAddress || '-')
        ),
        getConsentSource(myLoc) && React.createElement('div', { className: 'flex items-center gap-2 flex-wrap' },
          React.createElement(Btn, { size: 'sm', variant: 'secondary', icon: 'visibility', onClick: function () { openConsentFile(myLoc); } }, 'مشاهده رضایت‌نامه'),
          React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'download', onClick: function () { downloadConsentFile(myLoc); } }, 'دانلود رضایت‌نامه')
        ),
        status === 'rejected' && myLoc.rejectionNote && React.createElement('div', { className: 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800' },
          React.createElement('div', { className: 'font-semibold mb-1' }, 'دلیل رد درخواست'),
          React.createElement('div', null, myLoc.rejectionNote)
        ),
        status === 'returned' && myLoc.correctionNote && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800' },
          React.createElement('div', { className: 'font-semibold mb-1' }, 'توضیح برگشت جهت اصلاح'),
          React.createElement('div', null, myLoc.correctionNote)
        )
      )
    )
  ),
      renderConsentPreviewModal()
    );
  };

  const renderStepContent = () => {
    if (step === 0) {
      const studentMajor = user.major || '-';
      const studentMajorCode = COURSE_CODES[studentMajor] || '-';
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'bg-blue-50 border border-blue-200 rounded-xl p-4' },
          React.createElement('p', { className: 'text-sm font-bold text-blue-800 mb-1' }, `خوش آمدی ${user.name}`),
          React.createElement('p', { className: 'text-sm text-blue-700 leading-7' }, 'برای ثبت محل کارورزی، ابتدا اطلاعات هویتی و آموزشی خود را بررسی و تایید کنید.')
        ),
        React.createElement(Card, { title: 'اطلاعات هنرجو', padding: false },
          React.createElement('div', { className: 'p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm' },
            [
              { label: 'نام و نام خانوادگی', value: user.name },
              { label: 'کد ملی', value: user.nationalId },
              { label: 'هنرستان', value: user.school || '-' },
              { label: 'رشته/ کد رشته', value: studentMajor + ' / ' + studentMajorCode },
              { label: 'پایه', value: user.grade || '-' },
              { label: 'ساعت دوره', value: (user.courseHours || '-') + ' ساعت' }
            ].map(item => React.createElement('div', { key: item.label, className: 'bg-slate-50 rounded-lg px-3 py-2 border border-slate-200' },
              React.createElement('div', { className: 'text-xs text-slate-500' }, item.label),
              React.createElement('div', { className: 'font-semibold text-slate-800' }, item.value)
            ))
          )
        ),
        React.createElement('label', { className: 'flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 cursor-pointer' },
          React.createElement('input', {
            type: 'checkbox',
            checked: !!form.studentConfirmed,
            onChange: e => setForm(f => ({ ...f, studentConfirmed: !!e.target.checked })),
            className: 'mt-1'
          }),
          React.createElement('div', { className: 'text-sm text-slate-700' },
            'اطلاعات بالا را بررسی کردم و مسئولیت صحت آن را می‌پذیرم.'
          )
        ),
        errors.studentConfirmed && React.createElement('p', { className: 'text-xs text-red-600' }, errors.studentConfirmed)
      );
    }
    if (step === 1) {
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 p-4' },
          React.createElement('div', { className: 'text-sm font-semibold text-slate-700 mb-3' }, 'مدرسه محل گذراندن دوره'),
          React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-3 gap-3' },
            [
              { label: 'هنرستان مقصد', value: hostSchool || '-' },
              { label: 'استان مقصد', value: hostProvince || '-' },
              { label: 'منطقه مقصد', value: hostRegion || '-' }
            ].map(function (item) {
              return React.createElement('div', {
                key: item.label,
                className: 'rounded-lg border border-slate-200 bg-white px-3 py-2.5'
              },
                React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, item.label),
                React.createElement('div', { className: 'text-sm font-semibold text-slate-800' }, item.value)
              );
            })
          ),
          isGuestStudent && React.createElement('div', { className: 'mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3' },
            React.createElement('div', { className: 'text-xs font-semibold text-amber-900 mb-2' }, 'مدرسه مبدا هنرجو'),
            React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-amber-900' },
              React.createElement('div', null, 'هنرستان مبدا: ', guestOriginSchool || '-'),
              React.createElement('div', null, 'استان مبدا: ', guestOriginProvince || '-'),
              React.createElement('div', null, 'منطقه مبدا: ', guestOriginRegion || '-')
            )
          ),
          React.createElement('p', { className: 'text-xs text-slate-500 mt-3' }, 'این اطلاعات از مدرسه فعلی شما خوانده می‌شود و در این مرحله قابل ویرایش نیست.')
        ),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-4' },
          React.createElement('div', null,
            React.createElement('label', { className: 'block text-sm font-medium text-slate-700 mb-1' }, 'استان گذراندن دوره کارورزی'),
            React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700' }, form.province || hostProvince || '-'),
            errors.province && React.createElement('p', { className: 'text-xs text-red-600 mt-1' }, errors.province)
          ),
          React.createElement('div', null,
            React.createElement('label', { className: 'block text-sm font-medium text-slate-700 mb-1' }, 'منطقه گذراندن دوره کارورزی'),
            React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700' }, form.region || hostRegion || '-'),
            errors.region && React.createElement('p', { className: 'text-xs text-red-600 mt-1' }, errors.region)
          )
        ),
        React.createElement(Textarea, {
          label: 'آدرس کامل محل کارورزی*',
          name: 'orgAddress',
          value: form.orgAddress,
          onChange: v => setForm(f => ({ ...f, orgAddress: sanitizeTextInput(v, LIMITS.orgAddress) })),
          placeholder: 'آدرس کامل محل کارورزی را وارد کنید',
          required: true,
          error: errors.orgAddress,
          maxLength: LIMITS.orgAddress,
          rows: 3
        }),
        React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3' },
          React.createElement('div', { className: 'text-sm font-semibold text-slate-700' }, 'موقعیت'),
          React.createElement(Input, {
            label: 'لینک موقعیت (اختیاری)',
            name: 'mapLink',
            value: form.mapLink,
            onChange: v => setForm(f => ({ ...f, mapLink: sanitizeTextInput(v, LIMITS.mapLink) })),
            placeholder: 'https://maps.google.com/...',
            maxLength: LIMITS.mapLink,
            error: errors.mapLink
          }),
          React.createElement('div', { className: 'flex flex-wrap items-center gap-2' },
            React.createElement(Btn, {
              size: 'sm',
              variant: 'secondary',
              icon: 'my_location',
              onClick: handleLocateCurrent,
              disabled: isLocating
            }, isLocating ? 'در حال دریافت...' : 'دریافت موقعیت فعلی'),
            React.createElement(Btn, {
              size: 'sm',
              variant: 'outline',
              icon: 'map',
              onClick: openMap
            }, 'باز کردن نقشه')
          ),
          normalizeTextValue(form.mapLink) && React.createElement('p', { className: 'text-xs text-blue-700' }, 'لینک موقعیت ثبت شده است.')
        )
      );
    }
    if (step === 2) {
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement(Select, {
          label: 'نوع ارگان',
          name: 'orgType',
          value: form.orgType,
          onChange: v => setForm(f => ({ ...f, orgType: v })),
          options: ORG_TYPES,
          required: true,
          error: errors.orgType
        }),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-4' },
          React.createElement(Input, {
            label: 'نام ارگان / محل کارورزی',
            name: 'orgName',
            value: form.orgName,
            onChange: v => setForm(f => ({ ...f, orgName: sanitizeTextInput(v, LIMITS.orgName) })),
            placeholder: 'مثال: شرکت آتیه‌پردازان نوین',
            required: true,
            error: errors.orgName,
            maxLength: LIMITS.orgName
          }),
          React.createElement(Select, {
            label: 'زمینه کاری',
            name: 'activityField',
            value: form.activityField,
            onChange: v => setForm(f => ({ ...f, activityField: v })),
            options: ACTIVITY_FIELDS,
            placeholder: 'زمینه کاری را انتخاب کنید',
            required: true,
            error: errors.activityField
          })
        ),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-4' },
          React.createElement(Input, {
            label: 'کد شناسایی ارگان (در صورت نیاز)',
            name: 'orgIdentifier',
            value: form.orgIdentifier,
            onChange: v => setForm(f => ({ ...f, orgIdentifier: sanitizeTextInput(v, LIMITS.orgIdentifier) })),
            placeholder: 'اختیاری',
            maxLength: LIMITS.orgIdentifier,
            error: errors.orgIdentifier
          }),
          React.createElement(Input, {
            label: 'شماره تماس ارگان',
            name: 'orgPhone',
            value: form.orgPhone,
            onChange: v => setForm(f => ({ ...f, orgPhone: normalizePhoneInput(v) })),
            placeholder: '021...',
            required: true,
            error: errors.orgPhone,
            maxLength: LIMITS.phone
          })
        ),
        React.createElement('div', { className: 'rounded-xl border border-cyan-200 bg-cyan-50 p-3' },
          React.createElement('h4', { className: 'text-sm font-semibold text-cyan-800 mb-2' }, 'اطلاعات کارشناس کارگاه / سرپرست کارورزی'),
          React.createElement('p', { className: 'text-xs text-cyan-700 mb-3 leading-6' }, 'با توجه به فرم‌های رایج کارورزی، حداقل نام، نام خانوادگی، سمت و شماره تماس فرد ناظر در محل کارورزی برای پیگیری و ارزیابی لازم است.'),
          React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-3' },
            React.createElement(Input, {
              label: 'نام',
              name: 'supervisorFirstName',
              value: form.supervisorFirstName,
              onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorFirstName: sanitizeTextInput(v, LIMITS.fullNamePart) }); }); },
              required: true,
              error: errors.supervisorFirstName,
              maxLength: LIMITS.fullNamePart
            }),
            React.createElement(Input, {
              label: 'نام خانوادگی',
              name: 'supervisorLastName',
              value: form.supervisorLastName,
              onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorLastName: sanitizeTextInput(v, LIMITS.fullNamePart) }); }); },
              required: true,
              error: errors.supervisorLastName,
              maxLength: LIMITS.fullNamePart
            }),
            React.createElement(Input, {
              label: 'سمت / عنوان شغلی',
              name: 'supervisorRole',
              value: form.supervisorRole,
              onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorRole: sanitizeTextInput(v, 60) }); }); },
              placeholder: 'مثلا سرپرست کارگاه یا کارشناس فنی',
              required: true,
              error: errors.supervisorRole,
              maxLength: 60
            }),
            React.createElement(Input, {
              label: 'شماره تماس',
              name: 'supervisorPhone',
              value: form.supervisorPhone,
              onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorPhone: normalizePhoneInput(v) }); }); },
              placeholder: '09... یا 021...',
              required: true,
              error: errors.supervisorPhone,
              maxLength: LIMITS.phone
            })
          )
        )
      );
    }

    if (step === 3) {
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 p-3' },
          React.createElement('h4', { className: 'text-sm font-semibold text-slate-800 mb-3' }, 'اطلاعات ولی'),
          React.createElement('p', { className: 'text-xs text-slate-500 mb-3 leading-6' }, 'این اطلاعات از داده‌های اولیه سامانه خوانده می‌شود و امکان ویرایش آن در این فرم وجود ندارد.'),
          React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-3 gap-3' },
            React.createElement(Input, {
              label: 'نام',
              name: 'supervisorFirstName',
              value: parentNameParts.firstName,
              disabled: true,
              error: errors.parentName,
              maxLength: LIMITS.fullNamePart
            }),
            React.createElement(Input, {
              label: 'نام خانوادگی',
              name: 'supervisorLastName',
              value: parentNameParts.lastName,
              disabled: true,
              error: errors.parentName,
              maxLength: LIMITS.fullNamePart
            }),
            React.createElement(Input, {
              label: 'شماره تماس',
              name: 'supervisorPhone',
              value: parentPhoneFromSeed,
              disabled: true,
              error: errors.parentPhone,
              maxLength: LIMITS.phone
            })
          ),
          React.createElement('label', { className: 'flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 mt-3 cursor-pointer' },
            React.createElement('input', {
              type: 'checkbox',
              checked: !!form.parentInfoConfirmed,
              onChange: function (e) { setForm(f => ({ ...f, parentInfoConfirmed: !!e.target.checked })); },
              className: 'mt-1'
            }),
            React.createElement('div', { className: 'text-sm text-slate-700' }, 'اطلاعات ولی را مشاهده کردم و آن را تایید می‌کنم.')
          ),
          errors.parentInfoConfirmed && React.createElement('p', { className: 'text-xs text-red-600' }, errors.parentInfoConfirmed)
        )
      );
    }

    return React.createElement('div', { className: 'space-y-4' },
      React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2' },
        React.createElement('h4', { className: 'text-sm font-semibold text-amber-900' }, 'فرم مرجع ستاد'),
        React.createElement('p', { className: 'text-xs text-amber-800 leading-6' }, 'ابتدا فرم مرجع رضایت‌نامه ستاد را مشاهده و دانلود کنید، سپس فایل تکمیل‌شده را در بخش بعدی بارگذاری کنید.'),
        hqConsentPdf && hqConsentPdf.dataUrl
          ? React.createElement('div', { className: 'flex items-center gap-2 flex-wrap' },
              React.createElement(Btn, { size: 'sm', variant: 'secondary', icon: 'visibility', onClick: openHqConsentFile }, 'مشاهده فرم ستاد'),
              React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'download', onClick: downloadHqConsentFile }, 'دانلود فرم ستاد')
            )
          : React.createElement('div', { className: 'text-xs text-amber-800' }, 'فعلا فرم مرجع توسط ستاد بارگذاری نشده است.')
      ),
      React.createElement('div', { className: 'rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2' },
        React.createElement('h4', { className: 'text-sm font-semibold text-blue-800' }, 'بارگذاری فرم رضایت‌نامه'),
        React.createElement('p', { className: 'text-xs text-blue-700 leading-6' }, 'فایل رضایت‌نامه ولی را با فرمت PDF، JPG یا PNG بارگذاری کنید.'),
        React.createElement('label', { className: 'cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-white border border-blue-300 rounded-lg text-sm text-blue-700 hover:bg-blue-50' },
          React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'upload_file'),
          form.consentLetterName ? 'تغییر فایل' : 'انتخاب فایل',
          React.createElement('input', { type: 'file', accept: '.pdf,.jpg,.jpeg,.png', className: 'hidden', onChange: handleFileChange })
        ),
        form.consentLetterName && React.createElement('div', { className: 'text-xs text-green-700 inline-flex items-center gap-1' },
          React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'check_circle'),
          `${form.consentLetterName}${form.consentFileSize ? ' (' + form.consentFileSize + ')' : ''}`
        ),
        getConsentSource(form) && React.createElement('div', { className: 'flex items-center gap-2 flex-wrap' },
          React.createElement(Btn, { size: 'sm', variant: 'secondary', icon: 'visibility', onClick: function () { openConsentFile(form); } }, 'مشاهده فایل'),
          React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'download', onClick: function () { downloadConsentFile(form); } }, 'دانلود فایل')
        ),
        errors.consentLetterName && React.createElement('p', { className: 'text-xs text-red-600' }, errors.consentLetterName)
      ),
      React.createElement(Card, { title: 'خلاصه نهایی قبل از ثبت', padding: false },
        React.createElement('div', { className: 'p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm' },
          [
            { label: 'نام ارگان', value: form.orgName || '-' },
            { label: 'نوع ارگان', value: form.orgType === 'private' ? 'خصوصی' : 'دولتی' },
            { label: 'زمینه کاری', value: form.activityField || '-' },
            { label: 'استان / منطقه', value: `${form.province || '-'} / ${form.region || '-'}` },
            { label: 'کارشناس کارگاه', value: composeFullName(form.supervisorFirstName, form.supervisorLastName) || '-' },
            { label: 'سمت کارشناس', value: form.supervisorRole || '-' },
            { label: 'شماره تماس کارشناس', value: form.supervisorPhone || '-' },
            { label: 'ولی', value: parentNameFromSeed || '-' },
            { label: 'شماره تماس ولی', value: parentPhoneFromSeed || '-' }
          ].map(item => React.createElement('div', { key: item.label, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2' },
            React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, item.label),
            React.createElement('div', { className: 'font-semibold text-slate-800' }, item.value)
          ))
        )
      )
    );
  };

  if (myLoc && !showForm) return renderSummaryView();

  return React.createElement(React.Fragment, null,
    React.createElement('div', { className: 'space-y-6 fade-in w-full min-h-[calc(100vh-10.5rem)] flex flex-col' },
    React.createElement('div', null,
      React.createElement('h1', { className: 'text-2xl font-bold text-slate-900' }, 'ثبت محل کارورزی و کارآموزی'),
      React.createElement('p', { className: 'text-slate-500 text-sm mt-1' }, 'فرم مرحله‌به‌مرحله را تکمیل کنید. امکان ذخیره پیش‌نویس در همه مراحل فعال است.')
    ),

    React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white px-2.5 py-3 md:px-4 overflow-x-auto' },
      React.createElement('div', { className: 'flex items-center gap-1.5 md:gap-2 min-w-[700px] md:min-w-0' },
        steps.map(function (s, idx) {
          const isActive = idx === step;
          const isDone = idx < step;
          return React.createElement(React.Fragment, { key: s.key },
            React.createElement('div', { className: 'flex flex-col items-center text-center w-[118px] md:w-[132px]' },
              React.createElement('div', {
                className: `w-10 h-10 rounded-full border-2 flex items-center justify-center text-sm font-bold transition-all duration-300 ${isActive ? 'bg-blue-600 border-blue-600 text-white scale-110 shadow-[0_0_0_4px_rgba(59,130,246,0.18)]' : isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-300 text-slate-500'}`
              },
                isDone
                  ? React.createElement('span', { className: 'material-symbols-outlined text-[1rem] leading-none' }, 'done')
                  : String(idx + 1)
              ),
              React.createElement('div', {
                className: `mt-1 text-[11px] md:text-xs leading-5 font-semibold transition-colors duration-300 ${isActive ? 'text-blue-700' : isDone ? 'text-emerald-700' : 'text-slate-500'}`
              }, s.title)
            ),
            idx < lastStep && React.createElement('div', {
              className: `h-0.5 flex-1 min-w-[24px] rounded-full transition-colors duration-300 ${idx < step ? 'bg-emerald-400' : idx === step ? 'bg-blue-300' : 'bg-slate-200'}`
            })
          );
        })
      )
    ),

    React.createElement(Card, { title: steps[step].title, className: 'flex-1' },
      React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { key: steps[step].key, className: 'fade-in' }, renderStepContent()),
        React.createElement('div', { className: 'pt-4 mt-2 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2' },
          React.createElement('div', { className: 'flex flex-wrap items-center gap-2' },
            React.createElement(Btn, { variant: 'outline', icon: 'save', onClick: saveDraft }, 'ذخیره پیش‌نویس'),
            step > 0 && React.createElement(Btn, { variant: 'secondary', icon: 'arrow_forward', onClick: goPrev }, 'قبل'),
            step < lastStep && React.createElement(Btn, { icon: 'arrow_back', onClick: goNext }, 'بعدی')
          ),
          React.createElement('div', { className: 'flex flex-wrap items-center gap-2' },
            React.createElement(Btn, { variant: 'ghost', onClick: handleCancel }, 'بستن'),
            React.createElement(Btn, { variant: 'success', icon: 'send', onClick: submitFinal, disabled: step !== lastStep }, 'ثبت و ارسال به مدیر')
          )
        )
      )
    )
  ),
    renderConsentPreviewModal()
  );
}

