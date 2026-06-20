// ===================== EXPERIENCES PAGE =====================

function ExperiencesPage({ user }) {
  const experiences = useStore((s) =>
    (s.experiences || []).filter((e) => e.studentId === user.id),
  );
  const [showForm, setShowForm] = React.useState(false);
  const [form, setForm] = React.useState({
    title: "",
    description: "",
    major: user.major,
  });
  const [errors, setErrors] = React.useState({});

  const validate = () => {
    const e = {};
    if (!form.title) e.title = "عنوان الزامی است";
    if (!form.description) e.description = "شرح الزامی است";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    if (experiences.length >= 5) {
      Actions.showToast("حداکثر ۵ تجربه می‌توانید ثبت کنید", "warning");
      return;
    }
    Actions.addExperience({ studentId: user.id, courseId: "crs1", ...form });
    setForm({ title: "", description: "", major: user.major });
    setShowForm(false);
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="page-header">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">تجربیات دوره</h1>
          <p className="text-gray-500 text-sm mt-1">
            {`${experiences.length}/5 تجربه ثبت شده`}
          </p>
        </div>
        <div className="page-header-actions">
          {experiences.length < 5 && (
            <Btn icon="add" onClick={() => setShowForm(true)}>
              تجربه جدید
            </Btn>
          )}
        </div>
      </div>
      {showForm && (
        <Card title="ثبت تجربه جدید">
          <div className="space-y-4">
            <Input
              label="عنوان تجربه"
              name="title"
              value={form.title}
              onChange={(v) => setForm((f) => ({ ...f, title: v }))}
              maxLength={60}
              error={errors.title}
              required
              placeholder="مثال: یادگیری برنامه‌نویسی پایتون"
            />
            <Textarea
              label="شرح تجربه"
              name="description"
              value={form.description}
              onChange={(v) => setForm((f) => ({ ...f, description: v }))}
              maxLength={500}
              error={errors.description}
              required
              rows={4}
              placeholder="توضیح دهید چه تجربه‌ای کسب کردید..."
            />
            <div className="flex justify-end gap-3">
              <Btn variant="secondary" onClick={() => setShowForm(false)}>
                انصراف
              </Btn>
              <Btn onClick={handleSubmit} icon="save">
                ثبت تجربه
              </Btn>
            </div>
          </div>
        </Card>
      )}
      {experiences.length === 0 ? (
        <EmptyState
          icon="lightbulb"
          title="تجربه‌ای ثبت نشده"
          description="تجربیاتی که در دوره کارآموزی کسب کردید را اینجا ثبت کنید"
          action={
            <Btn onClick={() => setShowForm(true)} icon="add">
              اولین تجربه
            </Btn>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {experiences.map((exp) => (
            <div key={exp.id} className="card card-hover p-5">
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-semibold text-gray-900">{exp.title}</h3>
                <StatusBadge status={exp.status} />
              </div>
              <p className="text-sm text-gray-600 leading-relaxed mb-3">
                {exp.description}
              </p>
              <div className="flex items-center gap-3 text-xs text-gray-400">
                <span>{exp.createdAt}</span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">
                    favorite
                  </span>
                  {exp.likes}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
