// ===================== SURVEY RESULTS PAGE =====================

function SurveyResultsPage() {
  const surveys = useStore((s) => s.surveys || []);
  if (surveys.length === 0)
    return (
      <EmptyState
        icon="bar_chart"
        title="هنوز نظرسنجی ثبت نشده"
        description="هنرجویان باید نظرسنجی را تکمیل کنند"
      />
    );

  const qLabels = {
    q1: "تعداد بازدید",
    q2: "کیفیت تجهیزات",
    q3: "شایستگی سرپرست",
    q4: "رفتار محل",
    q5: "آموزش عملی",
    q6: "ارتباط با رشته",
    q7: "مهارت جدید",
  };
  const valScore = {
    excellent: 4,
    good: 3,
    average: 2,
    poor: 1,
    "1_per_week": 1,
    "2_per_week": 2,
    "3_per_week": 3,
    not_done: 0,
  };

  const averages = Object.keys(qLabels).map((qk) => {
    const vals = surveys.map((s) => valScore[s.questions[qk]] || 0);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return {
      key: qk,
      label: qLabels[qk],
      avg: Math.round(avg * 10) / 10,
      pct: Math.round((avg / 4) * 100),
    };
  });

  return (
    <div className="space-y-6 fade-in">
      <h1 className="text-2xl font-bold text-gray-900">نتایج نظرسنجی</h1>
      <StatCard
        label="تعداد پاسخ‌دهندگان"
        value={surveys.length}
        icon="poll"
        color="blue"
      />
      <Card title="میانگین امتیازات">
        <div className="space-y-4">
          {averages.map((item) => (
            <div key={item.key}>
              <ProgressBar
                value={item.pct}
                max={100}
                label={`${item.label}: ${item.avg}/4`}
                color={
                  item.avg >= 3 ? "green" : item.avg >= 2 ? "amber" : "red"
                }
              />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
