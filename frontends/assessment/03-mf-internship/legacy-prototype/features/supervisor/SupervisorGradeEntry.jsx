// ===================== SUPERVISOR GRADE ENTRY =====================

function SupervisorGradeEntry() {
  const { classes, users, scores } = useStore((s) => ({
    classes: s.classes || [],
    users: s.users || [],
    scores: s.scores || [],
  }));
  const currentUser = useStore((s) => s.currentUser);
  const myClasses = classes.filter((c) => c.supervisorId === currentUser.id);
  const myStudentIds = myClasses.flatMap((c) => c.studentIds);
  const myStudents = users.filter((u) => myStudentIds.includes(u.id));

  const [scores2, setScores2] = React.useState({});

  const initScore = (sid) => {
    const existing = scores.find((s) => s.studentId === sid);
    if (existing)
      return {
        tech: existing.supervisorScore?.technicalActivities || 2,
        report: existing.supervisorScore?.reportQuality || 2,
        att: existing.supervisorScore?.attendance || 2,
      };
    return { tech: 2, report: 2, att: 2 };
  };

  const canWriteGrades = legacyCanRenderWriteActions("grade-entry", currentUser);

  return (
    <div className="space-y-6 fade-in">
      <LegacyModuleReadOnlyBanner route="grade-entry" user={currentUser} />
      <h1 className="text-2xl font-bold text-gray-900">ثبت نمرات</h1>
      {myStudents.length === 0 ? (
        <EmptyState icon="grade" title="هنرجویی برای ثبت نمره وجود ندارد" />
      ) : (
        <Card>
          <div className="space-y-6">
            {myStudents.map((student) => {
              const sc = scores2[student.id] || initScore(student.id);
              const calculated = Utils.calcSupervisorScore(
                sc.tech,
                sc.report,
                sc.att,
              );
              const existingScore = scores.find(
                (s) => s.studentId === student.id,
              );
              const isFinalized = existingScore?.isFinalized;
              const courseId = existingScore?.courseId || "crs1";
              return (
                <div
                  key={student.id}
                  className={`p-4 rounded-xl ${isFinalized ? "bg-green-50 border border-green-200" : "bg-gray-50"}`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="font-semibold text-gray-900">
                        {student.name}
                      </h4>
                      <p className="text-xs text-gray-500">{student.major}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div
                        className={`text-xl font-bold ${Utils.scoreColor(calculated)}`}
                      >
                        {`${calculated.toFixed(1)}/15`}
                      </div>
                      {isFinalized && (
                        <Badge variant="success">نهایی شده</Badge>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { key: "tech", label: "فعالیت تخصصی" },
                      { key: "report", label: "گزارش کار" },
                      { key: "att", label: "حضور" },
                    ].map((item) => (
                      <div key={item.key} className="text-center">
                        <div className="text-xs text-gray-600 mb-2">
                          {item.label}
                        </div>
                        <div className="flex gap-1 justify-center">
                          {[1, 2, 3].map((v) => (
                            <button
                              key={v}
                              disabled={isFinalized || !canWriteGrades}
                              onClick={() =>
                                canWriteGrades &&
                                !isFinalized &&
                                setScores2((prev) => ({
                                  ...prev,
                                  [student.id]: {
                                    ...(prev[student.id] ||
                                      initScore(student.id)),
                                    [item.key]: v,
                                  },
                                }))
                              }
                              className={`w-9 h-9 rounded-lg text-sm font-bold border transition-all ${sc[item.key] === v ? "bg-teal-600 text-white border-teal-600" : "border-gray-300 text-gray-600 hover:border-teal-300"} ${isFinalized ? "opacity-50 cursor-not-allowed" : ""}`}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {!isFinalized && canWriteGrades && (
                    <div className="flex justify-end gap-2 mt-3">
                      <Btn
                        size="sm"
                        icon="save"
                        onClick={() => {
                          Actions.updateScore(student.id, courseId, {
                            studentName: student.name,
                            supervisorScore: {
                              technicalActivities: sc.tech,
                              reportQuality: sc.report,
                              attendance: sc.att,
                              calculated,
                            },
                          });
                        }}
                      >
                        ذخیره
                      </Btn>
                      {existingScore && (
                        <Btn
                          size="sm"
                          variant="secondary"
                          icon="lock"
                          onClick={() =>
                            Actions.finalizeScore(student.id, courseId)
                          }
                        >
                          نهایی کردن
                        </Btn>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
