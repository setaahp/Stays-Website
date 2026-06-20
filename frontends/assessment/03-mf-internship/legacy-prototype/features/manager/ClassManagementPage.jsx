// ===================== CLASS MANAGEMENT PAGE =====================

function ClassManagementPage() {
  const currentUser = useStore(s => s.currentUser);
  const { classes, users } = useStore(s => ({ classes: s.classes || [], users: s.users || [] }));
  const [showForm, setShowForm] = React.useState(false);
  const [form, setForm] = React.useState({ name: '', major: '', grade: '11' });
  const [selected, setSelected] = React.useState(null);

  const managerSchool = String((currentUser && currentUser.school) || '').trim();
  const managerProvince = String((currentUser && currentUser.province) || '').trim();
  const managerRegion = String((currentUser && currentUser.region) || '').trim();

  const students = users.filter(function (u) {
    if (u.role !== ROLES.STUDENT) return false;
    var ownSchool = String(u.school || '').trim() === managerSchool;
    var guestHosted = !!u.internshipGuestActive && String(u.internshipHostSchool || '').trim() === managerSchool;
    return ownSchool || guestHosted;
  });
  const supervisors = users.filter(function (u) {
    return (u.role === ROLES.SUPERVISOR || u.role === ROLES.WORKSHOP_EXPERT) &&
      String(u.school || '').trim() === managerSchool;
  });

  const studentsById = React.useMemo(function () {
    var map = {};
    users.forEach(function (u) { map[String(u.id)] = u; });
    return map;
  }, [users]);

  function resolveClassSchool(cls) {
    if (cls && cls.school) return String(cls.school || '').trim();
    var firstStudentId = cls && Array.isArray(cls.studentIds) ? cls.studentIds[0] : null;
    var st = firstStudentId ? studentsById[String(firstStudentId)] : null;
    return String((st && st.school) || '').trim();
  }

  const scopedClasses = classes.filter(function (cls) {
    return resolveClassSchool(cls) === managerSchool;
  });

  const handleCreate = () => {
    if (!form.name || !form.major) { Actions.showToast('لطفاً تمام فیلدها را پر کنید', 'warning'); return; }
    Actions.addClass({
      name: form.name,
      major: form.major,
      grade: parseInt(form.grade),
      maxStudents: 30,
      supervisorId: null,
      courseId: 'crs1',
      school: currentUser ? currentUser.school : '',
      province: managerProvince,
      region: managerRegion,
      createdBy: currentUser ? currentUser.id : ''
    });
    setForm({ name: '', major: '', grade: '11' });
    setShowForm(false);
  };

  var canWriteClasses = legacyCanRenderWriteActions('classes', currentUser);

  return React.createElement('div', { className: 'space-y-6 fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'classes', user: currentUser }),
    React.createElement('div', { className: 'page-header' },
      React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'کلاس‌بندی'),
      canWriteClasses
        ? React.createElement('div', { className: 'page-header-actions' },
            React.createElement(Btn, { icon: 'add', onClick: () => setShowForm(true) }, 'کلاس جدید')
          )
        : null
    ),
    canWriteClasses && showForm && React.createElement(Card, { title: 'ایجاد کلاس جدید' },
      React.createElement('div', { className: 'grid grid-cols-1 md:grid-cols-3 gap-4' },
        React.createElement(Input, { label: 'نام کلاس', name: 'name', value: form.name, onChange: v => setForm(f => ({ ...f, name: v })), placeholder: 'مثال: کلاس کارورزی کامپیوتر 1' }),
        React.createElement(Select, { label: 'رشته', name: 'major', value: form.major, onChange: v => setForm(f => ({ ...f, major: v })), options: MAJORS, placeholder: 'انتخاب رشته' }),
        React.createElement(Select, { label: 'پایه', name: 'grade', value: form.grade, onChange: v => setForm(f => ({ ...f, grade: v })), options: [{ value: '11', label: 'پایه ۱۱' }, { value: '12', label: 'پایه ۱۲' }] })
      ),
      React.createElement('div', { className: 'flex justify-end gap-3 mt-4' },
        React.createElement(Btn, { variant: 'secondary', onClick: () => setShowForm(false) }, 'انصراف'),
        React.createElement(Btn, { onClick: handleCreate, icon: 'add' }, 'ایجاد کلاس')
      )
    ),
    scopedClasses.length === 0 ? React.createElement(EmptyState, { icon: 'groups', title: 'کلاسی ایجاد نشده', action: canWriteClasses ? React.createElement(Btn, { onClick: () => setShowForm(true), icon: 'add' }, 'ایجاد اولین کلاس') : null })
    : React.createElement('div', { className: 'grid grid-cols-1 md:grid-cols-2 gap-4' },
      scopedClasses.map(cls => React.createElement('div', { key: cls.id, className: 'card card-hover p-5' },
        React.createElement('div', { className: 'flex items-start justify-between mb-3' },
          React.createElement('div', null,
            React.createElement('h3', { className: 'font-bold text-gray-900' }, cls.name),
            React.createElement('p', { className: 'text-sm text-gray-500 mt-0.5' }, `${cls.major} | پایه ${cls.grade}`)
          ),
          React.createElement(Badge, { variant: 'primary' }, `${cls.studentIds.length}/${cls.maxStudents} هنرجو`)
        ),
        React.createElement(ProgressBar, { value: cls.studentIds.length, max: cls.maxStudents, label: 'ظرفیت' }),
        React.createElement('div', { className: 'mt-3 text-sm text-gray-600' },
          React.createElement('span', { className: 'flex items-center gap-1' },
            React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'supervisor_account'),
            cls.supervisorId ? users.find(u => u.id === cls.supervisorId)?.name || 'نامشخص' : 'مربی تخصیص نیافته'
          )
        ),
        React.createElement('div', { className: 'flex gap-2 mt-3' },
          React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'visibility', onClick: () => setSelected(cls) }, 'جزئیات'),
          !cls.supervisorId && React.createElement(Btn, { size: 'sm', variant: 'secondary', icon: 'person_add', onClick: () => {
            const sup = supervisors[0];
            if (sup) Actions.assignSupervisor(cls.id, sup.id);
          } }, 'تخصیص مربی')
        )
      ))
    ),
    // Class detail modal
    React.createElement(Modal, { open: !!selected, onClose: () => setSelected(null), title: selected?.name || '', size: 'lg' },
      selected && React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'grid grid-cols-3 gap-3 text-sm' },
          [
            { label: 'رشته', value: selected.major },
            { label: 'پایه', value: selected.grade },
            { label: 'ظرفیت', value: `${selected.studentIds.length}/${selected.maxStudents}` }
          ].map(item => React.createElement('div', { key: item.label, className: 'bg-gray-50 rounded-lg px-3 py-2 text-center' },
            React.createElement('div', { className: 'text-xs text-gray-500 mb-0.5' }, item.label),
            React.createElement('div', { className: 'font-bold text-gray-800' }, item.value)
          ))
        ),
        React.createElement('h4', { className: 'font-semibold text-gray-700 text-sm' }, 'هنرجویان'),
        React.createElement('div', { className: 'space-y-2' },
          selected.studentIds.map(sid => {
            const st = students.find(s => s.id === sid);
            return st ? React.createElement('div', { key: sid, className: 'flex items-center gap-3 px-3 py-2 bg-gray-50 rounded-lg' },
              React.createElement('div', { className: 'w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center' }, st.name[0]),
              React.createElement('div', null,
                React.createElement('div', { className: 'text-sm font-medium text-gray-800' }, st.name),
                React.createElement('div', { className: 'text-xs text-gray-500' }, st.major)
              )
            ) : null;
          })
        ),
        selected.studentIds.length < selected.maxStudents && React.createElement('div', null,
          React.createElement('h4', { className: 'font-semibold text-gray-700 text-sm mb-2' }, 'افزودن هنرجو'),
          React.createElement('div', { className: 'grid grid-cols-2 gap-2' },
            students.filter(s => !selected.studentIds.includes(s.id)).map(s => React.createElement('button', {
              key: s.id, onClick: () => { Actions.addStudentToClass(selected.id, s.id); setSelected(prev => ({ ...prev, studentIds: [...prev.studentIds, s.id] })); },
              className: 'flex items-center gap-2 px-3 py-2 bg-white border border-gray-200 rounded-lg hover:border-blue-300 text-sm text-right'
            },
              React.createElement('span', { className: 'material-symbols-outlined text-sm text-blue-500' }, 'person_add'),
              s.name
            ))
          )
        )
      )
    )
  );
}

