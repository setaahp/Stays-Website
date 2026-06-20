// ===================== DAILY REPORTS PAGE =====================

function DailyReportsPage({ user }) {
  const reports = useStore((s) =>
    (s.reports || []).filter((r) => r.studentId === user.id),
  );
  const users = useStore((s) => s.users || SEED_USERS);
  const currentUser =
    users.find(function (item) {
      return item.id === user.id;
    }) || user;
  const reportAccess = Actions.getStudentReportAccessState(user.id);
  const [showForm, setShowForm] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState("inbox");
  const [form, setForm] = React.useState({
    title: "",
    description: "",
    reportDate: Utils.today(),
  });
  const [errors, setErrors] = React.useState({});

  function toEnglishDigits(value) {
    const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
    const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
    return String(value == null ? "" : value).replace(
      /[۰-۹٠-٩]/g,
      function (ch) {
        const faIndex = persianDigits.indexOf(ch);
        if (faIndex >= 0) return String(faIndex);
        const arIndex = arabicDigits.indexOf(ch);
        return arIndex >= 0 ? String(arIndex) : ch;
      },
    );
  }

  function getGradeLabel(value) {
    const normalized = toEnglishDigits(value).trim();
    if (normalized === "11" || normalized === "2") return "پایه یازدهم";
    if (normalized === "12" || normalized === "3") return "پایه دوازدهم";
    return normalized ? "پایه " + normalized : "پایه نامشخص";
  }

  const validate = () => {
    const e = {};
    if (!form.title) e.title = "عنوان الزامی است";
    else if (form.title.length > 50) e.title = "حداکثر ۵۰ کاراکتر";
    if (!form.description) e.description = "شرح الزامی است";
    else if (form.description.length > 300)
      e.description = "حداکثر ۳۰۰ کاراکتر";
    if (!form.reportDate) e.reportDate = "تاریخ الزامی است";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const openNewReportForm = () => {
    if (!reportAccess.allowed) {
      Actions.showToast(reportAccess.reason, "warning");
      return;
    }
    setShowForm(true);
  };

  const handleSubmit = () => {
    if (!reportAccess.allowed) {
      Actions.showToast(reportAccess.reason, "warning");
      return;
    }
    if (!validate()) return;
    const saved = Actions.addReport({
      studentId: user.id,
      studentName: user.name,
      courseId: "crs1",
      ...form,
    });
    if (!saved) return;
    setForm({ title: "", description: "", reportDate: Utils.today() });
    setShowForm(false);
  };

  const statusColors = {
    draft: "bg-gray-100",
    submitted: "bg-emerald-50",
    approved: "bg-green-50",
  };
  const inboxReports = reports.filter(function (rep) {
    return rep.status === "draft" || rep.status === "returned";
  });
  const outboxReports = reports.filter(function (rep) {
    return rep.status !== "draft" && rep.status !== "returned";
  });
  const visibleReports = activeTab === "inbox" ? inboxReports : outboxReports;

  const renderAccessDeniedView = () => {
    return (
      <div className="space-y-6 fade-in w-full min-h-[calc(100vh-10.5rem)] flex flex-col justify-center">
        <Card className="max-w-2xl mx-auto w-full" padding={false}>
          <div className="p-6 space-y-4">
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
              <div className="flex items-center gap-2 text-red-800 mb-1">
                <span className="material-symbols-outlined text-lg leading-none">
                  lock
                </span>
                <p className="text-base font-bold">شما دسترسی ندارید</p>
              </div>
              <p className="text-sm leading-7 text-red-700">
                {reportAccess.reason ||
                  "در حال حاضر امکان ثبت گزارش روزانه برای شما فعال نیست."}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-bold text-slate-800 mb-2">
                وضعیت فعلی شما
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p className="text-xs text-slate-500 mb-1">رشته</p>
                  <p className="font-semibold text-slate-800">
                    {currentUser.major || "-"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p className="text-xs text-slate-500 mb-1">پایه</p>
                  <p className="font-semibold text-slate-800">
                    {getGradeLabel(currentUser.grade)}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end">
              <Btn
                variant="outline"
                icon="arrow_forward"
                onClick={function () {
                  Actions.navigate("dashboard");
                }}
              >
                بازگشت به داشبورد
              </Btn>
            </div>
          </div>
        </Card>
      </div>
    );
  };

  if (!reportAccess.allowed && reports.length === 0) return renderAccessDeniedView();

  return (
    <div className="space-y-6 fade-in">
      <div className="page-header">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            دفتر گزارشات روزانه
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {`${inboxReports.length} در ورودی / ${outboxReports.length} در خروجی`}
          </p>
        </div>
        <div className="page-header-actions">
          <Btn icon="add" onClick={openNewReportForm}>
            گزارش جدید
          </Btn>
        </div>
      </div>
      {!reportAccess.allowed && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {reportAccess.reason}
        </div>
      )}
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
              className={
                "px-4 py-2 rounded-full text-sm font-medium border transition-all " +
                (activeTab === tab.key
                  ? "bg-blue-600 text-white border-blue-600"
                  : "border-gray-300 text-gray-600 hover:border-blue-300")
              }
            >
              {tab.label + " (" + tab.count + ")"}
            </button>
          );
        })}
      </div>
      {showForm && reportAccess.allowed && (
        <Card title="ثبت گزارش روزانه جدید">
          <div className="space-y-4 overflow-visible">
            <DateInput
              label="تاریخ گزارش"
              name="reportDate"
              value={form.reportDate}
              onChange={(v) => setForm((f) => ({ ...f, reportDate: v }))}
              error={errors.reportDate}
              required
            />
            <Input
              label="عنوان گزارش"
              name="title"
              value={form.title}
              onChange={(v) =>
                setForm((f) => ({ ...f, title: Utils.sanitize(v) }))
              }
              placeholder="حداکثر ۵۰ کاراکتر"
              maxLength={50}
              error={errors.title}
              required
            />
            <Textarea
              label="شرح فعالیت‌های روزانه"
              name="description"
              value={form.description}
              onChange={(v) =>
                setForm((f) => ({ ...f, description: Utils.sanitize(v) }))
              }
              placeholder="توضیح کاملی از فعالیت‌های امروز بنویسید... (حداکثر ۳۰۰ کاراکتر)"
              maxLength={300}
              error={errors.description}
              required
              rows={4}
            />
            <div className="flex justify-end gap-3">
              <Btn variant="secondary" onClick={() => setShowForm(false)}>
                انصراف
              </Btn>
              <Btn onClick={handleSubmit} icon="save">
                ثبت گزارش
              </Btn>
            </div>
          </div>
        </Card>
      )}
      {visibleReports.length === 0 ? (
        <EmptyState
          icon={activeTab === "inbox" ? "inbox" : "outbox"}
          title={
            activeTab === "inbox"
              ? "گزارشی در صندوق ورودی ندارید"
              : "گزارشی در صندوق خروجی ندارید"
          }
          description={
            activeTab === "inbox"
              ? "گزارش‌های پیش‌نویس یا برگشتی شما اینجا می‌مانند تا آن‌ها را تکمیل و ارسال کنید."
              : "گزارش‌های ارسال‌شده و بررسی‌شده شما اینجا نمایش داده می‌شود."
          }
          action={
            activeTab === "inbox" && reportAccess.allowed ? (
              <Btn onClick={openNewReportForm} icon="add">
                گزارش جدید
              </Btn>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleReports
            .slice()
            .reverse()
            .map((rep) => (
              <div
                key={rep.id}
                className={`card p-4 ${statusColors[rep.status] || ""} border-r-4 ${rep.status === "approved" ? "border-r-green-500" : rep.status === "submitted" ? "border-r-emerald-500" : "border-r-gray-300"}`}
              >
                <div className="flex items-start justify-between flex-wrap gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-gray-800">
                        {rep.title}
                      </span>
                      <StatusBadge status={rep.status} />
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {rep.description}
                    </p>
                  </div>
                  <div className="text-xs text-gray-400 whitespace-nowrap">
                    {rep.reportDate}
                  </div>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
