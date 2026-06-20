// ===================== REPORTS REVIEW PAGE =====================

function ReportsReviewPage() {
  const currentUser = useStore(s => s.currentUser);
  const users = useStore(s => s.users || []);
  const reports = useStore(s => s.reports || []);
  const [filter, setFilter] = React.useState('all');
  const [activeTab, setActiveTab] = React.useState('inbox');
  const scopedStudentIds = React.useMemo(function () {
    var managerSchool = String((currentUser && currentUser.school) || '').trim();
    return new Set(
      users
        .filter(function (u) {
          if (u.role !== ROLES.STUDENT) return false;
          var ownSchool = String(u.school || '').trim() === managerSchool;
          var guestHosted = !!u.internshipGuestActive && String(u.internshipHostSchool || '').trim() === managerSchool;
          return ownSchool || guestHosted;
        })
        .map(function (u) { return String(u.id); })
    );
  }, [users, currentUser]);

  const scopedReports = React.useMemo(function () {
    return reports.filter(function (r) { return scopedStudentIds.has(String(r.studentId)); });
  }, [reports, scopedStudentIds]);

  const inboxReports = scopedReports.filter(function (r) { return r.status === 'submitted'; });
  const outboxReports = scopedReports.filter(function (r) { return r.status !== 'submitted' && r.status !== 'draft'; });
  const baseReports = activeTab === 'inbox' ? inboxReports : outboxReports;
  const filtered = baseReports.filter(function (r) { return filter === 'all' || r.status === filter; });

  const handleBulkApprove = () => {
    const submitted = scopedReports.filter(function (r) { return r.status === 'submitted'; });
    submitted.forEach(function (r) { Actions.updateReportStatus(r.id, 'approved'); });
    Actions.showToast(`${submitted.length} گزارش تأیید شد`);
  };

  return React.createElement('div', { className: 'space-y-6 fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'reports-review', user: currentUser }),
    React.createElement('div', { className: 'page-header' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'گزارشات روزانه هنرجویان'),
        React.createElement('p', { className: 'text-gray-500 text-sm mt-1' }, `${inboxReports.length} در ورودی / ${outboxReports.length} در خروجی`)
      ),
      legacyCanRenderWriteActions('reports-review', currentUser)
        ? React.createElement('div', { className: 'page-header-actions' },
            React.createElement(Btn, { variant: 'success', icon: 'done_all', onClick: handleBulkApprove }, 'تأیید همه')
          )
        : null
    ),
    React.createElement('div', { className: 'flex gap-2 flex-wrap' },
      [
        { key: 'inbox', label: 'صندوق ورودی', count: inboxReports.length },
        { key: 'outbox', label: 'صندوق خروجی', count: outboxReports.length }
      ].map(function (tab) {
        return React.createElement('button', {
          key: tab.key,
          onClick: function () { setActiveTab(tab.key); },
          className: 'px-4 py-1.5 rounded-full text-sm font-medium border transition-all ' + (activeTab === tab.key ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600 hover:border-blue-300')
        }, tab.label + ' (' + tab.count + ')');
      })
    ),
    React.createElement('div', { className: 'flex gap-2 flex-wrap' },
      [{ value: 'all', label: 'همه' }, { value: 'submitted', label: 'در انتظار' }, { value: 'approved', label: 'تأیید شده' }].map(f =>
        React.createElement('button', { key: f.value, onClick: () => setFilter(f.value), className: `px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${filter === f.value ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600 hover:border-blue-300'}` }, f.label)
      )
    ),
    React.createElement(Card, { padding: false },
      React.createElement(Table, {
        columns: [
          { key: 'studentName', label: 'هنرجو' },
          { key: 'reportDate', label: 'تاریخ' },
          { key: 'title', label: 'عنوان' },
          { key: 'description', label: 'شرح', render: v => React.createElement('span', { className: 'text-xs text-gray-500' }, Utils.truncate(v, 40)) },
          { key: 'status', label: 'وضعیت', render: v => React.createElement(StatusBadge, { status: v }) },
          { key: 'id', label: 'عملیات', render: (id, row) => row.status === 'submitted' && legacyCanRenderWriteActions('reports-review', currentUser)
            ? React.createElement(Btn, { size: 'sm', variant: 'success', icon: 'check', onClick: () => Actions.updateReportStatus(id, 'approved') }, 'تأیید')
            : React.createElement('span', { className: 'text-xs text-gray-400' }, '—')
          }
        ],
        data: filtered,
        emptyMessage: activeTab === 'inbox' ? 'گزارشی در صندوق ورودی یافت نشد' : 'گزارشی در صندوق خروجی یافت نشد'
      })
    )
  );
}
