// ===================== HR MANAGEMENT PAGE =====================

function HRManagementPage() {
  const currentUser = useStore((s) => s.currentUser);
  const { users, classes } = useStore((s) => ({
    users: s.users || [],
    classes: s.classes || [],
  }));
  const managerSchool = String(
    (currentUser && currentUser.school) || "",
  ).trim();

  const studentsById = React.useMemo(
    function () {
      var map = {};
      users.forEach(function (u) {
        map[String(u.id)] = u;
      });
      return map;
    },
    [users],
  );

  function resolveClassSchool(cls) {
    if (cls && cls.school) return String(cls.school || "").trim();
    var firstStudentId =
      cls && Array.isArray(cls.studentIds) ? cls.studentIds[0] : null;
    var st = firstStudentId ? studentsById[String(firstStudentId)] : null;
    return String((st && st.school) || "").trim();
  }

  const scopedClasses = classes.filter(function (cls) {
    return resolveClassSchool(cls) === managerSchool;
  });

  const supervisors = users.filter(function (u) {
    return (
      u.role === ROLES.SUPERVISOR &&
      String(u.school || "").trim() === managerSchool
    );
  });

  return (
    <div className="space-y-6 fade-in">
      <h1 className="text-2xl font-bold text-gray-900">مدیریت انسانی</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          label="مربیان ناظر"
          value={supervisors.length}
          icon="supervisor_account"
          color="blue"
        />
        <StatCard
          label="کلاس‌های فعال"
          value={scopedClasses.length}
          icon="groups"
          color="purple"
        />
        <StatCard
          label="کلاس بدون مربی"
          value={
            scopedClasses.filter(function (c) {
              return !c.supervisorId;
            }).length
          }
          icon="warning"
          color="amber"
        />
      </div>
      <Card title="مربیان ناظر" padding={false}>
        <Table
          columns={[
            { key: "name", label: "نام" },
            { key: "nationalId", label: "کد ملی" },
            { key: "school", label: "هنرستان" },
            { key: "major", label: "رشته" },
            {
              key: "id",
              label: "کلاس‌های تخصیص‌یافته",
              render: (id) => {
                const cnt = scopedClasses.filter(
                  (c) => c.supervisorId === id,
                ).length;
                return (
                  <Badge variant={cnt > 0 ? "success" : "default"}>
                    {`${cnt} کلاس`}
                  </Badge>
                );
              },
            },
          ]}
          data={supervisors}
          emptyMessage="مربی ناظری یافت نشد"
        />
      </Card>
    </div>
  );
}
