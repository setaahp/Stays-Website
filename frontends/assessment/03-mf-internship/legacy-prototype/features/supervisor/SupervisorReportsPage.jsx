// ===================== SUPERVISOR REPORTS PAGE =====================

function SupervisorReportsPage() {
  const { reports, classes, users } = useStore((s) => ({
    reports: s.reports || [],
    classes: s.classes || [],
    users: s.users || [],
  }));
  const currentUser = useStore((s) => s.currentUser);
  const myClasses = classes.filter((c) => c.supervisorId === currentUser.id);
  const myStudentIds = myClasses.flatMap((c) => c.studentIds);
  const myReports = reports.filter((r) => myStudentIds.includes(r.studentId));
  const [activeTab, setActiveTab] = React.useState("inbox");
  const [filter, setFilter] = React.useState("submitted");
  const inboxReports = myReports.filter(function (r) {
    return r.status === "submitted";
  });
  const outboxReports = myReports.filter(function (r) {
    return r.status !== "submitted" && r.status !== "draft";
  });
  const baseReports = activeTab === "inbox" ? inboxReports : outboxReports;
  const filtered = baseReports.filter(
    (r) => filter === "all" || r.status === filter,
  );

  const canWriteReports = legacyCanRenderWriteActions("reports-review", currentUser);

  return (
    <div className="space-y-6 fade-in">
      <LegacyModuleReadOnlyBanner route="reports-review" user={currentUser} />
      <div className="page-header">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">تأیید گزارشات</h1>
          <p className="text-gray-500 text-sm mt-1">
            {`${inboxReports.length} در ورودی / ${outboxReports.length} در خروجی`}
          </p>
        </div>
        {canWriteReports ? (
        <div className="page-header-actions">
          <Btn
            variant="success"
            icon="done_all"
            onClick={() =>
              myReports
                .filter((r) => r.status === "submitted")
                .forEach((r) => Actions.updateReportStatus(r.id, "approved"))
            }
          >
            تأیید همه
          </Btn>
        </div>
        ) : null}
      </div>
      <div className="flex gap-2 flex-wrap">
        {[
          { key: "inbox", label: "صندوق ورودی", count: inboxReports.length },
          { key: "outbox", label: "صندوق خروجی", count: outboxReports.length },
        ].map(function (tab) {
          return (
            <button
              key={tab.key}
              onClick={function () {
                setActiveTab(tab.key);
              }}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${activeTab === tab.key ? "bg-teal-600 text-white border-teal-600" : "border-gray-300 text-gray-600 hover:border-teal-300"}`}
            >
              {tab.label + " (" + tab.count + ")"}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        {[
          { value: "all", label: "همه" },
          { value: "submitted", label: "در انتظار" },
          { value: "approved", label: "تأیید شده" },
        ].map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${filter === f.value ? "bg-teal-600 text-white border-teal-600" : "border-gray-300 text-gray-600 hover:border-teal-300"}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <Card padding={false}>
        <Table
          columns={[
            { key: "studentName", label: "هنرجو" },
            { key: "reportDate", label: "تاریخ" },
            { key: "title", label: "عنوان" },
            {
              key: "description",
              label: "شرح",
              render: (v) => (
                <span className="text-xs text-gray-500">
                  {Utils.truncate(v, 50)}
                </span>
              ),
            },
            {
              key: "status",
              label: "وضعیت",
              render: (v) => <StatusBadge status={v} />,
            },
            {
              key: "id",
              label: "عملیات",
              render: (id, row) =>
                row.status === "submitted" && canWriteReports ? (
                  <Btn
                    size="sm"
                    variant="success"
                    icon="check"
                    onClick={() => Actions.updateReportStatus(id, "approved")}
                  >
                    تأیید
                  </Btn>
                ) : (
                  <span className="text-xs text-gray-400">✓</span>
                ),
            },
          ]}
          data={filtered}
          emptyMessage={
            activeTab === "inbox"
              ? "گزارشی در صندوق ورودی یافت نشد"
              : "گزارشی در صندوق خروجی یافت نشد"
          }
        />
      </Card>
    </div>
  );
}
