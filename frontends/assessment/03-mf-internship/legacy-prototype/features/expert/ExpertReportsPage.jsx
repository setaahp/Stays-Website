// ===================== EXPERT REPORTS PAGE =====================

function ExpertReportsPage() {
  const currentUser = useStore(function (s) {
    return s.currentUser;
  });
  const data = useStore(function (s) {
    return {
      locations: s.locations || [],
      reports: s.reports || [],
      users: s.users || [],
    };
  });
  const locations = data.locations;
  const reports = data.reports;
  const users = data.users;

  const scopedStudentIds = React.useMemo(
    function () {
      if (!currentUser) return new Set();
      if (currentUser.role === ROLES.HQ) {
        return new Set(
          users
            .filter(function (u) {
              return u.role === ROLES.STUDENT;
            })
            .map(function (u) {
              return String(u.id);
            }),
        );
      }
      if (currentUser.role === ROLES.PROVINCE_EXPERT) {
        return new Set(
          users
            .filter(function (u) {
              return (
                u.role === ROLES.STUDENT &&
                String(u.province || "").trim() ===
                  String(currentUser.province || "").trim()
              );
            })
            .map(function (u) {
              return String(u.id);
            }),
        );
      }
      return new Set(
        users
          .filter(function (u) {
            return (
              u.role === ROLES.STUDENT &&
              String(u.province || "").trim() ===
                String(currentUser.province || "").trim() &&
              String(u.region || "").trim() ===
                String(currentUser.region || "").trim()
            );
          })
          .map(function (u) {
            return String(u.id);
          }),
      );
    },
    [users, currentUser],
  );

  const students = users.filter(function (u) {
    return u.role === ROLES.STUDENT && scopedStudentIds.has(String(u.id));
  });
  const scopedLocations = locations.filter(function (l) {
    return scopedStudentIds.has(String(l.studentId));
  });
  const scopedReports = reports.filter(function (r) {
    return scopedStudentIds.has(String(r.studentId));
  });

  return (
    <div className="space-y-6 fade-in">
      <h1 className="text-2xl font-bold text-gray-900">گزارشات</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="هنرجویان ثبت‌نام‌شده"
          value={students.length}
          icon="school"
          color="blue"
        />
        <StatCard
          label="محل کارآموزی"
          value={scopedLocations.length}
          icon="location_on"
          color="green"
        />
        <StatCard
          label="محل تایید شده"
          value={
            scopedLocations.filter(function (l) {
              return l.status === "approved";
            }).length
          }
          icon="check_circle"
          color="teal"
        />
        <StatCard
          label="کل گزارشات"
          value={scopedReports.length}
          icon="book"
          color="purple"
        />
      </div>
      <Card title="وضعیت هنرجویان" padding={false}>
        <Table
          columns={[
            { key: "name", label: "نام هنرجو" },
            { key: "school", label: "هنرستان" },
            { key: "major", label: "رشته" },
            {
              key: "grade",
              label: "پایه",
              render: function (v) {
                return "پایه " + v;
              },
            },
            {
              key: "id",
              label: "محل کارآموزی",
              render: function (id) {
                var loc = scopedLocations.find(function (l) {
                  return String(l.studentId) === String(id);
                });
                return loc ? (
                  <Badge
                    variant={loc.status === "approved" ? "success" : "warning"}
                  >
                    {loc.orgName}
                  </Badge>
                ) : (
                  <Badge>ثبت نشده</Badge>
                );
              },
            },
            {
              key: "id",
              label: "تعداد گزارش",
              render: function (id) {
                var cnt = scopedReports.filter(function (r) {
                  return String(r.studentId) === String(id);
                }).length;
                return (
                  <Badge variant={cnt > 0 ? "primary" : "default"}>
                    {cnt + " گزارش"}
                  </Badge>
                );
              },
            },
          ]}
          data={students}
        />
      </Card>
    </div>
  );
}
