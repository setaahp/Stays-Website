// ===================== GRADE MANAGEMENT PAGE =====================

function GradeManagementPage() {
  const currentUser = useStore(s => s.currentUser);
  const { scores, users } = useStore(s => ({ scores: s.scores || [], users: s.users || [] }));
  const managerSchool = String((currentUser && currentUser.school) || '').trim();
  const students = users.filter(function (u) {
    if (u.role !== ROLES.STUDENT) return false;
    var ownSchool = String(u.school || '').trim() === managerSchool;
    var guestHosted = !!u.internshipGuestActive && String(u.internshipHostSchool || '').trim() === managerSchool;
    return ownSchool || guestHosted;
  });
  const [editing, setEditing] = React.useState(null);
  const [scoreForm, setScoreForm] = React.useState({ tech: 3, report: 3, attendance: 3, wsTech: 3, wsAtt: 3, nonTech: 'as_expected' });

  const handleSave = (studentId) => {
    const supCalc = Utils.calcSupervisorScore(scoreForm.tech, scoreForm.report, scoreForm.attendance);
    const wsCalc = Utils.calcWorkshopScore(scoreForm.wsTech, scoreForm.wsAtt);
    const final = Utils.calcFinalScore(supCalc, wsCalc);
    Actions.updateScore(studentId, 'crs1', {
      studentName: users.find(u => u.id === studentId)?.name,
      supervisorScore: { technicalActivities: scoreForm.tech, reportQuality: scoreForm.report, attendance: scoreForm.attendance, calculated: supCalc },
      workshopScore: { technicalActivities: scoreForm.wsTech, attendance: scoreForm.wsAtt, calculated: wsCalc },
      nonTechnical: scoreForm.nonTech,
      finalScore: final
    });
    setEditing(null);
  };

  var canWriteGrades = legacyCanRenderWriteActions('grades', currentUser);

  return React.createElement('div', { className: 'space-y-6 fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'grades', user: currentUser }),
    React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'ارزیابی و نمرات'),
    React.createElement(Card, { padding: false },
      React.createElement(Table, {
        columns: [
          { key: 'name', label: 'هنرجو' },
          { key: 'major', label: 'رشته' },
          { key: 'id', label: 'نمره مربی (۱۵)', render: (id) => {
            const sc = scores.find(s => s.studentId === id);
            return sc ? React.createElement('span', { className: `font-bold ${Utils.scoreColor(sc.supervisorScore?.calculated || 0)}` }, sc.supervisorScore?.calculated?.toFixed(1)) : React.createElement('span', { className: 'text-gray-400 text-xs' }, 'ثبت نشده');
          }},
          { key: 'id', label: 'نمره سرپرست (۵)', render: (id) => {
            const sc = scores.find(s => s.studentId === id);
            return sc ? React.createElement('span', { className: 'font-bold text-blue-600' }, sc.workshopScore?.calculated?.toFixed(1)) : React.createElement('span', { className: 'text-gray-400 text-xs' }, 'ثبت نشده');
          }},
          { key: 'id', label: 'نمره نهایی (۲۰)', render: (id) => {
            const sc = scores.find(s => s.studentId === id);
            return sc?.finalScore ? React.createElement('span', { className: `text-lg font-bold ${Utils.scoreColor(sc.finalScore)}` }, sc.finalScore.toFixed(1)) : React.createElement('span', { className: 'text-gray-400 text-xs' }, '—');
          }},
          { key: 'id', label: 'عملیات', render: (id, row) => {
            if (!canWriteGrades) return React.createElement('span', { className: 'text-xs text-gray-400' }, '—');
            const sc = scores.find(s => s.studentId === id);
            return React.createElement('div', { className: 'flex gap-2' },
              React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'edit', onClick: () => {
                setEditing(id);
                if (sc) setScoreForm({ tech: sc.supervisorScore.technicalActivities, report: sc.supervisorScore.reportQuality, attendance: sc.supervisorScore.attendance, wsTech: sc.workshopScore?.technicalActivities || 3, wsAtt: sc.workshopScore?.attendance || 3, nonTech: sc.nonTechnical || 'as_expected' });
              } }, 'ثبت نمره'),
              sc && !sc.isFinalized && React.createElement(Btn, { size: 'sm', variant: 'success', icon: 'lock', onClick: () => Actions.finalizeScore(id, 'crs1') }, 'نهایی کن')
            );
          }}
        ],
        data: students
      })
    ),
    // Edit modal
    canWriteGrades && React.createElement(Modal, { open: !!editing, onClose: () => setEditing(null), title: 'ثبت نمره هنرجو', size: 'md',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, { variant: 'secondary', onClick: () => setEditing(null) }, 'انصراف'),
        React.createElement(Btn, { onClick: () => handleSave(editing), icon: 'save' }, 'ذخیره نمره')
      )
    },
      editing && React.createElement('div', { className: 'space-y-5' },
        React.createElement('div', null,
          React.createElement('h4', { className: 'font-semibold text-gray-800 mb-3 text-sm flex items-center gap-2' },
            React.createElement('span', { className: 'w-6 h-6 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center text-xs font-bold' }, '۱'),
            'نمره مربی ناظر (از ۱۵)'
          ),
          React.createElement('div', { className: 'space-y-3' },
            [
              { key: 'tech', label: 'فعالیت‌های تخصصی' },
              { key: 'report', label: 'گزارش کار مناسب' },
              { key: 'attendance', label: 'حضور به موقع' }
            ].map(item => React.createElement('div', { key: item.key, className: 'flex items-center justify-between' },
              React.createElement('span', { className: 'text-sm text-gray-700' }, item.label),
              React.createElement('div', { className: 'flex gap-1' },
                [1, 2, 3].map(v => React.createElement('button', {
                  key: v, onClick: () => setScoreForm(f => ({ ...f, [item.key]: v })),
                  className: `w-8 h-8 rounded-lg text-sm font-bold border transition-all ${scoreForm[item.key] === v ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600 hover:border-blue-300'}`
                }, v))
              )
            )),
            React.createElement('div', { className: 'bg-blue-50 rounded-lg px-4 py-2 text-sm font-semibold text-blue-700 text-center' },
              `نمره مربی: ${Utils.calcSupervisorScore(scoreForm.tech, scoreForm.report, scoreForm.attendance).toFixed(2)} از ۱۵`
            )
          )
        ),
        React.createElement(Divider),
        React.createElement('div', null,
          React.createElement('h4', { className: 'font-semibold text-gray-800 mb-3 text-sm flex items-center gap-2' },
            React.createElement('span', { className: 'w-6 h-6 bg-purple-100 text-purple-700 rounded-full flex items-center justify-center text-xs font-bold' }, '۲'),
            'نمره سرپرست کارگاه (از ۵)'
          ),
          React.createElement('div', { className: 'space-y-3' },
            [
              { key: 'wsTech', label: 'فعالیت‌های تخصصی' },
              { key: 'wsAtt', label: 'حضور به موقع' }
            ].map(item => React.createElement('div', { key: item.key, className: 'flex items-center justify-between' },
              React.createElement('span', { className: 'text-sm text-gray-700' }, item.label),
              React.createElement('div', { className: 'flex gap-1' },
                [1, 2, 3].map(v => React.createElement('button', {
                  key: v, onClick: () => setScoreForm(f => ({ ...f, [item.key]: v })),
                  className: `w-8 h-8 rounded-lg text-sm font-bold border transition-all ${scoreForm[item.key] === v ? 'bg-purple-600 text-white border-purple-600' : 'border-gray-300 text-gray-600 hover:border-purple-300'}`
                }, v))
              )
            )),
            React.createElement('div', { className: 'bg-purple-50 rounded-lg px-4 py-2 text-sm font-semibold text-purple-700 text-center' },
              `نمره سرپرست: ${Utils.calcWorkshopScore(scoreForm.wsTech, scoreForm.wsAtt).toFixed(2)} از ۵`
            )
          )
        ),
        React.createElement(Divider),
        React.createElement(Select, { label: 'شایستگی غیرفنی', name: 'nonTech', value: scoreForm.nonTech, onChange: v => setScoreForm(f => ({ ...f, nonTech: v })),
          options: Object.entries(NON_TECHNICAL_LABELS).map(([value, label]) => ({ value, label })) }),
        React.createElement('div', { className: 'bg-green-50 rounded-lg px-4 py-3 text-center' },
          React.createElement('div', { className: 'text-xs text-green-600 mb-1' }, 'نمره نهایی (از ۲۰)'),
          React.createElement('div', { className: 'text-2xl font-bold text-green-700' },
            Utils.calcFinalScore(Utils.calcSupervisorScore(scoreForm.tech, scoreForm.report, scoreForm.attendance), Utils.calcWorkshopScore(scoreForm.wsTech, scoreForm.wsAtt)).toFixed(2)
          )
        )
      )
    )
  );
}
