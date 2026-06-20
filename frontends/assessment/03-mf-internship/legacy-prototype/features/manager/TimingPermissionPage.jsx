// ===================== TIMING PERMISSION PAGE (MANAGER) =====================
// Manager submits and tracks timing/scheduling permission requests

function TimingPermissionPage() {
  var currentUser = useStore(function (s) {
    return s.currentUser;
  });
  var users =
    useStore(function (s) {
      return s.users;
    }) || [];
  var timingPermissions =
    useStore(function (s) {
      return s.timingPermissions;
    }) || [];
  var approvalRequests =
    useStore(function (s) {
      return s.approvalRequests;
    }) || [];
  var approvalHistory =
    useStore(function (s) {
      return s.approvalHistory;
    }) || [];
  var uiState =
    useStore(function (s) {
      return s.uiState;
    }) || {};

  var DESCRIPTION_LIMITS = { min: 30, max: 500 };
  var currentJalaliYear = React.useMemo(function () {
    var today = DateUtils.today();
    var match = String(today || "").match(/^(\d{4})\/\d{2}\/\d{2}$/);
    return match ? Number(match[1]) : 1404;
  }, []);
  var currentAcademicYearLabel =
    String(currentJalaliYear) + "-" + String(currentJalaliYear + 1);
  function inferBranchByMajor(major) {
    return MAJOR_TO_BRANCH[String(major || "").trim()] || "";
  }
  function fa(value) {
    return Formatters.toPersianDigits(value);
  }
  function displayMajorLabel(major) {
    var m = String(major || "").trim();
    if (!m || m === "-") return "";
    if (/^\d+$/.test(m)) return getSidaMajorLabel(m);
    return fa(m);
  }
  function resolveBranchLabel(tp) {
    var raw = String((tp && tp.majorBranch) || "").trim();
    if (raw && raw !== "-") {
      if (MAJOR_BRANCH_LABEL_BY_VALUE[raw]) return MAJOR_BRANCH_LABEL_BY_VALUE[raw];
      return raw;
    }
    var inferredKey = inferBranchByMajor(tp && tp.major);
    if (inferredKey && MAJOR_BRANCH_LABEL_BY_VALUE[inferredKey]) {
      return MAJOR_BRANCH_LABEL_BY_VALUE[inferredKey];
    }
    var sidaBranch = getSidaMajorBranch(tp && tp.major);
    if (sidaBranch) return sidaBranch;
    return "—";
  }
  function formatLicenseCodeDisplay(tp, item) {
    if (item) {
      var itemCode = String(item.permitNumber || item.authCode || "").trim();
      if (itemCode) return fa(itemCode);
    }
    if (!tp) return "—";
    var code = String(tp.authCode || tp.permitNumber || "").trim();
    if (code) return fa(code);
    var issued = getIssuedPermitItems(tp);
    if (issued.length) {
      var firstCode = String(issued[0].permitNumber || issued[0].authCode || "").trim();
      if (firstCode) return fa(firstCode);
    }
    if (String(tp.status || "") === "draft") return "—";
    return "در حال صدور";
  }
  function getPeriodLabel(value) {
    var found = PERIOD_TYPES.find(function (item) { return item.value === value; });
    return (found && found.label) || value || "—";
  }
  function getLocationLabel(value) {
    var found = LOCATION_SCOPES.find(function (item) { return item.value === value; });
    return (found && found.label) || value || "—";
  }
  function mergeItemWithCase(base, item) {
    return {
      periodType: item.periodType || base.periodType,
      locationScope: item.locationScope || base.locationScope,
      academicYear: item.academicYear || base.academicYear,
      majorBranch: item.majorBranch || base.majorBranch,
      grade: item.grade || base.grade,
      major: item.major || base.major,
      courseHours: item.courseHours || base.courseHours,
      operationalPlan: Object.assign({}, base.operationalPlan || {}, item.operationalPlan || {}),
    };
  }
  function getIssuedPermitItems(tp) {
    return getTimingItems(tp).filter(function (item) {
      var state = getTimingItemState(item);
      return state === "approved_final" || state === "registered";
    });
  }
  function resolveItemPermitCode(item, tp) {
    return String(item.permitNumber || item.authCode || tp.authCode || "").trim();
  }
  function resolveItemIssuedAt(item, tp) {
    return String(item.issuedAt || tp.authIssuedAt || tp.updatedAt || "").trim();
  }
  function openPermitPrint(caseId, itemId) {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("internship:open-permit-print", {
      detail: { caseId: String(caseId || ""), itemId: String(itemId || "") },
    }));
  }
  function renderIssuedPermitActions(tp, targetItemId) {
    var items = getIssuedPermitItems(tp).filter(function (item) {
      if (!targetItemId) return true;
      return String(item.id) === String(targetItemId);
    });
    if (!items.length) return null;
    return (
      <div className="space-y-3">
        {items.map(function (item) {
          var merged = mergeItemWithCase(tp, item);
          var plan = merged.operationalPlan || {};
          var titleLine = plan.title || tp.caseTitle || displayMajorLabel(merged.major) || "مجوز صادرشده";
          return (
            <div key={item.id} className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-black text-emerald-900">{titleLine}</p>
                <p className="text-xs text-emerald-800 mt-1">{"کد مجوز: " + formatLicenseCodeDisplay(tp, item)}</p>
              </div>
              <button
                type="button"
                onClick={function () { openPermitPrint(tp.id, item.id); }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm"
              >
                <span className="material-symbols-outlined text-base leading-none">print</span>
                مشاهده و چاپ مجوز
              </button>
            </div>
          );
        })}
      </div>
    );
  }
  var GRADE_OPTIONS = [
    { value: "11", label: "پایه یازدهم" },
    { value: "12", label: "پایه دوازدهم" },
  ];

  var initialForm = {
    id: "",
    periodType: "",
    locationScope: "",
    academicYear: currentAcademicYearLabel,
    majorBranch: "",
    grade: "",
    major: "",
    description: "",
    startDate: "",
    endDate: "",
    courseHours: "",
  };

  var currentUserId = currentUser && currentUser.id ? currentUser.id : "";

  var myRequests = currentUserId
    ? timingPermissions.filter(function (tp) {
        return tp.managerId === currentUserId;
      })
    : [];

  var schoolStudents = React.useMemo(
    function () {
      if (!currentUser || !currentUser.school) return [];
      return users.filter(function (user) {
        return (
          user.role === ROLES.STUDENT && user.school === currentUser.school
        );
      });
    },
    [users, currentUser],
  );

  var standardHoursByMajor = React.useMemo(
    function () {
      var map = {};
      var hoursFrequency = {};

      users.forEach(function (user) {
        if (user.role !== ROLES.STUDENT || !user.major || !user.courseHours)
          return;
        if (!map[user.major]) map[user.major] = Number(user.courseHours);
        var key = String(user.courseHours);
        hoursFrequency[key] = (hoursFrequency[key] || 0) + 1;
      });

      var fallbackHours = 280;
      Object.keys(hoursFrequency).forEach(function (hoursKey) {
        if (
          hoursFrequency[hoursKey] >
          (hoursFrequency[String(fallbackHours)] || 0)
        ) {
          fallbackHours = Number(hoursKey);
        }
      });

      MAJORS.forEach(function (major) {
        if (!map[major]) map[major] = fallbackHours;
      });

      return map;
    },
    [users],
  );

  var branchOptions = React.useMemo(
    function () {
      return MAJOR_BRANCHES.map(function (branch) {
        return { value: branch.value, label: branch.label };
      });
    },
    [],
  );

  var majorOptions = [];

  var _useState = React.useState(false);
  var showForm = _useState[0];
  var setShowForm = _useState[1];
  var _useTabState = React.useState("inbox");
  var activeTab = _useTabState[0];
  var setActiveTab = _useTabState[1];
  var _useDisplayMode = React.useState("default");
  var displayMode = _useDisplayMode[0];
  var setDisplayMode = _useDisplayMode[1];
  var _useAdvancedSearch = React.useState("");
  var advancedSearch = _useAdvancedSearch[0];
  var setAdvancedSearch = _useAdvancedSearch[1];
  var _useAdvancedFilters = React.useState({
    status: "all",
    periodType: "all",
    locationScope: "all",
    majorBranch: "all",
    from: "",
    to: "",
  });
  var advancedFilters = _useAdvancedFilters[0];
  var setAdvancedFilters = _useAdvancedFilters[1];

  var _useState2 = React.useState(null);
  var selectedId = _useState2[0];
  var setSelectedId = _useState2[1];
  var _useSelectedItemId = React.useState(null);
  var selectedItemId = _useSelectedItemId[0];
  var setSelectedItemId = _useSelectedItemId[1];
  var _useDetailViewMode = React.useState("summary");
  var detailViewMode = _useDetailViewMode[0];
  var setDetailViewMode = _useDetailViewMode[1];

  var _useForm = React.useState(initialForm);
  var form = _useForm[0];
  var setForm = _useForm[1];

  var _useErrors = React.useState({});
  var errors = _useErrors[0];
  var setErrors = _useErrors[1];

  React.useEffect(
    function () {
      var forcedTab = uiState && uiState.timingPermissionActiveTab ? String(uiState.timingPermissionActiveTab) : "";
      if (!forcedTab) return;
      if (["inbox", "outbox", "draft"].indexOf(forcedTab) < 0) return;
      setActiveTab(forcedTab);
      var nextUiState = Object.assign({}, Store.get().uiState || {});
      delete nextUiState.timingPermissionActiveTab;
      Store.update(function () {
        return { uiState: nextUiState };
      });
      Store.persist("uiState", "update", nextUiState);
    },
    [uiState],
  );

  majorOptions = React.useMemo(
    function () {
      var selectedBranch = String(form.majorBranch || "").trim();
      if (!selectedBranch) return [];

      var branchMajors = MAJORS_BY_BRANCH[selectedBranch] || [];
      var majorsFromSchool = schoolStudents
        .map(function (student) {
          return student.major;
        })
        .filter(function (major) {
          return (
            !!major &&
            inferBranchByMajor(major) === selectedBranch &&
            branchMajors.indexOf(major) >= 0
          );
        });
      var uniqueMajors = Array.from(new Set(majorsFromSchool));
      var source = uniqueMajors.length ? uniqueMajors : branchMajors;
      return source.map(function (major) {
        var majorLabel = /^\d+$/.test(String(major || "").trim()) ? displayMajorLabel(major) : String(major || "");
        var hours = standardHoursByMajor[major] || 280;
        return {
          value: major,
          label: fa(majorLabel + " - " + hours + " ساعت"),
        };
      });
    },
    [form.majorBranch, schoolStudents, standardHoursByMajor],
  );
  React.useEffect(
    function () {
      setDetailViewMode("summary");
    },
    [selectedId],
  );

  function resetForm() {
    setForm(initialForm);
    setErrors({});
  }

  function fillFormFromPermission(tp) {
    var resolvedBranch = MAJORS_BY_BRANCH[tp.majorBranch]
      ? tp.majorBranch
      : inferBranchByMajor(tp.major);
    setForm({
      id: tp.id || "",
      periodType: tp.periodType || "",
      locationScope: tp.locationScope || "",
      academicYear: currentAcademicYearLabel,
      majorBranch: resolvedBranch,
      grade: tp.grade ? String(tp.grade) : "",
      major: tp.major || "",
      description:
        tp.operationalPlan && tp.operationalPlan.description
          ? tp.operationalPlan.description
          : "",
      startDate:
        tp.operationalPlan && tp.operationalPlan.startDate
          ? tp.operationalPlan.startDate
          : "",
      endDate:
        tp.operationalPlan && tp.operationalPlan.endDate
          ? tp.operationalPlan.endDate
          : "",
      courseHours: tp.courseHours ? String(tp.courseHours) : "",
    });
    setErrors({});
    setSelectedId(null);
    setDetailViewMode("summary");
    setShowForm(true);
  }

  function handleCloseForm() {
    setShowForm(false);
    resetForm();
  }

  function handleFieldChange(field, value) {
    var updated = Object.assign({}, form);

    updated[field] = value;

    if (
      field === "startDate" &&
      /^\d{4}\/\d{2}\/\d{2}$/.test(String(value || "").trim()) &&
      /^\d{4}\/\d{2}\/\d{2}$/.test(String(updated.endDate || "").trim()) &&
      String(updated.endDate).trim() < String(value).trim()
    ) {
      updated.endDate = "";
    }

    if (field === "major") {
      updated.courseHours = standardHoursByMajor[value]
        ? String(standardHoursByMajor[value])
        : "";
      updated.majorBranch = inferBranchByMajor(value) || updated.majorBranch;
    }

    if (field === "majorBranch") {
      updated.major = "";
      updated.courseHours = "";
    }

    setForm(updated);

    if (
      errors[field] ||
      (field === "major" && errors.courseHours) ||
      (field === "startDate" && errors.endDate) ||
      (field === "majorBranch" && (errors.major || errors.courseHours))
    ) {
      var nextErrors = Object.assign({}, errors);
      delete nextErrors[field];
      if (field === "major") delete nextErrors.courseHours;
      if (field === "startDate") delete nextErrors.endDate;
      if (field === "majorBranch") {
        delete nextErrors.major;
        delete nextErrors.courseHours;
      }
      setErrors(nextErrors);
    }
  }

  function getPermissionTimeLabel(data) {
    var startDate = data && data.startDate ? data.startDate : "";
    var endDate = data && data.endDate ? data.endDate : "";
    var dateLabel =
      startDate && endDate
        ? startDate + " تا " + endDate
        : startDate || endDate || "هنوز تعیین نشده";
    return { dateLabel: fa(dateLabel) };
  }

  function getFieldClass(field) {
    var hasError = !!errors[field];
    return (
      "w-full rounded-2xl border px-3 py-2.5 text-sm outline-none transition-all duration-200 " +
      (hasError
        ? "border-red-300 bg-red-50 text-red-900 shadow-[0_0_0_4px_rgba(239,68,68,0.08)] focus:border-red-400"
        : "border-slate-200 bg-white text-slate-800 shadow-sm focus:border-cyan-400 focus:shadow-[0_0_0_4px_rgba(34,211,238,0.12)]")
    );
  }

  function renderFieldHint(field, hint) {
    return (
      <p
        className={
          "mt-1.5 text-xs leading-5 " +
          (errors[field] ? "text-red-600" : "text-slate-500")
        }
      >
        {errors[field] || hint}
      </p>
    );
  }

  function renderChoiceCards(field, options, icon) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {options.map(function (option) {
          var checked = form[field] === option.value;
          return (
            <label
              key={option.value}
              className={
                "relative flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-all duration-200 " +
                (checked
                  ? "border-cyan-400 bg-cyan-50 shadow-[0_10px_30px_rgba(34,211,238,0.12)]"
                  : "border-slate-200 bg-white hover:border-cyan-200 hover:bg-slate-50")
              }
            >
              <input
                type="radio"
                name={field}
                value={option.value}
                checked={checked}
                onChange={function () {
                  handleFieldChange(field, option.value);
                }}
                className="mt-1 h-4 w-4 accent-cyan-600"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={
                      "inline-flex h-9 w-9 items-center justify-center rounded-xl " +
                      (checked
                        ? "bg-cyan-100 text-cyan-700"
                        : "bg-slate-100 text-slate-500")
                    }
                  >
                    <span className="material-symbols-outlined text-lg leading-none">
                      {icon || "radio_button_checked"}
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {option.label}
                  </span>
                </div>
                {option.hint && (
                  <p className="mt-2 pr-11 text-xs leading-5 text-slate-500">
                    {option.hint}
                  </p>
                )}
              </div>
            </label>
          );
        })}
      </div>
    );
  }

  function getApprovalMode(periodType, locationScope) {
    return periodType === "summer" && locationScope === "outside_school"
      ? "direct"
      : "approval";
  }
  function isDescriptionRequired(periodType, locationScope) {
    return getApprovalMode(periodType, locationScope) !== "direct";
  }

  function getGradeLabel(gradeValue) {
    if (!gradeValue) return "—";
    if (String(gradeValue) === "11") return "پایه یازدهم";
    if (String(gradeValue) === "12") return "پایه دوازدهم";
    return "پایه " + fa(gradeValue);
  }

  function validateForm() {
    var nextErrors = {};
    var trimmedDescription = String(form.description || "").trim();
    var totalHours = String(form.courseHours || "").trim();
    var descriptionRequired = isDescriptionRequired(
      form.periodType,
      form.locationScope,
    );

    if (!form.periodType) nextErrors.periodType = "نوع دوره را انتخاب کنید.";
    if (!form.locationScope)
      nextErrors.locationScope = "محل اجرا را انتخاب کنید.";
    if (!form.academicYear) nextErrors.academicYear = "سال تحصیلی الزامی است.";
    if (!form.majorBranch) nextErrors.majorBranch = "شاخه را انتخاب کنید.";
    if (!form.grade) nextErrors.grade = "پایه را انتخاب کنید.";
    if (!form.major) nextErrors.major = "رشته را انتخاب کنید.";

    if (!totalHours) {
      nextErrors.courseHours =
        "مقدار ساعت دوره از فرم استاندارد رشته باید نمایش داده شود.";
    } else if (!/^\d+$/.test(totalHours) || Number(totalHours) <= 0) {
      nextErrors.courseHours = "مقدار ساعت دوره باید یک عدد مثبت باشد.";
    }

    if (!form.startDate || !String(form.startDate).trim()) {
      nextErrors.startDate = "تاریخ شروع الزامی است.";
    } else if (!/^\d{4}\/\d{2}\/\d{2}$/.test(String(form.startDate).trim())) {
      nextErrors.startDate = "فرمت تاریخ شروع باید مانند 1404/01/01 باشد.";
    }

    if (!form.endDate || !String(form.endDate).trim()) {
      nextErrors.endDate = "تاریخ پایان الزامی است.";
    } else if (!/^\d{4}\/\d{2}\/\d{2}$/.test(String(form.endDate).trim())) {
      nextErrors.endDate = "فرمت تاریخ پایان باید مانند 1404/06/31 باشد.";
    }

    if (
      form.startDate &&
      form.endDate &&
      /^\d{4}\/\d{2}\/\d{2}$/.test(String(form.startDate).trim()) &&
      /^\d{4}\/\d{2}\/\d{2}$/.test(String(form.endDate).trim()) &&
      String(form.endDate).trim() < String(form.startDate).trim()
    ) {
      nextErrors.endDate = "تاریخ پایان باید بعد از تاریخ شروع باشد.";
    }

    if (descriptionRequired && !trimmedDescription) {
      nextErrors.description = "توضیحات برنامه عملیاتی الزامی است.";
    } else if (
      descriptionRequired &&
      trimmedDescription.length < DESCRIPTION_LIMITS.min
    ) {
      nextErrors.description =
        "توضیحات برنامه عملیاتی باید حداقل " +
        DESCRIPTION_LIMITS.min +
        " کاراکتر باشد.";
    } else if (trimmedDescription.length > DESCRIPTION_LIMITS.max) {
      nextErrors.description =
        "توضیحات برنامه عملیاتی نباید بیشتر از " +
        DESCRIPTION_LIMITS.max +
        " کاراکتر باشد.";
    }

    return nextErrors;
  }

  function handleSubmit(submitMode) {
    if (!currentUserId) {
      Actions.showToast(
        "اطلاعات کاربر بارگذاری نشده است. لطفا دوباره تلاش کنید",
        "error",
      );
      return;
    }

    if (submitMode !== "draft") {
      var nextErrors = validateForm();
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        Actions.showToast("لطفا خطاهای فرم را برطرف کنید", "error");
        return;
      }
    }

    Actions.submitTimingPermission(
      {
        id: form.id || undefined,
        submitMode: submitMode || "submit",
        managerId: currentUserId,
        managerName: currentUser.name,
        school: currentUser.school,
        region: currentUser.region,
        province: currentUser.province,
        periodType: form.periodType,
        locationScope: form.locationScope,
        academicYear: currentAcademicYearLabel,
        majorBranch: form.majorBranch,
        grade: form.grade,
        major: form.major,
        courseHours: Number(form.courseHours),
        operationalPlan: {
          description: String(form.description || "").trim(),
          startDate: form.startDate,
          endDate: form.endDate,
          totalHours: Number(form.courseHours),
        },
      },
      currentUserId,
    );

    handleCloseForm();
  }

  function handleRecall(arId) {
    if (!currentUserId) return;
    Actions.recallFromLevel(arId, currentUserId);
  }

  function handleDeleteDraft(tpId) {
    if (!currentUserId) return;
    var deleted = Actions.deleteTimingPermissionDraft(tpId, currentUserId);
    if (deleted && String(selectedId || "") === String(tpId)) {
      setSelectedId(null);
    }
  }

  function getDecisionTimestamp(tp) {
    if (!tp) return "";
    if (tp.rejectionNote) return tp.rejectionNoteAt || "";
    if (tp.returnedNote) return tp.returnedNoteAt || "";
    return "";
  }

  function getApprovalHint() {
    var mode = getApprovalMode(form.periodType, form.locationScope);
    if (mode === "direct") {
      return {
        tone: "emerald",
        icon: "done_all",
        title: "ثبت مستقیم بدون تایید بالادستی",
        text: "مجوزهای تابستانی خارج از هنرستان مستقیما ثبت می‌شوند و به کارتابل منطقه، استان یا ستاد ارسال نخواهند شد.",
      };
    }
    return {
      tone: "amber",
      icon: "info",
      title: "نیازمند تایید سطوح بالاتر",
      text: "این درخواست پس از ثبت برای بررسی کارشناس منطقه، استان و سپس ستاد ارسال می‌شود.",
    };
  }

  function renderInfoBlock(item) {
    return (
      <div
        key={item.label}
        className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
      >
        <p className="text-xs text-slate-500 mb-1">{item.label}</p>
        <p className="text-sm font-semibold text-slate-800">
          {item.value || "-"}
        </p>
      </div>
    );
  }

  function isPermissionExpired(tp) {
    var endDate = tp && tp.operationalPlan && tp.operationalPlan.endDate;
    if (!endDate) return false;
    var today = DateUtils.today();
    return today > endDate;
  }

  function isReturnedToManager(ar) {
    return !!ar && ar.status === "returned" && ar.returnTarget === "creator";
  }

  function getTimingItemState(item) {
    if (!item) return "";
    if (item.workflow && item.workflow.state) return String(item.workflow.state);
    return String(item.state || "");
  }

  function isTimingItemEditableForManager(item) {
    if (!item) return false;
    var state = getTimingItemState(item);
    var locked = !!((item.workflow && item.workflow.locked) || item.isLocked);
    return !locked && (state.indexOf("needs_correction_stage_") === 0 || state === "draft_stage_1" || state === "needs_manager_correction");
  }

  function getTimingItems(tp) {
    return Array.isArray(tp && tp.items) ? tp.items.filter(Boolean) : [];
  }

  function getTimingItemSummary(tp) {
    var items = getTimingItems(tp);
    if (!items.length) {
      return {
        text: "۱ آیتم",
        total: 1,
        pending: 0,
        correction: 0,
        approved: 0,
        rejected: 0,
        toneClass: "border-slate-200 bg-slate-50 text-slate-600",
      };
    }
    var approved = 0;
    var rejected = 0;
    var correction = 0;
    var pending = 0;
    items.forEach(function (item) {
      var state = getTimingItemState(item);
      if (state === "approved_final" || state.indexOf("approved_stage_") === 0) approved += 1;
      else if (state === "rejected_at_any_stage") rejected += 1;
      else if (state.indexOf("needs_correction_stage_") === 0 || state === "needs_manager_correction") correction += 1;
      else pending += 1;
    });
    var text = [
      String(items.length) + " آیتم",
      "در انتظار: " + String(pending),
      "اصلاح: " + String(correction),
      "تایید: " + String(approved),
      "رد: " + String(rejected),
    ].join(" | ");
    var toneClass =
      correction > 0
        ? "border-amber-200 bg-amber-50 text-amber-700"
        : pending > 0
          ? "border-blue-200 bg-blue-50 text-blue-700"
          : rejected > 0
            ? "border-rose-200 bg-rose-50 text-rose-700"
            : "border-emerald-200 bg-emerald-50 text-emerald-700";
    return {
      text: text,
      total: items.length,
      pending: pending,
      correction: correction,
      approved: approved,
      rejected: rejected,
      toneClass: toneClass,
    };
  }

  function renderTimingItemSummary(summary) {
    if (!summary) return "—";
    return (
      <div className={"table-item-summary " + (summary.toneClass || "")}>
        <span className="table-item-summary__total">{fa(summary.total) + " آیتم"}</span>
        <span className="table-item-summary__stat">انتظار <b>{fa(summary.pending)}</b></span>
        <span className="table-item-summary__stat">اصلاح <b>{fa(summary.correction)}</b></span>
        <span className="table-item-summary__stat">تایید <b>{fa(summary.approved)}</b></span>
        <span className="table-item-summary__stat">رد <b>{fa(summary.rejected)}</b></span>
      </div>
    );
  }

  function fmtDateTime(v) {
    return fa(DateUtils.formatDisplayDateTime(v));
  }
  function fmtDate(v) {
    return fa(DateUtils.formatDisplayDate(v));
  }
  function fmtDisplayText(value) {
    if (value == null || value === "") return "—";
    return fa(String(value));
  }
  function getItemWorkflow(it) {
    if (it && it.workflow && typeof it.workflow === "object") return it.workflow;
    var stage = Number((it && it.currentStage) || 1);
    return {
      currentStage: stage,
      state: (it && it.state) || ("pending_stage_" + String(stage)),
      finalDecision: null,
      stageDecisions: { "1": { status: "waiting" }, "2": { status: "waiting" }, "3": { status: "waiting" } },
    };
  }
  function renderPermitFlowTimeline(flowInstanceId, fallbackRequest, fallbackEntries) {
    var instanceId = String(flowInstanceId || "").trim();
    if (instanceId) {
      return (
        <div
          className="internship-permit-flow-timeline-embed w-full min-h-[120px]"
          data-flow-instance-id={instanceId}
        />
      );
    }
    return <ApprovalTimeline request={fallbackRequest} entries={fallbackEntries || []} />;
  }
  function buildItemApprovalRequest(it, workflow) {
    var state = String(workflow.state || "");
    var currentStage = Number(workflow.currentStage || 1);
    var stageDecisions = workflow.stageDecisions || {};
    var reqStatus = "in_progress";
    if (state === "approved_final" || state === "registered") reqStatus = "approved";
    else if (state === "rejected_at_any_stage") reqStatus = "rejected";
    else if (state === "needs_manager_correction" || state.indexOf("needs_correction") === 0) reqStatus = "returned";
    var stageDefs = [
      { key: "1", role: "region_expert", label: "کارشناس منطقه" },
      { key: "2", role: "province_expert", label: "کارشناس استان" },
      { key: "3", role: "hq", label: "کارشناس ستاد" },
    ];
    var levels = stageDefs.map(function (def) {
      var stageNum = Number(def.key);
      var dec = stageDecisions[def.key] || { status: "waiting" };
      var levelStatus = "waiting";
      if (dec.status && dec.status !== "waiting") {
        levelStatus = dec.status;
      } else if (state === "approved_final" || state === "registered") {
        levelStatus = "approved";
      } else if (stageNum < currentStage) {
        levelStatus = "approved";
      } else if (stageNum === currentStage) {
        if (state === "rejected_at_any_stage") levelStatus = "rejected";
        else if (state === "needs_manager_correction" || state.indexOf("needs_correction") === 0) levelStatus = "returned";
        else levelStatus = "pending";
      }
      return {
        role: def.role,
        label: def.label,
        status: levelStatus,
        comment: dec.comment || "",
        decidedAt: dec.decidedAt || "",
        assignedAt: dec.assignedAt || "",
      };
    });
    return { levels: levels, currentLevel: currentStage - 1, status: reqStatus };
  }
  function buildCaseApprovalRequest(tp, ar) {
    if (ar && Array.isArray(ar.levels) && ar.levels.length > 0) return ar;
    var items = getTimingItems(tp);
    var primaryItem = items.find(function (it) {
      var st = getTimingItemState(it);
      return st && st !== "draft_stage_1" && st !== "registered";
    }) || items[0];
    if (primaryItem) {
      var built = buildItemApprovalRequest(primaryItem, getItemWorkflow(primaryItem));
      return Object.assign({}, ar || {}, {
        id: (ar && ar.id) || tp.approvalRequestId || ("ar_" + tp.id),
        levels: built.levels,
        currentLevel: built.currentLevel,
        status: built.status,
      });
    }
    if (getApprovalMode(tp.periodType, tp.locationScope) === "direct" || tp.status === "draft") {
      return ar || null;
    }
    var caseStatus =
      tp.status === "approved" ? "approved" : tp.status === "rejected" ? "rejected" : "in_progress";
    return {
      id: (ar && ar.id) || tp.approvalRequestId || ("ar_" + tp.id),
      levels: [
        { role: "region_expert", label: "کارشناس منطقه", status: caseStatus === "in_progress" ? "pending" : caseStatus === "approved" ? "approved" : "waiting" },
        { role: "province_expert", label: "کارشناس استان", status: "waiting" },
        { role: "hq", label: "کارشناس ستاد", status: "waiting" },
      ],
      currentLevel: 0,
      status: caseStatus,
    };
  }
  function shouldShowCaseApprovalSection(tp) {
    if (!tp || tp.status === "draft") return false;
    return getApprovalMode(tp.periodType, tp.locationScope) !== "direct";
  }

  function canRecallApprovalRequest(request) {
    if (
      !request ||
      !currentUserId ||
      request.status !== "in_progress" ||
      request.currentLevel <= 0 ||
      !Array.isArray(request.levels) ||
      request.levels.length === 0
    ) {
      return false;
    }
    var currentLevelData = request.levels[request.currentLevel];
    var previousLevelData = request.levels[request.currentLevel - 1];
    return !!(
      currentLevelData &&
      previousLevelData &&
      String(previousLevelData.userId) === String(currentUserId) &&
      previousLevelData.status === "approved" &&
      !currentLevelData.viewedAt
    );
  }

  function renderMaterialIcon(icon, className) {
    return (
      <span className={"material-symbols-outlined leading-none " + (className || "")}>
        {icon}
      </span>
    );
  }

  function getActorName(actorId, fallbackName) {
    var actor = users.find(function (user) {
      return String(user.id) === String(actorId);
    });
    return (actor && actor.name) || fallbackName || "-";
  }

  function getApprovalLevelLabel(request, levelIndex) {
    if (levelIndex === -1) return "مدیر";
    if (!request || !Array.isArray(request.levels)) return "-";
    var level = request.levels[levelIndex];
    return (level && level.label) || "مرحله نامشخص";
  }

  function getApprovalActionMeta(action) {
    var map = {
      created: {
        label: "ایجاد مجوز",
        icon: "note_add",
        badgeVariant: "primary",
        surfaceClass: "border-blue-200 bg-blue-50/70",
        iconClass: "border-blue-200 bg-blue-100 text-blue-700",
      },
      submit: {
        label: "ارسال برای بررسی",
        icon: "send",
        badgeVariant: "primary",
        surfaceClass: "border-blue-200 bg-blue-50/70",
        iconClass: "border-blue-200 bg-blue-100 text-blue-700",
      },
      resubmit: {
        label: "ارسال مجدد",
        icon: "forward",
        badgeVariant: "primary",
        surfaceClass: "border-sky-200 bg-sky-50/70",
        iconClass: "border-sky-200 bg-sky-100 text-sky-700",
      },
      approve: {
        label: "تایید مرحله",
        icon: "task_alt",
        badgeVariant: "success",
        surfaceClass: "border-emerald-200 bg-emerald-50/80",
        iconClass: "border-emerald-200 bg-emerald-100 text-emerald-700",
      },
      reject: {
        label: "رد درخواست",
        icon: "cancel",
        badgeVariant: "danger",
        surfaceClass: "border-red-200 bg-red-50/80",
        iconClass: "border-red-200 bg-red-100 text-red-700",
      },
      return: {
        label: "بازگشت برای اصلاح",
        icon: "assignment_return",
        badgeVariant: "warning",
        surfaceClass: "border-amber-200 bg-amber-50/80",
        iconClass: "border-amber-200 bg-amber-100 text-amber-700",
      },
      recall: {
        label: "بازگردانی از کارتابل",
        icon: "replay",
        badgeVariant: "purple",
        surfaceClass: "border-violet-200 bg-violet-50/80",
        iconClass: "border-violet-200 bg-violet-100 text-violet-700",
      },
      recall_failed: {
        label: "بازگردانی ناموفق",
        icon: "error",
        badgeVariant: "danger",
        surfaceClass: "border-rose-200 bg-rose-50/80",
        iconClass: "border-rose-200 bg-rose-100 text-rose-700",
      },
    };
    return (
      map[action] || {
        label: action || "رویداد",
        icon: "history",
        badgeVariant: "default",
        surfaceClass: "border-slate-200 bg-slate-50",
        iconClass: "border-slate-200 bg-slate-100 text-slate-600",
      }
    );
  }

  function getApprovalRouteLabel(entry, request) {
    if (!entry || entry.action === "created") return "ایجاد اولیه در مدرسه";
    if (entry.action === "reject") {
      return "خاتمه فرایند در " + getApprovalLevelLabel(request, entry.fromLevel);
    }
    var fromLabel = getApprovalLevelLabel(request, entry.fromLevel);
    var toLabel =
      entry.toLevel === -1
        ? "مدیر"
        : getApprovalLevelLabel(request, entry.toLevel);
    return fromLabel + " ← " + toLabel;
  }

  function getApprovalEntries(request, permission) {
    if (!request) return [];
    var entries = (approvalHistory || [])
      .filter(function (entry) {
        return (
          String(entry.requestId) === String(request.id) && entry.action !== "view"
        );
      })
      .map(function (entry) {
        return Object.assign({}, entry, {
          actorName: getActorName(entry.actorId),
        });
      });

    if (permission && permission.createdAt) {
      entries.push({
        id: request.id + "_created",
        requestId: request.id,
        action: "created",
        fromLevel: -1,
        toLevel: 0,
        actorId: permission.managerId,
        actorName: permission.managerName || getActorName(permission.managerId),
        comment: "",
        timestamp: permission.createdAt,
      });
    }

    return entries.sort(function (a, b) {
      return String(b.timestamp || "").localeCompare(String(a.timestamp || ""));
    });
  }

  function getApprovalCurrentSummary(request, permission, entries) {
    var latestEntry = entries[0] || null;
    var currentLevel =
      request && request.levels && request.levels[request.currentLevel]
        ? request.levels[request.currentLevel]
        : null;

    if (request.status === "approved") {
      return {
        title: "مجوز تایید نهایی شده است",
        subtitle: "همه مراحل بررسی با موفقیت طی شده‌اند.",
        note: "کد مجوز و تاییدیه نهایی در همین پرونده ثبت شده است.",
        icon: "verified",
        surfaceClass: "border-emerald-200 bg-emerald-50",
        iconClass: "bg-emerald-100 text-emerald-700",
      };
    }
    if (request.status === "rejected") {
      return {
        title: "درخواست در یکی از مراحل رد شده است",
        subtitle: "فرایند تایید در این مرحله متوقف شده است.",
        note:
          permission && permission.rejectionNote
            ? permission.rejectionNote
            : "برای مشاهده علت رد، تاریخچه مجوز را بررسی کنید.",
        icon: "cancel",
        surfaceClass: "border-red-200 bg-red-50",
        iconClass: "bg-red-100 text-red-700",
      };
    }
    if (request.status === "returned" && request.returnTarget === "creator") {
      return {
        title: "پرونده برای اصلاح به مدیر بازگشته است",
        subtitle: "اکنون فقط مدیر می‌تواند فرم را ویرایش و دوباره ارسال کند.",
        note:
          permission && permission.returnedNote
            ? permission.returnedNote
            : "توضیح بازگشت در همین پرونده ثبت شده است.",
        icon: "assignment_return",
        surfaceClass: "border-amber-200 bg-amber-50",
        iconClass: "bg-amber-100 text-amber-700",
      };
    }
    if (request.status === "returned") {
      return {
        title: "پرونده در گردش کارشناسی بازگشت خورده است",
        subtitle:
          "درخواست برای بررسی مجدد به " +
          getApprovalLevelLabel(request, request.currentLevel) +
          " ارجاع شده است.",
        note:
          latestEntry && latestEntry.comment
            ? latestEntry.comment
            : "مرحلۀ فعلی دوباره باید درباره پرونده تصمیم‌گیری کند.",
        icon: "sync_alt",
        surfaceClass: "border-sky-200 bg-sky-50",
        iconClass: "bg-sky-100 text-sky-700",
      };
    }
    return {
      title: "پرونده در حال بررسی است",
      subtitle:
        currentLevel
          ? "اکنون در کارتابل " + currentLevel.label + " قرار دارد."
          : "پرونده در جریان بررسی است.",
      note:
        latestEntry && latestEntry.actorName
          ? "آخرین اقدام توسط " + latestEntry.actorName + " ثبت شده است."
          : "به محض ثبت اقدام جدید، گردش مجوز به‌روزرسانی می‌شود.",
      icon: "fact_check",
      surfaceClass: "border-blue-200 bg-blue-50",
      iconClass: "bg-blue-100 text-blue-700",
    };
  }

  function renderApprovalFlowTab(request, permission) {
    var entries = getApprovalEntries(request, permission);
    var summary = getApprovalCurrentSummary(request, permission, entries);
    var visibleEntries = entries.filter(function (entry) {
      return entry.action !== "recall_failed";
    });
    var latestTimestamp =
      (visibleEntries[0] && visibleEntries[0].timestamp) ||
      (permission && permission.createdAt) ||
      "-";

    return (
      <div className="space-y-4">
        <div className={"rounded-3xl border px-4 py-4 " + summary.surfaceClass}>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">وضعیت فعلی مجوز</p>
              <h4 className="text-base font-bold text-slate-900">{summary.title}</h4>
              <p className="text-sm text-slate-600">{summary.subtitle}</p>
            </div>
            <div
              className={
                "flex h-11 w-11 items-center justify-center rounded-2xl " +
                summary.iconClass
              }
            >
              {renderMaterialIcon(summary.icon, "text-xl")}
            </div>
          </div>
          <div className="mt-3 rounded-2xl border border-white/70 bg-white/60 px-3 py-2 text-xs leading-6 text-slate-600">
            {summary.note}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              label: "مجموع رویدادها",
              value: fa(visibleEntries.length),
              icon: "list",
            },
            {
              label: "ایجاد",
              value: fmtDateTime(permission && permission.createdAt),
              icon: "calendar_month",
            },
            {
              label: "آخرین تغییر",
              value: fmtDateTime(latestTimestamp),
              icon: "calendar_today",
            },
          ].map(function (item) {
            return (
              <div
                key={item.label}
                className="rounded-[22px] border border-slate-200 bg-white px-5 py-4"
              >
                <div className="flex items-start justify-end gap-3 flex-row-reverse">
                  <div className="min-w-0 text-right">
                    <p className="text-[1.05rem] font-bold text-slate-700">
                      {item.label}
                    </p>
                    <p className="mt-2 text-[1.1rem] font-semibold text-slate-800">
                      {item.value}
                    </p>
                  </div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700">
                    {renderMaterialIcon(item.icon, "text-[1.4rem]")}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function renderApprovalHistoryTree(request, permission, options) {
    var opts = options || {};
    var entries = getApprovalEntries(request, permission);
    var visibleEntries = entries.filter(function (entry) {
      return opts.hideRecallFailed ? entry.action !== "recall_failed" : true;
    });

    return (
      <div className="space-y-4">
        {!opts.hideHeader && (
          <div className="flex items-center justify-between gap-3 flex-wrap rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              {renderMaterialIcon("history", "text-base text-slate-500")}
              {opts.title || "تاریخچه مجوز"}
            </div>
            <div className="flex gap-2 flex-wrap text-xs text-slate-500">
              <span className="rounded-full bg-white px-3 py-1">
                {"مجموع رویدادها: " + fa(visibleEntries.length)}
              </span>
              <span className="rounded-full bg-white px-3 py-1">
                {"ایجاد: " + fmtDateTime(permission && permission.createdAt)}
              </span>
              <span className="rounded-full bg-white px-3 py-1">
                {"آخرین تغییر: " + fmtDateTime(visibleEntries[0] && visibleEntries[0].timestamp)}
              </span>
            </div>
          </div>
        )}

        {visibleEntries.length > 0 ? (
          <div
            className={
              "relative pr-7 " +
              (opts.compact ? "space-y-2" : "space-y-2.5")
            }
          >
            <div className="absolute right-4 top-3 bottom-3 w-px bg-slate-200" />
            {visibleEntries.map(function (entry, index) {
              var meta = getApprovalActionMeta(entry.action);
              return (
                <div key={entry.id || index} className="relative">
                  <div
                    className={
                      "absolute right-0 top-4 flex h-8 w-8 items-center justify-center rounded-2xl border shadow-sm " +
                      meta.iconClass
                    }
                  >
                    {renderMaterialIcon(meta.icon, "text-base")}
                  </div>
                  <div
                    className={
                      "mr-11 rounded-2xl border border-slate-200 bg-white " +
                      (opts.compact ? "px-3 py-2" : "px-3 py-2.5")
                    }
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-bold text-slate-900">
                            {meta.label}
                          </p>
                          <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          {"توسط " + (entry.actorName || "-")}
                        </p>
                      </div>
                      <p className="text-xs text-slate-500">{fmtDateTime(entry.timestamp)}</p>
                    </div>
                    <div
                      className={
                        "rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 " +
                        (opts.compact ? "mt-1.5" : "mt-2")
                      }
                    >
                      {getApprovalRouteLabel(entry, request)}
                    </div>
                    <div
                      className={
                        "rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 " +
                        (opts.compact ? "mt-1" : "mt-1.5")
                      }
                    >
                      {entry.comment || "برای این مرحله توضیحی ثبت نشده است."}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            هنوز رویدادی برای این بخش ثبت نشده است.
          </div>
        )}
      </div>
    );
  }
  var draftRequests = myRequests.filter(function (tp) {
    return tp.status === "draft";
  });
  var approvalRequestsMap = {};
  approvalRequests.forEach(function (ar) {
    if (ar && ar.id) approvalRequestsMap[String(ar.id)] = ar;
  });
  var inboxRequests = myRequests.filter(function (tp) {
    var hasManagerCorrectionItem = getTimingItems(tp).some(function (item) {
      return getTimingItemState(item) === "needs_manager_correction";
    });
    if (hasManagerCorrectionItem) return true;
    if (!tp.approvalRequestId) return false;
    var ar = approvalRequestsMap[String(tp.approvalRequestId)];
    return !!ar && (
      ar.status === "rejected" ||
      isReturnedToManager(ar) ||
      ar.status === "approved"
    );
  });
  var inboxIdSet = new Set();
  inboxRequests.forEach(function (item) {
    if (item && item.id) inboxIdSet.add(String(item.id));
  });
  var outboxRequests = myRequests.filter(function (tp) {
    if (tp.status === "draft") return false;
    return !inboxIdSet.has(String(tp.id));
  });
  var visibleRequests =
    activeTab === "inbox"
      ? inboxRequests
      : activeTab === "draft"
        ? draftRequests
        : outboxRequests;
  var requestsSectionTitle =
    activeTab === "inbox"
      ? "درخواست‌های نیازمند اقدام"
      : activeTab === "draft"
        ? "پیش‌نویس‌های ذخیره‌شده"
        : "درخواست‌های اقدام‌شده";
  var TAB_CONFIGS = [
    {
      key: "inbox",
      label: "صندوق ورودی",
      count: inboxRequests.length,
      icon: "inbox",
      description: "درخواست‌های برگشت‌خورده یا نیازمند اقدام مدیر",
    },
    {
      key: "outbox",
      label: "صندوق خروجی",
      count: outboxRequests.length,
      icon: "send",
      description: "درخواست‌های ثبت‌شده و در حال پیگیری",
    },
    {
      key: "draft",
      label: "پیش‌نویس",
      count: draftRequests.length,
      icon: "draft",
      description: "فرم‌های ذخیره‌شده و آماده تکمیل نهایی",
    },
  ];
  var activeTabMeta =
    TAB_CONFIGS.find(function (item) {
      return item.key === activeTab;
    }) || TAB_CONFIGS[0];
  var timingPermissionInboxReadMapByUser =
    (uiState && uiState.timingPermissionInboxRead) || {};
  var currentUserInboxReadMap =
    timingPermissionInboxReadMapByUser[String(currentUserId || "")] || {};
  var inboxUnreadCount = inboxRequests.filter(function (tp) {
    return !currentUserInboxReadMap[String(tp.id)];
  }).length;

  var DISPLAY_MODES = [
    { key: "default", label: "نمای فهرست", icon: "view_agenda" },
    { key: "table", label: "نمای جدولی", icon: "table_view" },
    { key: "box", label: "نمای کارتی", icon: "grid_view" },
  ];

  function getRequestPresentation(tp) {
    var mode = getApprovalMode(tp.periodType, tp.locationScope);
    var linkedApprovalRequest = tp.approvalRequestId
      ? approvalRequests.find(function (item) {
          return item.id === tp.approvalRequestId;
        })
      : null;
    var itemSummary = getTimingItemSummary(tp);
    var hasEditableItems = getTimingItems(tp).some(isTimingItemEditableForManager);
    var hasManagerCorrectionItems = getTimingItems(tp).some(function (item) {
      return getTimingItemState(item) === "needs_manager_correction";
    });
    var canEditRow =
      tp.status === "draft" ||
      hasManagerCorrectionItems ||
      (tp.status === "returned" &&
        isReturnedToManager(linkedApprovalRequest) &&
        (getTimingItems(tp).length === 0 || hasEditableItems));
    var canDeleteDraftRow = tp.status === "draft";
    var approvalChipClass =
      tp.status === "approved"
        ? "bg-emerald-100 text-emerald-700"
        : mode === "direct"
          ? "bg-emerald-100 text-emerald-700"
          : "bg-amber-100 text-amber-700";
    var approvalChipLabel =
      tp.status === "approved"
        ? "تایید نهایی"
        : mode === "direct"
          ? "ثبت مستقیم"
          : "نیازمند تایید";
    var periodLabel =
      PERIOD_TYPES.find(function (p) {
        return p.value === tp.periodType;
      })?.label || "";
    var locationLabel =
      LOCATION_SCOPES.find(function (l) {
        return l.value === tp.locationScope;
      })?.label || "";
    var branchLabel = resolveBranchLabel(tp);
    var majorLabel = displayMajorLabel(tp.major) || "—";
    var licenseCodeLabel = formatLicenseCodeDisplay(tp);
    var hours =
      tp.courseHours || (tp.operationalPlan && tp.operationalPlan.totalHours) || "—";
    var startDate =
      (tp.operationalPlan && tp.operationalPlan.startDate) || "—";
    var endDate = (tp.operationalPlan && tp.operationalPlan.endDate) || "—";
    var isUnreadInbox = !!(
      tp &&
      inboxRequests.some(function (item) {
        return String(item.id) === String(tp.id);
      }) &&
      !currentUserInboxReadMap[String(tp.id)]
    );

    return {
      mode: mode,
      canEditRow: canEditRow,
      canDeleteDraftRow: canDeleteDraftRow,
      approvalChipClass: approvalChipClass,
      approvalChipLabel: approvalChipLabel,
      periodLabel: periodLabel,
      locationLabel: locationLabel,
      branchLabel: branchLabel,
      majorLabel: majorLabel,
      licenseCodeLabel: licenseCodeLabel,
      hours: hours,
      startDate: startDate,
      endDate: endDate,
      isUnreadInbox: isUnreadInbox,
      itemSummaryText: itemSummary.text,
      itemSummaryToneClass: itemSummary.toneClass,
      itemSummaryTotal: itemSummary.total,
      itemSummaryPending: itemSummary.pending,
      itemSummaryCorrection: itemSummary.correction,
      itemSummaryApproved: itemSummary.approved,
      itemSummaryRejected: itemSummary.rejected,
    };
  }
  var advancedFilterFields = React.useMemo(function () {
    return [
      {
        key: "status",
        label: "وضعیت",
        type: "select",
        value: advancedFilters.status,
        options: [
          { value: "all", label: "همه وضعیت‌ها" },
          { value: "draft", label: "پیش‌نویس" },
          { value: "submitted", label: "ارسال‌شده" },
          { value: "in_progress", label: "در حال بررسی" },
          { value: "returned", label: "برگشت‌خورده" },
          { value: "approved", label: "تاییدشده" },
          { value: "rejected", label: "ردشده" },
          { value: "registered", label: "ثبت‌شده" },
        ],
      },
      {
        key: "periodType",
        label: "نوع دوره",
        type: "select",
        value: advancedFilters.periodType,
        options: [{ value: "all", label: "همه" }].concat(
          PERIOD_TYPES.map(function (item) {
            return { value: item.value, label: item.label };
          }),
        ),
      },
      {
        key: "locationScope",
        label: "محل اجرا",
        type: "select",
        value: advancedFilters.locationScope,
        options: [{ value: "all", label: "همه" }].concat(
          LOCATION_SCOPES.map(function (item) {
            return { value: item.value, label: item.label };
          }),
        ),
      },
      {
        key: "majorBranch",
        label: "شاخه",
        type: "select",
        value: advancedFilters.majorBranch,
        options: [{ value: "all", label: "همه" }].concat(
          MAJOR_BRANCHES.map(function (item) {
            return { value: item.value, label: item.label };
          }),
        ),
      },
      { key: "from", label: "از تاریخ", type: "date", value: advancedFilters.from },
      { key: "to", label: "تا تاریخ", type: "date", value: advancedFilters.to },
    ];
  }, [advancedFilters]);
  var filteredVisibleRequests = React.useMemo(
    function () {
      var searchNeedle = String(advancedSearch || "").trim().toLowerCase();
      var fromDate = String(advancedFilters.from || "").trim();
      var toDate = String(advancedFilters.to || "").trim();
      return (visibleRequests || []).filter(function (tp) {
        if (advancedFilters.status !== "all" && String(tp.status || "") !== String(advancedFilters.status || "")) return false;
        if (advancedFilters.periodType !== "all" && String(tp.periodType || "") !== String(advancedFilters.periodType || "")) return false;
        if (advancedFilters.locationScope !== "all" && String(tp.locationScope || "") !== String(advancedFilters.locationScope || "")) return false;
        if (advancedFilters.majorBranch !== "all" && String(tp.majorBranch || "") !== String(advancedFilters.majorBranch || "")) return false;

        var startDate = String((tp.operationalPlan && tp.operationalPlan.startDate) || "").trim();
        if (fromDate && (!startDate || startDate < fromDate)) return false;
        if (toDate && (!startDate || startDate > toDate)) return false;

        if (!searchNeedle) return true;
        var ui = getRequestPresentation(tp);
        var haystack = [
          tp.caseTitle,
          tp.caseDescription,
          tp.school,
          tp.major,
          tp.academicYear,
          tp.status,
          ui.periodLabel,
          ui.locationLabel,
          ui.branchLabel,
          ui.itemSummaryText,
          ui.approvalChipLabel,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.indexOf(searchNeedle) >= 0;
      });
    },
    [visibleRequests, advancedSearch, advancedFilters],
  );

  function markInboxRequestRead(tpId) {
    if (!tpId || !currentUserId) return;
    var userKey = String(currentUserId);
    var requestKey = String(tpId);
    if (currentUserInboxReadMap[requestKey]) return;

    var nextUserMap = Object.assign({}, currentUserInboxReadMap, {
      [requestKey]: true,
    });
    var nextReadMapByUser = Object.assign({}, timingPermissionInboxReadMapByUser, {
      [userKey]: nextUserMap,
    });
    var nextUiState = Object.assign({}, Store.get().uiState || {}, {
      timingPermissionInboxRead: nextReadMapByUser,
    });
    Store.update(function () {
      return { uiState: nextUiState };
    });
    Store.persist("uiState", "update", nextUiState);
  }

  function openRequestDetail(tpId) {
    if (!tpId) return;
    var isInbox = inboxIdSet.has(String(tpId));
    if (isInbox) markInboxRequestRead(tpId);
    setSelectedItemId(null);
    setSelectedId(tpId);
  }
  function openCreatePageForEdit(tpId) {
    if (!tpId) return;
    var isInboxCase = inboxIdSet.has(String(tpId));
    var nextUiState = Object.assign({}, Store.get().uiState || {}, {
      timingPermissionCreateDraftId: String(tpId),
      timingPermissionActiveTab: isInboxCase ? "inbox" : "draft",
    });
    Store.update(function () {
      return { uiState: nextUiState };
    });
    Store.persist("uiState", "update", nextUiState);
    Actions.navigate("timing-permission-create");
  }

  function renderRequestActionButtons(tp, compact, includeViewButton) {
    var ui = getRequestPresentation(tp);
    var sizeClass = compact ? "" : "px-3 py-1.5 text-xs rounded-lg";
    var wrapClass = compact ? "table-cell-actions" : "flex items-center gap-2 flex-wrap";
    return (
      <div className={wrapClass}>
        {includeViewButton && (
          <button
            onClick={function (e) {
              if (e && e.stopPropagation) e.stopPropagation();
              openRequestDetail(tp.id);
            }}
            className={sizeClass + " border border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors font-semibold"}
          >
            مشاهده
          </button>
        )}
        {ui.canDeleteDraftRow && (
          <button
            onClick={function (e) {
              if (e && e.stopPropagation) e.stopPropagation();
              handleDeleteDraft(tp.id);
            }}
            className={sizeClass + " border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 transition-colors font-semibold"}
          >
            حذف پیش‌نویس
          </button>
        )}
        {ui.canEditRow && (
          <button
            onClick={function (e) {
              if (e && e.stopPropagation) e.stopPropagation();
              openCreatePageForEdit(tp.id);
            }}
            className={sizeClass + " border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors font-semibold"}
          >
            {tp.status === "draft" ? "ویرایش پیش‌نویس" : "ویرایش"}
          </button>
        )}
      </div>
    );
  }

  function renderRequestsContainer(content) {
    var shellClass =
      "space-y-4 rounded-[28px] border border-slate-200/90 bg-white/90 p-4 md:p-5 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.28)]";
    var headPadClass = "";
    return (
      <section className={shellClass}>
        <div className={"flex items-start justify-between gap-3 flex-wrap " + headPadClass}>
          <div>
            <h3 className="text-sm font-bold text-slate-800">{requestsSectionTitle}</h3>
            <p className="text-xs text-slate-500 mt-1">
              {activeTabMeta.description +
                " | " +
                fa(filteredVisibleRequests.length) +
                " مورد"}
            </p>
          </div>
          <div className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-500">
            {activeTab === "outbox" ? "پیگیری جاری" : activeTab === "draft" ? "آماده تکمیل" : "نیازمند اقدام"}
          </div>
        </div>
        {content}
      </section>
    );
  }

  if (selectedId) {
    var tp = myRequests.find(function (t) {
      return t.id === selectedId;
    });
    if (!tp) {
      setSelectedId(null);
      return null;
    }
    var ar = tp.approvalRequestId
      ? approvalRequests.find(function (a) {
          return a.id === tp.approvalRequestId;
        })
      : null;
    var approvalMode = getApprovalMode(tp.periodType, tp.locationScope);
    var hasEditableItemsInDetail = getTimingItems(tp).some(isTimingItemEditableForManager);
    var hasManagerCorrectionItemsInDetail = getTimingItems(tp).some(function (item) {
      return getTimingItemState(item) === "needs_manager_correction";
    });
    var canEditRequest =
      tp.status === "draft" ||
      hasManagerCorrectionItemsInDetail ||
      (tp.status === "returned" &&
        isReturnedToManager(ar) &&
        (getTimingItems(tp).length === 0 || hasEditableItemsInDetail));
    var showApprovedCertificate =
      getIssuedPermitItems(tp).length > 0 && detailViewMode !== "details" && !selectedItemId;
    var showRejectedSummary =
      tp.status === "rejected" && detailViewMode !== "details";
    var permissionExpired = isPermissionExpired(tp);

    if (selectedItemId) {
      var selectedItem = getTimingItems(tp).find(function (it) {
        return String(it.id) === String(selectedItemId);
      });
      if (!selectedItem) {
        setSelectedItemId(null);
        return null;
      }

      function _mergeItemWithCase(base, it) {
        return {
          periodType: it.periodType || base.periodType,
          locationScope: it.locationScope || base.locationScope,
          academicYear: it.academicYear || base.academicYear,
          majorBranch: it.majorBranch || base.majorBranch,
          grade: it.grade || base.grade,
          major: it.major || base.major,
          courseHours: it.courseHours || base.courseHours,
          operationalPlan: Object.assign({}, base.operationalPlan || {}, it.operationalPlan || {}),
        };
      }
      function _itemStatusMeta(it) {
        var state = String((it.workflow && it.workflow.state) || it.state || "");
        if (state === "approved_final") return { label: "تأیید نهایی", icon: "verified", cls: "border-emerald-200 bg-emerald-50 text-emerald-700", iconCls: "text-emerald-600" };
        if (state === "rejected_at_any_stage") return { label: "رد شده", icon: "cancel", cls: "border-rose-200 bg-rose-50 text-rose-700", iconCls: "text-rose-600" };
        if (state.indexOf("needs_correction_stage_") === 0) return { label: "نیازمند اصلاح", icon: "edit_note", cls: "border-amber-200 bg-amber-50 text-amber-700", iconCls: "text-amber-600" };
        if (state === "needs_manager_correction") return { label: "بازگشت به مدیر", icon: "assignment_return", cls: "border-orange-200 bg-orange-50 text-orange-700", iconCls: "text-orange-600" };
        if (state.indexOf("pending_stage_") === 0) {
          var stg = state.replace("pending_stage_", "");
          var lbl = stg === "1" ? "در انتظار کارشناس منطقه" : stg === "2" ? "در انتظار کارشناس استان" : "در انتظار کارشناس ستاد";
          return { label: lbl, icon: "pending", cls: "border-blue-200 bg-blue-50 text-blue-700", iconCls: "text-blue-500" };
        }
        if (state.indexOf("approved_stage_") === 0) {
          var stg2 = state.replace("approved_stage_", "");
          var lbl2 = stg2 === "1" ? "تأیید کارشناس منطقه" : stg2 === "2" ? "تأیید کارشناس استان" : "تأیید کارشناس ستاد";
          return { label: lbl2, icon: "task_alt", cls: "border-teal-200 bg-teal-50 text-teal-700", iconCls: "text-teal-600" };
        }
        if (state === "draft_stage_1") return { label: "پیش‌نویس", icon: "draft", cls: "border-slate-200 bg-slate-100 text-slate-600", iconCls: "text-slate-400" };
        if (state === "registered") return { label: "ثبت مستقیم", icon: "how_to_reg", cls: "border-emerald-200 bg-emerald-50 text-emerald-700", iconCls: "text-emerald-600" };
        return { label: "نامشخص", icon: "help", cls: "border-slate-200 bg-slate-50 text-slate-600", iconCls: "text-slate-400" };
      }
      var mergedItem = _mergeItemWithCase(tp, selectedItem);
      var itemMeta = _itemStatusMeta(selectedItem);
      var wf = getItemWorkflow(selectedItem);
      var plan = mergedItem.operationalPlan || {};
      var itemApprovalRequest = buildItemApprovalRequest(selectedItem, wf);
      var itemApprovalEntries = getApprovalEntries(ar || { id: tp.approvalRequestId }, tp).filter(function (e) {
        return e && (e.itemId == null || String(e.itemId) === String(selectedItem.id));
      });

      return (
        <div className="space-y-6">
          <button
            type="button"
            onClick={function () { setSelectedItemId(null); }}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-200 hover:text-blue-700"
          >
            <span className="material-symbols-outlined text-base leading-none">arrow_forward</span>
            بازگشت به پرونده
          </button>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h2 className="text-lg font-black text-slate-900">{plan.title || displayMajorLabel(mergedItem.major) || "جزئیات مجوز"}</h2>
                <p className="mt-1 text-sm text-slate-500">{displayMajorLabel(mergedItem.major) || "—"} — {getGradeLabel(mergedItem.grade)}</p>
              </div>
              <span className={"inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold " + itemMeta.cls}>
                <span className={"material-symbols-outlined text-sm leading-none " + itemMeta.iconCls}>{itemMeta.icon}</span>
                {itemMeta.label}
              </span>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">نوع دوره</p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{(PERIOD_TYPES.find(function (p) { return p.value === mergedItem.periodType; }) || {}).label || "-"}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">محل اجرا</p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{(LOCATION_SCOPES.find(function (l) { return l.value === mergedItem.locationScope; }) || {}).label || "-"}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">سال تحصیلی</p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{fmtDisplayText(mergedItem.academicYear)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">پایه تحصیلی</p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{getGradeLabel(mergedItem.grade)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">شاخه / رشته</p>
              <p className="text-sm font-semibold text-slate-800 mt-1">
                {resolveBranchLabel(mergedItem) + " / " + (displayMajorLabel(mergedItem.major) || "—")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">ساعت دوره</p>
              <p className="text-sm font-semibold text-slate-800 mt-1">
                {mergedItem.courseHours ? fa(mergedItem.courseHours) + " ساعت" : "—"}
              </p>
            </div>
            {(plan.startDate || plan.endDate) && (
              <div className="col-span-2 md:col-span-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500 mb-2">بازه زمانی برنامه</p>
                <div className="flex items-center gap-4 text-sm font-semibold text-slate-800">
                  <span>{"از: " + fmtDisplayText(plan.startDate)}</span>
                  <span className="text-slate-300">|</span>
                  <span>{"تا: " + fmtDisplayText(plan.endDate)}</span>
                </div>
              </div>
            )}
            {plan.title && (
              <div className="col-span-2 md:col-span-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">عنوان برنامه عملیاتی</p>
                <p className="text-sm font-semibold text-slate-800 mt-1">{plan.title}</p>
              </div>
            )}
            {plan.description && (
              <div className="col-span-2 md:col-span-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500 mb-1">توضیحات برنامه عملیاتی</p>
                <p className="text-sm leading-7 text-slate-700">{plan.description}</p>
              </div>
            )}
          </section>

          <Card title="مراحل تایید و گردش کار">
            {renderPermitFlowTimeline(selectedItem.flowInstanceId, itemApprovalRequest, itemApprovalEntries)}
          </Card>

          {(getTimingItemState(selectedItem) === "approved_final" || getTimingItemState(selectedItem) === "registered") && (
            <section className="space-y-3">
              <div>
                <h3 className="text-base font-black text-slate-900">مجوز صادرشده</h3>
                <p className="text-xs text-slate-500 mt-1">مجوز رسمی با QR اعتبارسنجی — آماده چاپ</p>
              </div>
              {renderIssuedPermitActions(tp, selectedItem.id)}
            </section>
          )}
        </div>
      );
    }

    if (showApprovedCertificate) {
      return (
        <div className="space-y-6">
          <button
            onClick={function () {
              setSelectedId(null);
              setDetailViewMode("summary");
            }}
            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
          >
            <span className="material-symbols-outlined text-base leading-none">
              arrow_forward
            </span>
            بازگشت به لیست
          </button>

          <Card title="مجوز صادرشده — آماده چاپ">
            {renderIssuedPermitActions(tp)}
          </Card>

          <div className="flex gap-2 flex-wrap">
            <button
              onClick={function () {
                setDetailViewMode("details");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <span className="material-symbols-outlined text-base leading-none">description</span>
              جزئیات پرونده
            </button>
          </div>
        </div>
      );
    }

    if (showRejectedSummary) {
      return (
        <div className="space-y-6">
          <button
            onClick={function () {
              setSelectedId(null);
              setDetailViewMode("summary");
            }}
            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
          >
            <span className="material-symbols-outlined text-base leading-none">
              arrow_forward
            </span>
            بازگشت به لیست
          </button>
          <Card title="وضعیت نهایی مجوز دوره کاراموزی">
            <div className="space-y-4">
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
                <div className="flex items-center gap-2 text-red-800 mb-1">
                  <span className="material-symbols-outlined text-lg leading-none">
                    cancel
                  </span>
                  <p className="text-sm font-semibold">مجوز شما رد شد</p>
                </div>
                <p className="text-xs text-red-700 leading-6">
                  برای مشاهده علت رد و جزئیات پرونده، دکمه «جزئیات» را انتخاب
                  کنید.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {renderInfoBlock({
                  label: "شناسه درخواست",
                  value: fmtDisplayText(tp.id),
                })}
                {renderInfoBlock({
                  label: "زمان ثبت",
                  value: fmtDateTime(tp.createdAt),
                })}
                {renderInfoBlock({
                  label: "زمان رد",
                  value: fmtDateTime(tp.rejectionNoteAt || tp.updatedAt),
                })}
                {renderInfoBlock({ label: "مدرسه", value: tp.school || "-" })}
              </div>
            </div>
          </Card>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={function () {
                setDetailViewMode("details");
              }}
              className="px-4 py-2 text-sm text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors"
            >
              جزئیات
            </button>
          </div>
        </div>
      );
    }

    var caseApprovalRequest = buildCaseApprovalRequest(tp, ar);
    var caseApprovalEntries = getApprovalEntries(caseApprovalRequest, tp).filter(function (entry) {
      return entry.action !== "recall_failed";
    });
    var caseItems = getTimingItems(tp);
    var casePrimaryItem = caseItems.find(function (it) {
      var st = getTimingItemState(it);
      return st && st !== "draft_stage_1" && st !== "registered";
    }) || caseItems[0] || null;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={function () {
            setSelectedId(null);
            setSelectedItemId(null);
            setDetailViewMode("summary");
          }}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-200 hover:text-blue-700"
        >
          <span className="material-symbols-outlined text-base leading-none">arrow_forward</span>
          بازگشت به لیست
        </button>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-black text-slate-900">جزئیات پرونده مجوز دوره کارآموزی</h2>
          {tp.caseTitle && <p className="mt-1 text-sm font-semibold text-slate-800">{tp.caseTitle}</p>}
          <p className="mt-1 text-sm text-slate-600 leading-7">{tp.caseDescription || "اطلاعات پرونده مجوز زمان‌بندی دوره کارآموزی"}</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">مدرسه</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{tp.school || "—"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">استان / منطقه</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{[tp.province, tp.region].filter(Boolean).join(" - ") || "—"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">وضعیت پرونده</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{STATUS_LABELS[tp.status] || tp.status || "—"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">نوع دوره</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{(PERIOD_TYPES.find(function (p) { return p.value === tp.periodType; }) || {}).label || tp.periodType || "—"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">محل اجرا</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{(LOCATION_SCOPES.find(function (l) { return l.value === tp.locationScope; }) || {}).label || tp.locationScope || "—"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">سال تحصیلی</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{fmtDisplayText(tp.academicYear)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">کد مجوز</p>
            <p className={"text-sm font-semibold mt-1 " + (tp.authCode ? "font-mono text-emerald-700" : "text-amber-700")}>
              {formatLicenseCodeDisplay(tp)}
            </p>
          </div>
          {getIssuedPermitItems(tp).length > 0 && (
            <div className="md:col-span-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={function () { setDetailViewMode("summary"); }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors"
              >
                <span className="material-symbols-outlined text-base leading-none">verified</span>
                مشاهده و چاپ مجوز
              </button>
            </div>
          )}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">تاریخ ثبت</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{fmtDateTime(tp.createdAt)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">آخرین بروزرسانی</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{fmtDateTime(tp.updatedAt)}</p>
          </div>
          {tp.status !== "approved" && (
            <div className={"md:col-span-3 rounded-xl border px-3 py-2 " + (approvalMode === "direct" ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50")}>
              <div className="flex items-center gap-2">
                <span className={"material-symbols-outlined text-base leading-none " + (approvalMode === "direct" ? "text-emerald-700" : "text-amber-700")}>
                  {approvalMode === "direct" ? "done_all" : "info"}
                </span>
                <p className={"text-xs font-semibold " + (approvalMode === "direct" ? "text-emerald-800" : "text-amber-800")}>
                  {approvalMode === "direct" ? "ثبت مستقیم — خارج از هنرستان در تابستان" : "ارسال برای تایید بالادستی در سطوح منطقه، استان و ستاد"}
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-800">{"مجوزهای پرونده: " + fa(getTimingItems(tp).length)}</p>
            <span className="text-xs text-slate-400">کلیک روی «جزئیات» برای مشاهده اطلاعات کامل هر مجوز</span>
          </div>
          {getTimingItems(tp).length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">مجوزی در پرونده ثبت نشده است</p>
          ) : (
            <div className="space-y-2">
              {getTimingItems(tp).map(function (item, idx) {
                function getMergedItem(base, it) {
                  return {
                    periodType: it.periodType || base.periodType,
                    locationScope: it.locationScope || base.locationScope,
                    grade: it.grade || base.grade,
                    major: it.major || base.major,
                    courseHours: it.courseHours || base.courseHours,
                    operationalPlan: Object.assign({}, base.operationalPlan || {}, it.operationalPlan || {}),
                  };
                }
                function getItemStatusMeta(it) {
                  var state = String((it.workflow && it.workflow.state) || it.state || "");
                  if (state === "approved_final") return { label: "تأیید نهایی", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" };
                  if (state === "rejected_at_any_stage") return { label: "رد شده", cls: "border-rose-200 bg-rose-50 text-rose-700" };
                  if (state.indexOf("needs_correction_stage_") === 0) return { label: "نیازمند اصلاح", cls: "border-amber-200 bg-amber-50 text-amber-700" };
                  if (state === "needs_manager_correction") return { label: "بازگشت به مدیر", cls: "border-orange-200 bg-orange-50 text-orange-700" };
                  if (state.indexOf("pending_stage_") === 0) {
                    var stg = state.replace("pending_stage_", "");
                    var stgLabel = stg === "1" ? "منطقه" : stg === "2" ? "استان" : "ستاد";
                    return { label: "در انتظار " + stgLabel, cls: "border-blue-200 bg-blue-50 text-blue-700" };
                  }
                  if (state.indexOf("approved_stage_") === 0) return { label: "تأیید مرحله‌ای", cls: "border-teal-200 bg-teal-50 text-teal-700" };
                  if (state === "draft_stage_1") return { label: "پیش‌نویس", cls: "border-slate-200 bg-slate-100 text-slate-600" };
                  return { label: state || "نامشخص", cls: "border-slate-200 bg-slate-50 text-slate-600" };
                }
                var merged = getMergedItem(tp, item);
                var statusMeta = getItemStatusMeta(item);
                var plan = merged.operationalPlan || {};
                var range = plan.startDate && plan.endDate
                  ? (fmtDisplayText(plan.startDate) + " تا " + fmtDisplayText(plan.endDate))
                  : fmtDisplayText(plan.startDate || plan.endDate);
                return (
                  <div key={item.id || idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-xs font-bold text-slate-400 shrink-0 w-5">{fa(idx + 1)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-800">{plan.title || displayMajorLabel(merged.major) || "—"}</p>
                        <p className="text-xs text-slate-600 mt-0.5 leading-6">
                          {displayMajorLabel(merged.major) || "—"} / {getGradeLabel(merged.grade)}
                          {merged.courseHours ? " | " + fa(merged.courseHours) + " ساعت" : ""}
                          {range && range !== "—" ? " | " + range : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={"inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold " + statusMeta.cls}>{statusMeta.label}</span>
                      <button
                        type="button"
                        onClick={function () { setSelectedItemId(String(item.id)); }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-200 hover:text-blue-700 transition-colors"
                      >
                        جزئیات
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {(tp.returnedNote || tp.rejectionNote) && (
          <div className={"rounded-2xl border px-4 py-3 " + (tp.rejectionNote ? "border-red-200 bg-red-50" : "border-orange-200 bg-orange-50")}>
            <p className={"text-sm font-semibold " + (tp.rejectionNote ? "text-red-800" : "text-orange-800")}>
              {tp.rejectionNote ? "دلیل رد درخواست" : "دلیل بازگشت جهت اصلاح"}
            </p>
            <p className={"text-sm mt-1 leading-6 " + (tp.rejectionNote ? "text-red-700" : "text-orange-700")}>
              {tp.rejectionNote || tp.returnedNote}
            </p>
            {getDecisionTimestamp(tp) && (
              <p className={"text-xs mt-2 " + (tp.rejectionNote ? "text-red-700" : "text-orange-700")}>
                {"تاریخ و ساعت ثبت پیام: " + fmtDateTime(getDecisionTimestamp(tp))}
              </p>
            )}
          </div>
        )}

        {shouldShowCaseApprovalSection(tp) && caseApprovalRequest && (
          <Card title="مراحل تایید">
            <div className="space-y-5">
              {renderApprovalFlowTab(caseApprovalRequest, tp)}
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  {renderMaterialIcon("checklist", "text-base")}
                  مراحل تایید و گردش کار
                </div>
                {renderPermitFlowTimeline(
                  (casePrimaryItem && casePrimaryItem.flowInstanceId) || null,
                  caseApprovalRequest,
                  caseApprovalEntries
                )}
              </div>
              {ar && canRecallApprovalRequest(ar) && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={function () { handleRecall(ar.id); }}
                    className="flex items-center gap-1 px-4 py-2 text-sm text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
                  >
                    <span className="material-symbols-outlined text-base leading-none">replay</span>
                    بازگردانی از کارتابل
                  </button>
                </div>
              )}
            </div>
          </Card>
        )}

        <div className="flex gap-2 flex-wrap">
          {tp.status === "draft" && (
            <button
              type="button"
              onClick={function () { handleDeleteDraft(tp.id); }}
              className="px-4 py-2 text-sm text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg transition-colors"
            >
              حذف پیش‌نویس
            </button>
          )}
          {canEditRequest && (
            <button
              type="button"
              onClick={function () { openCreatePageForEdit(tp.id); }}
              className="px-4 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              {tp.status === "draft" ? "ویرایش پیش‌نویس" : "ویرایش و ارسال مجدد"}
            </button>
          )}
        </div>
      </div>
    );
  }

  var approvalHint = getApprovalHint();
  var descriptionLength = String(form.description || "").trim().length;
  var descriptionRequiredByMode = isDescriptionRequired(
    form.periodType,
    form.locationScope,
  );
  var permissionTimeLabel = getPermissionTimeLabel(form);

  return (
    <div className="space-y-4">
      <div className="internship-guides-embed-root w-full" />
      <section className="relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 shadow-sm">
        <div className="pointer-events-none absolute -top-8 right-10 h-20 w-20 rounded-full bg-[var(--primary)]/8 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 left-8 h-24 w-24 rounded-full bg-cyan-400/8 blur-3xl" />
        <div className="relative flex items-start justify-start gap-4 flex-wrap">
          <div className="flex items-start gap-3 min-w-0 text-right">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border)] bg-white text-[var(--primary)] shadow-sm flex-shrink-0">
              <span className="material-symbols-outlined text-[18px] leading-none">
                assignment
              </span>
            </span>
            <div className="min-w-0 space-y-2">
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-bold text-slate-900 truncate">
                  مجوز دوره کاراموزی کارورزی
                </h2>
                <p className="text-[11px] text-[var(--text-soft)] mt-0.5 truncate">
                  مدیریت درخواست‌ها و پیگیری وضعیت صدور مجوز
                </p>
              </div>
              <div className="page-header-actions">
                <button
                  onClick={function () {
                    Actions.navigate("timing-permission-create");
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--primary)] bg-[var(--primary)] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-95"
                >
                  <span className="material-symbols-outlined text-[15px] leading-none">
                    add
                  </span>
                  درخواست جدید
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="space-y-2.5">
        <div className="flex flex-wrap gap-2">
        {TAB_CONFIGS.map(function (tab) {
          var isActive = activeTab === tab.key;
          var showIncomingDot = tab.key === "inbox" && inboxUnreadCount > 0;
          return (
            <button
              key={tab.key}
              onClick={function () {
                setActiveTab(tab.key);
              }}
              className={
                "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-right transition-all " +
                (isActive
                  ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm"
                  : "border-[var(--border)] bg-white text-slate-700 hover:border-[var(--border-strong)] hover:bg-[var(--surface-soft)]")
              }
            >
              <span
                className={
                  "inline-flex h-7 w-7 items-center justify-center rounded-full flex-shrink-0 " +
                  (isActive
                    ? "bg-white text-[var(--primary)] border border-[var(--border)]"
                    : "bg-[var(--surface-soft)] text-[var(--text-soft)] border border-transparent")
                }
              >
                <span className="material-symbols-outlined text-[15px] leading-none">
                  {tab.icon}
                </span>
              </span>
              <span className="text-sm font-semibold">{tab.label}</span>
              {showIncomingDot && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white shadow-sm">
                  {fa(inboxUnreadCount)}
                </span>
              )}
              <span
                className={
                  "inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold " +
                  (isActive
                    ? "bg-white text-[var(--primary)]"
                    : "bg-[var(--surface-soft)] text-[var(--text-soft)]")
                }
              >
                {fa(tab.count)}
              </span>
            </button>
          );
        })}
        </div>
      </section>
      <AdvancedFilterPanel
        title="فیلتر پیشرفته مجوزها"
        subtitle="جست‌وجو و پالایش بر اساس وضعیت، نوع دوره، محل اجرا و شاخه"
        searchValue={advancedSearch}
        onSearchChange={setAdvancedSearch}
        filters={advancedFilterFields}
        onFilterChange={function (key, value) {
          setAdvancedFilters(function (prev) {
            return Object.assign({}, prev, { [key]: value });
          });
        }}
        onReset={function () {
          setAdvancedSearch("");
          setAdvancedFilters({
            status: "all",
            periodType: "all",
            locationScope: "all",
            majorBranch: "all",
            from: "",
            to: "",
          });
        }}
        totalCount={visibleRequests.length}
        filteredCount={filteredVisibleRequests.length}
        defaultOpen={false}
      />
      <Modal
        open={showForm}
        onClose={handleCloseForm}
        closeOnBackdrop={false}
        closeOnEscape={false}
        showCloseButton={false}
        title={
          form.id ? "ویرایش درخواست مجوز دوره کاراموزی" : "فرم درخواست مجوز دوره کاراموزی"
        }
        size="xl"
        footer={
          <>
            <button
              onClick={handleCloseForm}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            >
              انصراف
            </button>
            <button
              onClick={function () {
                handleSubmit("draft");
              }}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
            >
              ذخیره پیش‌نویس
            </button>
            <button
              onClick={function () {
                handleSubmit("submit");
              }}
              className="px-4 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              {form.id ? "ذخیره و ارسال مجدد" : "ثبت درخواست"}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(135deg,#ecfeff_0%,#f8fafc_55%,#eff6ff_100%)] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            {renderInfoBlock({
              label: "مدرسه",
              value: currentUser ? currentUser.school : "-",
            })}
            {renderInfoBlock({
              label: "استان / منطقه",
              value: currentUser
                ? (currentUser.province || "-") +
                  " - " +
                  (currentUser.region || "-")
                : "-",
            })}
            {renderInfoBlock({
              label: "مدیر ثبت‌کننده",
              value: currentUser ? currentUser.name : "-",
            })}
          </div>
          <div
            className={
              "rounded-3xl border px-5 py-4 " +
              (approvalHint.tone === "emerald"
                ? "border-emerald-200 bg-emerald-50"
                : "border-amber-200 bg-amber-50")
            }
          >
            <div className="flex items-start gap-3">
              <span
                className={
                  "inline-flex h-11 w-11 items-center justify-center rounded-2xl " +
                  (approvalHint.tone === "emerald"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700")
                }
              >
                <span className="material-symbols-outlined text-xl leading-none">
                  {approvalHint.icon}
                </span>
              </span>
              <div>
                <h4
                  className={
                    "text-sm font-bold " +
                    (approvalHint.tone === "emerald"
                      ? "text-emerald-900"
                      : "text-amber-900")
                  }
                >
                  {approvalHint.title}
                </h4>
                <p
                  className={
                    "text-xs leading-6 mt-1 " +
                    (approvalHint.tone === "emerald"
                      ? "text-emerald-800"
                      : "text-amber-800")
                  }
                >
                  {approvalHint.text}
                </p>
              </div>
            </div>
          </div>
          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700">
                <span className="material-symbols-outlined text-xl leading-none">
                  info
                </span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  اطلاعات پایه دوره
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  مشخصات اصلی دوره را ثبت کنید تا مسیر بررسی و ساعات استاندارد
                  مشخص شود.
                </p>
              </div>
            </div>
            <div className="p-5 space-y-4 overflow-visible">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  نوع دوره
                </label>
                {renderChoiceCards(
                  "periodType",
                  PERIOD_TYPES.map(function (item) {
                    return Object.assign({}, item, {
                      hint:
                        item.value === "during_year"
                          ? "برای اجرای دوره در بازه آموزشی سال تحصیلی."
                          : "برای دوره‌های تابستانی و برنامه‌های فشرده.",
                    });
                  }),
                  "calendar_month",
                )}
                {renderFieldHint(
                  "periodType",
                  "یکی از دو نوع دوره را انتخاب کنید.",
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  محل اجرا
                </label>
                {renderChoiceCards(
                  "locationScope",
                  LOCATION_SCOPES.map(function (item) {
                    return Object.assign({}, item, {
                      hint:
                        item.value === "inside_school"
                          ? "برای برگزاری داخل فضای هنرستان و کارگاه‌های مدرسه."
                          : "برای اجرای برنامه در کارگاه یا مرکز بیرون از هنرستان.",
                    });
                  }),
                  "location_on",
                )}
                {renderFieldHint(
                  "locationScope",
                  "برای دو گزینه محل اجرا از کارت‌های انتخابی استفاده کنید.",
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    سال تحصیلی
                  </label>
                  <input
                    type="text"
                    value={fa(form.academicYear)}
                    readOnly
                    disabled
                    className={getFieldClass("academicYear")}
                  />
                  {renderFieldHint(
                    "academicYear",
                    "سال تحصیلی بر اساس سال جاری به‌صورت خودکار ثبت می‌شود.",
                  )}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    شاخه
                  </label>
                  <select
                    value={form.majorBranch}
                    onChange={function (e) {
                      handleFieldChange("majorBranch", e.target.value);
                    }}
                    className={getFieldClass("majorBranch")}
                  >
                    <option value="">شاخه را انتخاب کنید</option>
                    {branchOptions.map(function (item) {
                      return (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      );
                    })}
                  </select>
                  {renderFieldHint(
                    "majorBranch",
                    "ابتدا شاخه را انتخاب کنید تا رشته‌های همان شاخه نمایش داده شوند.",
                  )}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    رشته
                  </label>
                  <select
                    value={form.major}
                    onChange={function (e) {
                      handleFieldChange("major", e.target.value);
                    }}
                    className={getFieldClass("major")}
                    disabled={!form.majorBranch}
                  >
                    <option value="">
                      {form.majorBranch
                        ? "رشته را انتخاب کنید"
                        : "ابتدا شاخه را انتخاب کنید"}
                    </option>
                    {majorOptions.map(function (item) {
                      return (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      );
                    })}
                  </select>
                  {renderFieldHint(
                    "major",
                    "فهرست رشته‌ها بر اساس شاخه انتخاب‌شده نمایش داده می‌شود.",
                  )}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    پایه
                  </label>
                  <select
                    value={form.grade}
                    onChange={function (e) {
                      handleFieldChange("grade", e.target.value);
                    }}
                    className={getFieldClass("grade")}
                  >
                    <option value="">پایه را انتخاب کنید</option>
                    {GRADE_OPTIONS.map(function (item) {
                      return (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      );
                    })}
                  </select>
                  {renderFieldHint(
                    "grade",
                    "پایه هدف برای صدور این مجوز را تعیین کنید.",
                  )}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    ساعت
                  </label>
                  <input
                    type="text"
                    value={form.courseHours ? fa(form.courseHours) + " ساعت" : ""}
                    readOnly
                    placeholder="با انتخاب رشته، ساعت استاندارد نمایش داده می‌شود"
                    className={getFieldClass("courseHours") + " bg-white"}
                  />
                  {renderFieldHint(
                    "courseHours",
                    "این مقدار به صورت خودکار از اطلاعات استاندارد رشته پر می‌شود.",
                  )}
                </div>
              </div>
            </div>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <span className="material-symbols-outlined text-xl leading-none">
                  schedule
                </span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  زمانبندی دوره
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  بازه اجرای دوره را کنترل و ثبت کنید.
                </p>
              </div>
            </div>
            <div className="p-5 space-y-4 overflow-visible">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start overflow-visible">
                <DateInput
                  label="تاریخ شروع"
                  name="startDate"
                  value={form.startDate}
                  onChange={function (nextValue) {
                    handleFieldChange("startDate", nextValue);
                  }}
                  placeholder="۱۴۰۴/۰۱/۰۱"
                  inputClassName={getFieldClass("startDate")}
                  error={errors.startDate}
                  hint="فرمت مجاز: ۱۴۰۴/۰۱/۰۱"
                />
                <DateInput
                  label="تاریخ پایان"
                  name="endDate"
                  value={form.endDate}
                  onChange={function (nextValue) {
                    handleFieldChange("endDate", nextValue);
                  }}
                  placeholder="۱۴۰۴/۰۶/۳۱"
                  minDate={form.startDate}
                  inputClassName={getFieldClass("endDate")}
                  error={errors.endDate}
                  hint="باید بعد از تاریخ شروع و با همین فرمت باشد."
                />
              </div>
              <div className="rounded-3xl border border-cyan-100 bg-[linear-gradient(135deg,#ecfeff_0%,#f8fafc_50%,#eff6ff_100%)] p-4">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      نمایش زمانبندی مجوز
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      قبل از ثبت، بازه تاریخ اجرای دوره را در این کارت بررسی
                      کنید.
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3">
                  <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3">
                    <p className="text-xs text-slate-500 mb-1">بازه تاریخ</p>
                    <p className="text-sm font-semibold text-slate-800">
                      {permissionTimeLabel.dateLabel}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
                <span className="material-symbols-outlined text-xl leading-none">
                  article
                </span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  {"توضیحات برنامه عملیاتی" +
                    (descriptionRequiredByMode ? " (اجباری)" : " (اختیاری)")}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  حداقل و حداکثر کاراکتر کنترل می‌شود و شمارنده زنده نمایش داده
                  می‌شود.
                </p>
              </div>
            </div>
            <div className="p-5 space-y-3">
              <textarea
                value={form.description}
                onChange={function (e) {
                  handleFieldChange(
                    "description",
                    e.target.value.slice(0, DESCRIPTION_LIMITS.max),
                  );
                }}
                placeholder="شرح برنامه عملیاتی، نحوه اجرا، ظرفیت کارگاه، برنامه نظارت و خروجی‌های مورد انتظار را بنویسید..."
                className={
                  getFieldClass("description") +
                  " min-h-[132px] resize-y leading-7"
                }
                rows={5}
              />
              <div className="flex items-center justify-between gap-3 flex-wrap">
                {renderFieldHint(
                  "description",
                  descriptionRequiredByMode
                    ? "این بخش برای این نوع مجوز اجباری است. بین " +
                      fa(DESCRIPTION_LIMITS.min) +
                      " تا " +
                      fa(DESCRIPTION_LIMITS.max) +
                      " کاراکتر وارد کنید."
                    : "این بخش برای حالت «تابستان + خارج از هنرستان» اختیاری است. در صورت ثبت توضیح، حداکثر " +
                      fa(DESCRIPTION_LIMITS.max) +
                      " کاراکتر وارد کنید.",
                )}
                <div
                  className={
                    "text-xs rounded-full px-3 py-1 border " +
                    (descriptionRequiredByMode &&
                    descriptionLength < DESCRIPTION_LIMITS.min
                      ? "border-amber-200 bg-amber-50 text-amber-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700")
                  }
                >
                  {fa(descriptionLength) +
                    " / " +
                    fa(DESCRIPTION_LIMITS.max) +
                    " کاراکتر"}
                </div>
              </div>
            </div>
          </section>

        </div>
      </Modal>
      {filteredVisibleRequests.length > 0 ? (
        renderRequestsContainer(
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-xs text-slate-500">
                {"حالت نمایش فعال: " + DISPLAY_MODES.find(function (item) {
                  return item.key === displayMode;
                }).label}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
              {DISPLAY_MODES.map(function (item) {
                var isActive = displayMode === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={function () {
                      setDisplayMode(item.key);
                    }}
                    className={
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors " +
                      (isActive
                        ? "border-blue-200 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")
                    }
                  >
                    <span className="material-symbols-outlined text-base leading-none">
                      {item.icon}
                    </span>
                    {item.label}
                  </button>
                );
              })}
              </div>
            </div>

            {displayMode === "default" && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {filteredVisibleRequests.map(function (tp) {
                  var ui = getRequestPresentation(tp);
                  var title =
                    (ui.periodLabel && ui.locationLabel
                      ? ui.periodLabel + " - " + ui.locationLabel
                      : tp.caseTitle || "درخواست بدون عنوان");
                  return (
                    <div
                      key={tp.id}
                      onClick={function () {
                        openRequestDetail(tp.id);
                      }}
                      className={
                        "rounded-2xl border p-4 transition-colors cursor-pointer " +
                        (ui.isUnreadInbox
                          ? "border-amber-300 bg-amber-50 hover:bg-amber-100"
                          : "border-slate-200 bg-white hover:bg-slate-50")
                      }
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
                          <span className="text-sm font-semibold text-slate-800 leading-snug">
                            {title}
                          </span>
                          <StatusBadge status={tp.status} />
                          <span className={"table-chip " + ui.approvalChipClass}>
                            {ui.approvalChipLabel}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 shrink-0">
                          {fmtDate(tp.createdAt)}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-2">
                          <p className="text-[10px] text-slate-400 mb-0.5">سال تحصیلی</p>
                          <p className="font-semibold text-slate-700">{fmtDisplayText(tp.academicYear)}</p>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-2">
                          <p className="text-[10px] text-slate-400 mb-0.5">پایه</p>
                          <p className="font-semibold text-slate-700">{getGradeLabel(tp.grade)}</p>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-2">
                          <p className="text-[10px] text-slate-400 mb-0.5">شاخه</p>
                          <p className="font-semibold text-slate-700 truncate">{ui.branchLabel}</p>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-2">
                          <p className="text-[10px] text-slate-400 mb-0.5">رشته</p>
                          <p className="font-semibold text-slate-700 truncate">{ui.majorLabel}</p>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-2">
                          <p className="text-[10px] text-slate-400 mb-0.5">ساعت</p>
                          <p className="font-semibold text-slate-700">
                            {ui.hours === "—" ? "—" : fa(ui.hours) + " ساعت"}
                          </p>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-2">
                          <p className="text-[10px] text-slate-400 mb-0.5">کد مجوز</p>
                          <p className={"font-semibold truncate " + (tp.authCode ? "font-mono text-emerald-700" : "text-amber-700")}>
                            {ui.licenseCodeLabel}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3 flex-wrap">
                        <p className="text-xs text-cyan-700 font-medium">
                          {"بازه: " + fmtDisplayText(ui.startDate) + " تا " + fmtDisplayText(ui.endDate)}
                        </p>
                        {renderTimingItemSummary({
                          total: ui.itemSummaryTotal,
                          pending: ui.itemSummaryPending,
                          correction: ui.itemSummaryCorrection,
                          approved: ui.itemSummaryApproved,
                          rejected: ui.itemSummaryRejected,
                          toneClass: ui.itemSummaryToneClass,
                        })}
                      </div>

                      <div
                        className="mt-3 flex items-center justify-end gap-2 pt-3 border-t border-slate-100"
                        onClick={function (e) {
                          if (e && e.stopPropagation) e.stopPropagation();
                        }}
                      >
                        {renderRequestActionButtons(tp, false, false)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {displayMode === "table" && (
              <Table
                columns={[
                  {
                    key: "requestType",
                    label: "نوع درخواست",
                  render: function (_, row) {
                    return (
                      <div className="min-w-0">
                        <p className="table-cell-title leading-snug">
                          {row.periodLabel + " - " + row.locationLabel}
                        </p>
                        {row.isUnreadInbox && (
                          <span className="table-chip mt-1 border border-amber-200 bg-amber-50 text-amber-700">
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-500 ml-1" />
                            خوانده‌نشده
                          </span>
                        )}
                      </div>
                    );
                  },
                    sortValue: function (_, row) {
                      return row.periodLabel + " " + row.locationLabel;
                    },
                  },
                  {
                    key: "timeRange",
                    label: "بازه زمانی",
                    render: function (_, row) {
                      return (
                        <span className="table-cell-muted text-cyan-700 font-medium">
                          {fmtDisplayText(row.startDate) + " تا " + fmtDisplayText(row.endDate)}
                        </span>
                      );
                    },
                    sortValue: function (_, row) {
                      return (
                        String(row.startDate || "") + " " + String(row.endDate || "")
                      );
                    },
                  },
                  {
                    key: "academicYear",
                    label: "تاریخ",
                    render: function (_, row) {
                      return (
                        <span className="table-cell-muted">
                          {fmtDisplayText(row.raw.academicYear)}
                        </span>
                      );
                    },
                    sortValue: function (_, row) {
                      return row.raw.academicYear || "";
                    },
                  },
                  {
                    key: "grade",
                    label: "پایه",
                    render: function (_, row) {
                      return (
                        <span className="table-cell-muted">
                          {getGradeLabel(row.raw.grade)}
                        </span>
                      );
                    },
                    sortValue: function (_, row) {
                      return String(row.raw.grade || "");
                    },
                  },
                  {
                    key: "branch",
                    label: "شاخه",
                    render: function (_, row) {
                      return (
                        <span className="table-cell-muted">{row.branchLabel}</span>
                      );
                    },
                    sortValue: function (_, row) {
                      return row.branchLabel || "";
                    },
                  },
                  {
                    key: "major",
                    label: "رشته",
                    render: function (_, row) {
                      return (
                        <span className="table-cell-muted">
                          {row.majorLabel}
                        </span>
                      );
                    },
                    sortValue: function (_, row) {
                      return row.majorLabel || "";
                    },
                  },
                  {
                    key: "hours",
                    label: "ساعت",
                    render: function (_, row) {
                      return (
                        <span className="table-cell-muted">
                          {row.hours === "—" ? "—" : fa(row.hours) + " ساعت"}
                        </span>
                      );
                    },
                    sortValue: function (_, row) {
                      return Number(row.hours || 0);
                    },
                  },
                  {
                    key: "status",
                    label: "وضعیت",
                    render: function (_, row) {
                      return (
                        <div className="flex items-center gap-1.5 flex-nowrap">
                          <StatusBadge status={row.raw.status} />
                          <span className={"table-chip " + row.approvalChipClass}>
                            {row.approvalChipLabel}
                          </span>
                        </div>
                      );
                    },
                    sortValue: function (_, row) {
                      return row.raw.status;
                    },
                  },
                  {
                    key: "itemSummary",
                    label: "وضعیت آیتم‌ها",
                    render: function (_, row) {
                      return renderTimingItemSummary({
                        total: row.itemSummaryTotal,
                        pending: row.itemSummaryPending,
                        correction: row.itemSummaryCorrection,
                        approved: row.itemSummaryApproved,
                        rejected: row.itemSummaryRejected,
                        toneClass: row.itemSummaryToneClass,
                      });
                    },
                    sortValue: function (_, row) {
                      return row.itemSummaryText || "";
                    },
                  },
                  {
                    key: "code",
                    label: "کد مجوز",
                    render: function (_, row) {
                      if (row.raw.authCode) {
                        return (
                          <span className="font-mono text-xs text-green-700 font-bold">
                            {row.licenseCodeLabel}
                          </span>
                        );
                      }
                      if (row.licenseCodeLabel === "در حال صدور") {
                        return (
                          <span className="table-chip border border-amber-200 bg-amber-50 text-amber-700">
                            {row.licenseCodeLabel}
                          </span>
                        );
                      }
                      return <span className="table-cell-muted">{row.licenseCodeLabel}</span>;
                    },
                    sortValue: function (_, row) {
                      return row.raw.authCode || row.licenseCodeLabel || "";
                    },
                  },
                  {
                    key: "createdAt",
                    label: "تاریخ ثبت",
                    render: function (_, row) {
                      return <span className="text-xs text-slate-500">{fmtDate(row.raw.createdAt)}</span>;
                    },
                    sortValue: function (_, row) {
                      return row.raw.createdAt || "";
                    },
                  },
                  {
                    key: "actions",
                    label: "اقدامات",
                    sortable: false,
                    render: function (_, row) {
                      return renderRequestActionButtons(row.raw, true, true);
                    },
                  },
                ]}
                data={filteredVisibleRequests.map(function (tp) {
                  return Object.assign({ raw: tp }, getRequestPresentation(tp));
                })}
                emptyMessage="درخواستی برای نمایش وجود ندارد"
              />
            )}

            {displayMode === "box" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {filteredVisibleRequests.map(function (tp) {
                  var ui = getRequestPresentation(tp);
                  var title =
                    (ui.periodLabel && ui.locationLabel
                      ? ui.periodLabel + " - " + ui.locationLabel
                      : tp.caseTitle || "درخواست بدون عنوان");
                  return (
                    <div
                      key={tp.id}
                      onClick={function () {
                        openRequestDetail(tp.id);
                      }}
                      className={
                        "rounded-2xl border p-4 transition-colors cursor-pointer " +
                        (ui.isUnreadInbox
                          ? "border-amber-300 bg-amber-50 hover:bg-amber-100"
                          : "border-slate-200 bg-[linear-gradient(140deg,#ffffff_0%,#f8fafc_100%)] hover:bg-slate-50")
                      }
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-800 leading-snug">
                            {title}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {fmtDisplayText(tp.academicYear) + " | " + getGradeLabel(tp.grade)}
                          </p>
                        </div>
                        <StatusBadge status={tp.status} />
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                          <p className="text-slate-500">شاخه</p>
                          <p className="font-semibold text-slate-700 mt-1 truncate">
                            {ui.branchLabel}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                          <p className="text-slate-500">رشته</p>
                          <p className="font-semibold text-slate-700 mt-1 truncate">
                            {ui.majorLabel}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                          <p className="text-slate-500">ساعت</p>
                          <p className="font-semibold text-slate-700 mt-1">
                            {ui.hours === "—" ? "—" : fa(ui.hours) + " ساعت"}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                          <p className="text-slate-500">کد مجوز</p>
                          <p className={"font-semibold mt-1 truncate " + (tp.authCode ? "font-mono text-emerald-700" : "text-amber-700")}>
                            {ui.licenseCodeLabel}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 col-span-2">
                          <p className="text-slate-500">بازه زمانی</p>
                          <p className="font-semibold text-slate-700 mt-1">
                            {fmtDisplayText(ui.startDate) + " تا " + fmtDisplayText(ui.endDate)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                        <span className={"table-chip " + ui.approvalChipClass}>
                          {ui.approvalChipLabel}
                        </span>
                        {renderTimingItemSummary({
                          total: ui.itemSummaryTotal,
                          pending: ui.itemSummaryPending,
                          correction: ui.itemSummaryCorrection,
                          approved: ui.itemSummaryApproved,
                          rejected: ui.itemSummaryRejected,
                          toneClass: ui.itemSummaryToneClass,
                        })}
                        <span className="text-xs text-slate-500">{fmtDate(tp.createdAt)}</span>
                      </div>

                      <div
                        className="mt-3"
                        onClick={function (e) {
                          if (e && e.stopPropagation) e.stopPropagation();
                        }}
                      >
                        {renderRequestActionButtons(tp, false, true)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )
      ) : (
        <EmptyState
          icon="schedule"
          title={
            activeTab === "inbox"
              ? "درخواستی در صندوق ورودی وجود ندارد"
              : activeTab === "draft"
                ? "پیش‌نویسی ذخیره نشده"
                : "درخواستی در صندوق خروجی ثبت نشده"
          }
          description={
            activeTab === "inbox"
              ? "درخواست‌های برگشت‌خورده برای اصلاح در این بخش می‌مانند."
              : activeTab === "draft"
                ? "برای تکمیل فرم و ارسال، یک پیش‌نویس را انتخاب و ویرایش کنید."
                : "برای شروع فرایند کارورزی، درخواست جدید مجوز دوره کاراموزی ثبت کنید."
          }
        />
      )}
    </div>
  );
}





