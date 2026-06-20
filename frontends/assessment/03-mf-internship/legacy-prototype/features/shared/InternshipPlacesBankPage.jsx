// ===================== INTERNSHIP PLACES BANK PAGE =====================

function InternshipPlacesBankPage({ user }) {
  var users = useStore(function (s) { return s.users || []; });
  var places = useStore(function (s) { return s.internshipPlaces || []; });
  var requests = useStore(function (s) { return s.internshipPlaceRequests || []; });
  var currentUser = useStore(function (s) { return s.currentUser; });
  var actorId = currentUser && currentUser.id ? currentUser.id : (user && user.id ? user.id : '');

  var canManage = [ROLES.MANAGER, ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT].includes(user.role);
  var canReview = user.role === ROLES.SUPERVISOR;

  var _useState = React.useState('places');
  var tab = _useState[0];
  var setTab = _useState[1];

  var _useState2 = React.useState(false);
  var showForm = _useState2[0];
  var setShowForm = _useState2[1];

  var _useState3 = React.useState({
    name: '',
    placeType: 'company',
    province: user.province || '',
    region: user.region || '',
    address: '',
    phone: '',
    supervisorName: '',
    supervisorContact: '',
    capacity_total: '1',
    majorsText: '',
    description: '',
    visibility_scope_type: user.role === ROLES.MANAGER ? 'school_only' : (user.role === ROLES.REGION_EXPERT ? 'region_all' : 'province_all'),
    visibility_scope_ids_text: user.role === ROLES.MANAGER ? (user.school || '') : ''
  });
  var form = _useState3[0];
  var setForm = _useState3[1];

  function resetForm() {
    setForm({
      name: '',
      placeType: 'company',
      province: user.province || '',
      region: user.region || '',
      address: '',
      phone: '',
      supervisorName: '',
      supervisorContact: '',
      capacity_total: '1',
      majorsText: '',
      description: '',
      visibility_scope_type: user.role === ROLES.MANAGER ? 'school_only' : (user.role === ROLES.REGION_EXPERT ? 'region_all' : 'province_all'),
      visibility_scope_ids_text: user.role === ROLES.MANAGER ? (user.school || '') : ''
    });
  }

  function parseScopeIds() {
    return String(form.visibility_scope_ids_text || '')
      .split(',')
      .map(function (x) { return String(x || '').trim(); })
      .filter(Boolean);
  }

  function handleCreatePlace() {
    var majors = String(form.majorsText || '').split(',').map(function (x) { return String(x || '').trim(); }).filter(Boolean);
    var created = Actions.createInternshipPlace({
      name: form.name,
      placeType: form.placeType,
      province: form.province,
      region: form.region,
      address: form.address,
      phone: form.phone,
      supervisorName: form.supervisorName,
      supervisorContact: form.supervisorContact,
      capacity_total: Number(form.capacity_total || 0),
      majors: majors,
      description: form.description,
      visibility_scope_type: form.visibility_scope_type,
      visibility_scope_ids: parseScopeIds()
    }, actorId);
    if (created) {
      setShowForm(false);
      resetForm();
    }
  }

  function handleTogglePlaceStatus(place) {
    var next = String(place.status || '') === 'active' ? 'inactive' : 'active';
    Actions.setInternshipPlaceStatus(place.id, next, actorId);
  }

  function handlePromoteManual(req) {
    Actions.promoteManualPlaceToBank(req.id, actorId, null);
  }

  function handleSupervisorDecision(req, decision) {
    Actions.reviewInternshipPlaceRequest(req.id, decision, actorId, '');
  }

  var studentById = {};
  users.forEach(function (u) { studentById[String(u.id)] = u; });

  var manualRequests = requests.filter(function (r) { return !r.placeId && !!r.manualPlaceDraft; });
  var pendingForSupervisor = requests.filter(function (r) { return String(r.status || '') === 'pending_workshop_supervisor_approval'; });

  return React.createElement('div', { className: 'space-y-6 fade-in' },
    React.createElement('div', { className: 'page-header' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'بانک مکان کارآموزی/کارورزی'),
        React.createElement('p', { className: 'text-gray-500 text-sm mt-1' }, 'مدیریت مکان‌ها، دامنه مشاهده و صف درخواست‌ها')
      ),
      canManage && React.createElement(Btn, {
        icon: 'add',
        onClick: function () {
          setShowForm(true);
          resetForm();
        }
      }, 'افزودن مکان جدید')
    ),

    React.createElement('div', { className: 'flex gap-2 flex-wrap' },
      React.createElement(Btn, { size: 'sm', variant: tab === 'places' ? 'primary' : 'outline', onClick: function () { setTab('places'); } }, 'لیست مکان‌ها'),
      canManage && React.createElement(Btn, { size: 'sm', variant: tab === 'manual' ? 'primary' : 'outline', onClick: function () { setTab('manual'); } }, 'درخواست‌های دستی'),
      canReview && React.createElement(Btn, { size: 'sm', variant: tab === 'supervisor' ? 'primary' : 'outline', onClick: function () { setTab('supervisor'); } }, 'صف بررسی سرپرست')
    ),

    showForm && canManage && React.createElement(Card, { title: 'ثبت مکان جدید' },
      React.createElement('div', { className: 'grid grid-cols-1 md:grid-cols-2 gap-3' },
        React.createElement(Input, { label: 'نام مکان', value: form.name, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { name: v }); }); }, required: true }),
        React.createElement(Input, { label: 'نوع مکان', value: form.placeType, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { placeType: v }); }); } }),
        React.createElement(Input, { label: 'استان', value: form.province, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { province: v }); }); }, required: true }),
        React.createElement(Input, { label: 'منطقه/شهرستان', value: form.region, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { region: v }); }); }, required: true }),
        React.createElement(Input, { label: 'شماره تماس', value: form.phone, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { phone: v }); }); } }),
        React.createElement(Input, { label: 'ظرفیت پذیرش', value: form.capacity_total, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { capacity_total: v }); }); }, required: true }),
        React.createElement(Input, { label: 'نام سرپرست', value: form.supervisorName, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorName: v }); }); } }),
        React.createElement(Input, { label: 'تماس سرپرست', value: form.supervisorContact, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorContact: v }); }); } }),
        React.createElement(Input, { label: 'رشته‌ها (با , جدا کنید)', value: form.majorsText, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { majorsText: v }); }); } }),
        React.createElement(Select, {
          label: 'دامنه مشاهده',
          value: form.visibility_scope_type,
          onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { visibility_scope_type: v }); }); },
          options: user.role === ROLES.MANAGER
            ? [{ value: 'school_only', label: 'فقط مدرسه' }]
            : user.role === ROLES.REGION_EXPERT
              ? [{ value: 'region_all', label: 'کل منطقه' }, { value: 'selected_schools', label: 'مدارس منتخب' }]
              : [{ value: 'province_all', label: 'کل استان' }, { value: 'selected_regions', label: 'مناطق منتخب' }, { value: 'selected_schools', label: 'مدارس منتخب' }]
        }),
        React.createElement('div', { className: 'md:col-span-2' },
          React.createElement(Input, { label: 'Scope IDs (جداشده با ,)', value: form.visibility_scope_ids_text, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { visibility_scope_ids_text: v }); }); }, placeholder: 'مثال: تهران::منطقه 2 یا هنرستان آزادی' })
        ),
        React.createElement('div', { className: 'md:col-span-2' },
          React.createElement(Textarea, { label: 'آدرس کامل', value: form.address, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { address: v }); }); }, rows: 2 })
        ),
        React.createElement('div', { className: 'md:col-span-2' },
          React.createElement(Textarea, { label: 'توضیحات تکمیلی', value: form.description, onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { description: v }); }); }, rows: 2 })
        )
      ),
      React.createElement('div', { className: 'flex justify-end gap-2 mt-4' },
        React.createElement(Btn, { variant: 'secondary', onClick: function () { setShowForm(false); } }, 'انصراف'),
        React.createElement(Btn, { icon: 'save', onClick: handleCreatePlace }, 'ثبت مکان')
      )
    ),

    tab === 'places' && React.createElement(Card, { padding: false },
      React.createElement(Table, {
        columns: [
          { key: 'name', label: 'نام مکان' },
          { key: 'province', label: 'استان' },
          { key: 'region', label: 'منطقه' },
          {
            key: 'capacity_remaining',
            label: 'ظرفیت',
            render: function (v, row) { return String(v || 0) + ' / ' + String(row.capacity_total || 0); }
          },
          { key: 'status', label: 'وضعیت', render: function (v) { return STATUS_LABELS[v] || v; } },
          {
            key: 'id',
            label: 'اقدام',
            render: function (_, row) {
              if (!canManage) return '-';
              return React.createElement(Btn, { size: 'sm', variant: 'outline', onClick: function () { handleTogglePlaceStatus(row); } }, String(row.status) === 'active' ? 'غیرفعال‌سازی' : 'فعال‌سازی');
            }
          }
        ],
        data: places,
        emptyMessage: 'مکانی ثبت نشده است'
      })
    ),

    tab === 'manual' && canManage && React.createElement(Card, { padding: false },
      React.createElement(Table, {
        columns: [
          { key: 'studentId', label: 'هنرجو', render: function (v) { return (studentById[String(v)] && studentById[String(v)].name) || v; } },
          { key: 'updatedAt', label: 'آخرین بروزرسانی' },
          { key: 'status', label: 'وضعیت', render: function (v) { return STATUS_LABELS[v] || v; } },
          {
            key: 'id',
            label: 'اقدام مدیر',
            render: function (_, row) {
              return React.createElement(Btn, { size: 'sm', icon: 'add_business', onClick: function () { handlePromoteManual(row); } }, 'افزودن به بانک');
            }
          }
        ],
        data: manualRequests,
        emptyMessage: 'درخواست دستی برای بررسی مدیر وجود ندارد'
      })
    ),

    tab === 'supervisor' && canReview && React.createElement(Card, { padding: false },
      React.createElement(Table, {
        columns: [
          { key: 'studentId', label: 'هنرجو', render: function (v) { return (studentById[String(v)] && studentById[String(v)].name) || v; } },
          { key: 'placeId', label: 'مکان', render: function (v, row) {
            if (!v && row.manualPlaceDraft) return (row.manualPlaceDraft.name || row.manualPlaceDraft.orgName || 'ثبت دستی');
            var p = places.find(function (x) { return String(x.id) === String(v); });
            return p ? p.name : '-';
          } },
          { key: 'status', label: 'وضعیت', render: function (v) { return STATUS_LABELS[v] || v; } },
          {
            key: 'id',
            label: 'تصمیم سرپرست',
            render: function (_, row) {
              return React.createElement('div', { className: 'flex gap-2' },
                React.createElement(Btn, { size: 'sm', variant: 'success', onClick: function () { handleSupervisorDecision(row, 'approve'); } }, 'تایید'),
                React.createElement(Btn, { size: 'sm', variant: 'outline', onClick: function () { handleSupervisorDecision(row, 'reject'); } }, 'رد')
              );
            }
          }
        ],
        data: pendingForSupervisor,
        emptyMessage: 'درخواستی در صف بررسی سرپرست وجود ندارد'
      })
    )
  );
}

