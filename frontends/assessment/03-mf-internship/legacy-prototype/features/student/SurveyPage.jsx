// ===================== SURVEY PAGE =====================

function SurveyPage({ user }) {
  const surveys = useStore((s) => s.surveys || []);
  const mySurvey = surveys.find((s) => s.studentId === user.id);
  const [answers, setAnswers] = React.useState({});
  const [submitted, setSubmitted] = React.useState(false);

  if (mySurvey || submitted)
    return (
      <div className="max-w-lg mx-auto fade-in">
        <div className="card p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-3xl text-green-600">
              check_circle
            </span>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            نظرسنجی ثبت شد
          </h2>
          <p className="text-gray-600 text-sm">
            با تشکر از شرکت در نظرسنجی. نظرات شما برای بهبود کیفیت دوره‌ها
            استفاده می‌شود.
          </p>
        </div>
      </div>
    );

  const handleSubmit = () => {
    if (Object.keys(answers).length < SURVEY_QUESTIONS.length) {
      Actions.showToast("لطفاً به تمام سؤالات پاسخ دهید", "warning");
      return;
    }
    Actions.submitSurvey({
      studentId: user.id,
      courseId: "crs1",
      questions: answers,
    });
    setSubmitted(true);
  };

  return (
    <div className="space-y-6 fade-in max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">نظرسنجی کیفیت دوره</h1>
        <p className="text-gray-500 text-sm mt-1">
          پاسخ به این نظرسنجی شرط محاسبه نمره نهایی است
        </p>
      </div>
      <Card>
        <div className="space-y-6">
          {SURVEY_QUESTIONS.map((q, i) => (
            <div key={q.key}>
              <h4 className="text-sm font-semibold text-gray-800 mb-2">
                {`${i + 1}. ${q.label}`}
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {q.options.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-all text-sm ${answers[q.key] === opt.value ? "bg-blue-50 border-blue-400 text-blue-700 font-medium" : "border-gray-200 hover:border-blue-200"}`}
                  >
                    <input
                      type="radio"
                      name={q.key}
                      value={opt.value}
                      checked={answers[q.key] === opt.value}
                      onChange={() =>
                        setAnswers((a) => ({ ...a, [q.key]: opt.value }))
                      }
                      className="sr-only"
                    />
                    {answers[q.key] === opt.value && (
                      <span className="material-symbols-outlined text-sm">
                        radio_button_checked
                      </span>
                    )}
                    {answers[q.key] !== opt.value && (
                      <span className="material-symbols-outlined text-sm text-gray-400">
                        radio_button_unchecked
                      </span>
                    )}
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="flex justify-end pt-2 border-t border-gray-100">
            <Btn onClick={handleSubmit} icon="send" size="lg">
              ارسال نظرسنجی
            </Btn>
          </div>
        </div>
      </Card>
    </div>
  );
}
