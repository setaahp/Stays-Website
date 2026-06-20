// ===================== TIMING PERMISSION CREATE PAGE (MANAGER) =====================
// Case-file based creation flow using the same form UI/details as TimingPermissionPage

function TimingPermissionCreatePage({ user }) {
  var currentUser = user || useStore(function (s) { return s.currentUser; });
  var users = useStore(function (s) { return s.users || []; }) || [];
  var timingPermissions = useStore(function (s) { return s.timingPermissions || []; }) || [];
  var uiState = useStore(function (s) { return s.uiState || {}; }) || {};
  var MAX_ITEMS = PermitFormSpecApi.getMaxItems();
  var TITLE_LIMITS = PermitFormSpecApi.getPermitFieldLimits("planTitle");
  var DESCRIPTION_LIMITS = PermitFormSpecApi.getPermitFieldLimits("description");
  var CASE_TITLE_LIMITS = PermitFormSpecApi.getCaseFieldLimits("caseTitle");
  var CASE_DESC_LIMITS = PermitFormSpecApi.getCaseFieldLimits("caseDescription");

  var _useSpecReady = React.useState(PermitFormSpecApi.isReady());
  var specReady = _useSpecReady[0];
  var setSpecReady = _useSpecReady[1];

  React.useEffect(function () {
    return PermitFormSpecApi.onReady(function () {
      setSpecReady(true);
    });
  }, []);

  // در حال حاضر دو سال تحصیلی را می‌خواهیم قابل انتخاب کنیم و دیفالت روی ۱۴۰۴-۱۴۰۵ باشد.
  var DEFAULT_ACADEMIC_YEAR_LABEL = "1404-1405";
  var ACADEMIC_YEAR_OPTIONS = [
    { value: "1404-1405", label: "۱۴۰۴-۱۴۰۵" },
    { value: "1405-1406", label: "۱۴۰۵-۱۴۰۶" },
  ];

  var initialForm = {
    id: "",
    periodType: "",
    locationScope: "",
    academicYear: DEFAULT_ACADEMIC_YEAR_LABEL,
    majorBranch: "",
    vocationalGroupKey: "",
    occupationalFieldKey: "",
    grade: "",
    major: "",
    planTitle: "",
    description: "",
    startDate: "",
    endDate: "",
    courseHours: "",
  };

  var _useForm = React.useState(initialForm);
  var form = _useForm[0];
  var setForm = _useForm[1];
  var _useErrors = React.useState({});
  var errors = _useErrors[0];
  var setErrors = _useErrors[1];
  var _useShowForm = React.useState(false);
  var showForm = _useShowForm[0];
  var setShowForm = _useShowForm[1];
  var _useEditingItemId = React.useState("");
  var editingItemId = _useEditingItemId[0];
  var setEditingItemId = _useEditingItemId[1];
  var _useCaseItems = React.useState([]);
  var caseItems = _useCaseItems[0];
  var setCaseItems = _useCaseItems[1];
  var _useEditingCaseId = React.useState("");
  var editingCaseId = _useEditingCaseId[0];
  var setEditingCaseId = _useEditingCaseId[1];
  var _useCaseTitle = React.useState("");
  var caseTitle = _useCaseTitle[0];
  var setCaseTitle = _useCaseTitle[1];
  var _useCaseDescription = React.useState("");
  var caseDescription = _useCaseDescription[0];
  var setCaseDescription = _useCaseDescription[1];

  var _useSchoolCapacity = React.useState(null);
  var schoolCapacity = _useSchoolCapacity[0];
  var setSchoolCapacity = _useSchoolCapacity[1];
  var _useCapacityLoading = React.useState(false);
  var capacityLoading = _useCapacityLoading[0];
  var setCapacityLoading = _useCapacityLoading[1];
  var _useCapacityError = React.useState("");
  var capacityError = _useCapacityError[0];
  var setCapacityError = _useCapacityError[1];

  function resolveSchoolScopeKey(user) {
    var u = user || {};
    return String(u.__iamNotation || u.path || u.id || "").trim();
  }

  var schoolScopeKey = resolveSchoolScopeKey(currentUser);

  function majorsByGradeHasOptions(mbg) {
    if (!mbg || typeof mbg !== "object") return false;
    return Object.keys(mbg).some(function (k) {
      return Array.isArray(mbg[k]) && mbg[k].length > 0;
    });
  }

  var sidaMajorsByGrade = React.useMemo(function () {
    if (!schoolCapacity || !majorsByGradeHasOptions(schoolCapacity.majorsByGrade)) {
      return null;
    }
    return schoolCapacity.majorsByGrade;
  }, [schoolCapacity]);

  var gradeOptions = React.useMemo(
    function () {
      if (!sidaMajorsByGrade) return [];
      return Object.keys(sidaMajorsByGrade)
        .filter(function (gradeKey) {
          return Array.isArray(sidaMajorsByGrade[gradeKey]) && sidaMajorsByGrade[gradeKey].length > 0;
        })
        .sort(function (a, b) { return Number(a) - Number(b); })
        .map(function (gradeKey) {
        var n = Number(gradeKey);
        var label =
          n === 11 ? "پایه یازدهم" :
          n === 12 ? "پایه دوازدهم" :
          ("پایه " + fa(gradeKey));
        return { value: gradeKey, label: label };
      });
    },
    [sidaMajorsByGrade],
  );

  function loadSchoolCapacity(periodType) {
    var pt = periodType || form.periodType || "during_year";
    setCapacityLoading(true);
    setCapacityError("");
    return fetchSchoolCapacityMajors({
      periodType: pt,
      academicYear: form.academicYear || DEFAULT_ACADEMIC_YEAR_LABEL,
      schoolScope: schoolScopeKey,
    })
      .then(function (data) {
        setSchoolCapacity(data);
        return data;
      })
      .catch(function (err) {
        setSchoolCapacity(null);
        setCapacityError(err && err.message ? err.message : "خطا در دریافت رشته‌های مدرسه");
        return null;
      })
      .finally(function () {
        setCapacityLoading(false);
      });
  }

  React.useEffect(
    function () {
      if (!showForm || !form.periodType) return;
      loadSchoolCapacity(form.periodType);
    },
    [showForm, form.periodType, form.academicYear, schoolScopeKey],
  );

  React.useEffect(
    function () {
      if (!schoolScopeKey) return;
      setSchoolCapacity(null);
      setCapacityError("");
      setCapacityLoading(false);
      setShowForm(false);
      setEditingItemId("");
      setForm(initialForm);
      setErrors({});
      setCaseItems([]);
      setEditingCaseId("");
      setCaseTitle("");
      setCaseDescription("");
    },
    [schoolScopeKey],
  );

  React.useEffect(
    function () {
      var ids = [];
      caseItems.forEach(function (it) {
        var m = String(it.major || "").trim();
        if (/^\d+$/.test(m)) ids.push(m);
      });
      if (form.major && /^\d+$/.test(String(form.major))) ids.push(String(form.major));
      if (!ids.length) return;
      fetchSidaMajorLabels(ids).catch(function () { /* optional */ });
    },
    [caseItems, form.major],
  );

  var enrichedMajorsForGrade = React.useMemo(
    function () {
      if (!form.grade || !schoolCapacity || !schoolCapacity.majorsByGrade) return [];
      return schoolCapacity.majorsByGrade[String(form.grade).trim()] || [];
    },
    [form.grade, schoolCapacity],
  );

  var vocationalGroupOptions = React.useMemo(
    function () {
      if (!form.grade || !schoolCapacity || !schoolCapacity.vocationalTreeByGrade) return [];
      var node = schoolCapacity.vocationalTreeByGrade[String(form.grade).trim()];
      return node && node.groups ? node.groups : [];
    },
    [form.grade, schoolCapacity],
  );

  var occupationalFieldOptions = React.useMemo(
    function () {
      if (!form.vocationalGroupKey || !form.grade || !schoolCapacity || !schoolCapacity.vocationalTreeByGrade) return [];
      var node = schoolCapacity.vocationalTreeByGrade[String(form.grade).trim()];
      if (!node || !node.fieldsByGroup) return [];
      return node.fieldsByGroup[form.vocationalGroupKey] || [];
    },
    [form.vocationalGroupKey, form.grade, schoolCapacity],
  );

  function resolveCatalogHours(majorId) {
    var key = String(majorId || "").trim();
    if (!key || !schoolCapacity || !schoolCapacity.catalogByMajorId) return 0;
    var catalog = schoolCapacity.catalogByMajorId[key];
    return catalog && catalog.internshipHours ? Number(catalog.internshipHours) : 0;
  }

  var majorOptions = React.useMemo(
    function () {
      if (!form.grade || !enrichedMajorsForGrade.length) return [];
      return enrichedMajorsForGrade
        .filter(function (row) {
          if (form.vocationalGroupKey && row.professionalGroupKey !== form.vocationalGroupKey) return false;
          if (form.occupationalFieldKey && row.occupationalFieldKey !== form.occupationalFieldKey) return false;
          return true;
        })
        .map(function (row) {
          var majorId = String(row.majorId || "").trim();
          var hours = Number(row.internshipHours || resolveCatalogHours(majorId) || 0);
          return {
            value: majorId,
            label: fa(
              row.label || (getSidaMajorLabel(majorId) + (hours ? " — " + String(hours) + " ساعت" : ""))
            ),
            internshipHours: hours,
          };
        });
    },
    [form.grade, form.vocationalGroupKey, form.occupationalFieldKey, enrichedMajorsForGrade, schoolCapacity],
  );

  function fa(value) {
    return Formatters.toPersianDigits(value);
  }
  function displayMajorLabel(major) {
    var m = String(major || "").trim();
    if (!m) return "";
    if (/^\d+$/.test(m)) return getSidaMajorLabel(m);
    return fa(m);
  }

  React.useEffect(
    function () {
      var draftId = uiState && uiState.timingPermissionCreateDraftId ? String(uiState.timingPermissionCreateDraftId) : "";
      var currentUserId = currentUser && currentUser.id ? String(currentUser.id) : "";
      if (!draftId || !currentUserId) return;
      var target = timingPermissions.find(function (tp) {
        return String(tp && tp.id) === draftId && String(tp.managerId || "") === currentUserId;
      });
      if (!target) return;
      var mappedItems = (Array.isArray(target.items) ? target.items : []).map(function (item, idx) {
        var permissionData = item && item.permissionData ? item.permissionData : {};
        var opPlan = permissionData.operationalPlan || {};
        var workflowState = (item && item.workflow && item.workflow.state) || item.state || "draft_stage_1";
        return {
          id: item.id || ("case_item_" + Date.now() + "_" + String(idx)),
          submitMode: target.status === "draft" ? "draft" : "submit",
          state: workflowState,
          currentStage: (item && item.workflow && item.workflow.currentStage) || item.currentStage || 1,
          isActive: item ? item.isActive !== false : true,
          isLocked: !!(item && (item.isLocked || (item.workflow && item.workflow.locked))),
          workflow: item && item.workflow ? Object.assign({}, item.workflow) : createItemWorkflow(1, workflowState),
          periodType: permissionData.periodType || target.periodType || "",
          locationScope: permissionData.locationScope || target.locationScope || "",
          academicYear: target.academicYear || DEFAULT_ACADEMIC_YEAR_LABEL,
          majorBranch: permissionData.majorBranch || target.majorBranch || "",
          vocationalGroupKey: permissionData.vocationalGroupKey || "",
          occupationalFieldKey: permissionData.occupationalFieldKey || "",
          grade: permissionData.grade ? String(permissionData.grade) : (target.grade ? String(target.grade) : ""),
          major: permissionData.major || target.major || "",
          courseHours: Number(permissionData.courseHours || target.courseHours || (opPlan && opPlan.totalHours) || 0),
          operationalPlan: {
            title: item && item.title ? item.title : (opPlan.title || ""),
            description: opPlan.description || "",
            startDate: opPlan.startDate || "",
            endDate: opPlan.endDate || "",
            totalHours: Number(permissionData.courseHours || target.courseHours || (opPlan && opPlan.totalHours) || 0),
          },
          managerContext: {
            id: target.managerId || "",
            name: target.managerName || "",
            school: target.school || "",
            province: target.province || "",
            region: target.region || "",
          },
          createdAt: item && item.updatedAt ? item.updatedAt : DateUtils.nowTimestamp(),
        };
      });
      setEditingCaseId(target.id || "");
      setCaseTitle(String(target.caseTitle || "").trim());
      setCaseDescription(String(target.caseDescription || "").trim());
      setCaseItems(mappedItems);
      var nextUiState = Object.assign({}, Store.get().uiState || {});
      delete nextUiState.timingPermissionCreateDraftId;
      Store.update(function () {
        return { uiState: nextUiState };
      });
      Store.persist("uiState", "update", nextUiState);
    },
    [uiState, timingPermissions, currentUser],
  );

  function resetForm() {
    setForm(initialForm);
    setErrors({});
  }

  function handleCloseForm() {
    setShowForm(false);
    setEditingItemId("");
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
    if (field === "grade") {
      updated.vocationalGroupKey = "";
      updated.occupationalFieldKey = "";
      updated.major = "";
      updated.courseHours = "";
      updated.majorBranch = "";
    }
    if (field === "vocationalGroupKey") {
      updated.occupationalFieldKey = "";
      updated.major = "";
      updated.courseHours = "";
      updated.majorBranch = "";
    }
    if (field === "occupationalFieldKey") {
      updated.major = "";
      updated.courseHours = "";
      updated.majorBranch = "";
    }
    if (field === "major") {
      var selected = majorOptions.find(function (opt) { return opt.value === value; });
      var catalogHours = selected ? Number(selected.internshipHours || 0) : resolveCatalogHours(value);
      updated.courseHours = catalogHours > 0 ? String(catalogHours) : "";
      var catalog = schoolCapacity && schoolCapacity.catalogByMajorId ? schoolCapacity.catalogByMajorId[String(value || "")] : null;
      updated.majorBranch = catalog && catalog.professionalGroupLabel ? catalog.professionalGroupLabel : (getSidaMajorBranch(value) || "");
    }
    if (field === "periodType") {
      updated.vocationalGroupKey = "";
      updated.occupationalFieldKey = "";
      updated.major = "";
      updated.grade = "";
      updated.majorBranch = "";
      updated.courseHours = "";
    }
    if (field === "academicYear") {
      updated.vocationalGroupKey = "";
      updated.occupationalFieldKey = "";
      updated.major = "";
      updated.grade = "";
      updated.majorBranch = "";
      updated.courseHours = "";
    }
    setForm(updated);

    if (
      errors[field] ||
      (field === "major" && errors.courseHours) ||
      (field === "startDate" && errors.endDate)
    ) {
      var nextErrors = Object.assign({}, errors);
      delete nextErrors[field];
      if (field === "major") delete nextErrors.courseHours;
      if (field === "startDate") delete nextErrors.endDate;
      if (field === "grade") {
        delete nextErrors.vocationalGroupKey;
        delete nextErrors.occupationalFieldKey;
        delete nextErrors.major;
        delete nextErrors.courseHours;
      }
      if (field === "vocationalGroupKey") {
        delete nextErrors.occupationalFieldKey;
        delete nextErrors.major;
        delete nextErrors.courseHours;
      }
      if (field === "occupationalFieldKey") {
        delete nextErrors.major;
        delete nextErrors.courseHours;
      }
      setErrors(nextErrors);
    }
  }

  function getPermissionTimeLabel(data) {
    var startDate = data && data.startDate ? data.startDate : "";
    var endDate = data && data.endDate ? data.endDate : "";
    var dateLabel = startDate && endDate ? startDate + " تا " + endDate : startDate || endDate || "هنوز تعیین نشده";
    return { dateLabel: fa(dateLabel) };
  }

  function getApprovalMode(periodType, locationScope) {
    return periodType === "summer" && locationScope === "outside_school" ? "direct" : "approval";
  }

  function isDescriptionRequired(periodType, locationScope) {
    return getApprovalMode(periodType, locationScope) !== "direct";
  }

  function validateForm() {
    return PermitFormSpecApi.validatePermitItem(form, {
      descriptionRequired: isDescriptionRequired(form.periodType, form.locationScope),
      sidaMajorsByGrade: sidaMajorsByGrade,
      capacityLoading: capacityLoading,
      capacityError: capacityError,
    });
  }

  function createItemWorkflow(stage, state) {
    var currentStage = Number(stage || 1);
    if (!Number.isFinite(currentStage) || currentStage < 1) currentStage = 1;
    if (currentStage > 3) currentStage = 3;
    var resolvedState = state || ("pending_stage_" + String(currentStage));
    var stageDecisions = {
      "1": { status: "waiting", viewedAt: null, decidedAt: null, comment: "" },
      "2": { status: "waiting", viewedAt: null, decidedAt: null, comment: "" },
      "3": { status: "waiting", viewedAt: null, decidedAt: null, comment: "" },
    };
    if (resolvedState === "draft_stage_1") {
      stageDecisions["1"].status = "draft";
    } else if (resolvedState.indexOf("pending_stage_") === 0) {
      stageDecisions[String(currentStage)].status = "pending";
    } else if (resolvedState.indexOf("needs_correction_stage_") === 0) {
      stageDecisions[String(currentStage)].status = "needs_correction";
    } else if (resolvedState.indexOf("approved_stage_") === 0) {
      stageDecisions[String(currentStage)].status = "approved";
    } else if (resolvedState === "approved_final") {
      stageDecisions["1"].status = "approved";
      stageDecisions["2"].status = "approved";
      stageDecisions["3"].status = "approved";
    } else if (resolvedState === "rejected_at_any_stage") {
      stageDecisions[String(currentStage)].status = "rejected";
    }
    return {
      currentStage: currentStage,
      state: resolvedState,
      locked: resolvedState === "approved_final" || resolvedState === "rejected_at_any_stage",
      finalDecision: resolvedState === "approved_final" ? "approved" : (resolvedState === "rejected_at_any_stage" ? "rejected" : null),
      lastActionAt: null,
      lastActionBy: null,
      stageDecisions: stageDecisions,
      history: [],
    };
  }

  function getCaseItemState(item) {
    if (!item) return "";
    if (item.workflow && item.workflow.state) return String(item.workflow.state);
    return String(item.state || "");
  }

  function handleAddPermissionToCase(mode) {
    if (caseItems.length >= MAX_ITEMS) {
      Actions.showToast("حداکثر " + fa(MAX_ITEMS) + " مجوز در هر پرونده قابل ثبت است", "error");
      return;
    }
    if (mode !== "draft") {
      var nextErrors = validateForm();
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        Actions.showToast("لطفا خطاهای فرم را برطرف کنید", "error");
        return;
      }
    }
    var workflow = createItemWorkflow(
      1,
      mode === "draft" ? "draft_stage_1" : "pending_stage_1",
    );
    var item = {
      id: editingItemId || ("case_item_" + Date.now()),
      submitMode: mode === "draft" ? "draft" : "submit",
      state: workflow.state,
      currentStage: workflow.currentStage,
      isActive: mode === "draft" ? true : true,
      isLocked: !!workflow.locked,
      workflow: workflow,
      periodType: form.periodType,
      locationScope: form.locationScope,
      academicYear: form.academicYear || DEFAULT_ACADEMIC_YEAR_LABEL,
      majorBranch: form.majorBranch,
      vocationalGroupKey: form.vocationalGroupKey,
      occupationalFieldKey: form.occupationalFieldKey,
      grade: form.grade,
      major: form.major,
      courseHours: Number(form.courseHours),
      operationalPlan: {
        title: String(form.planTitle || "").trim(),
        description: String(form.description || "").trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        totalHours: Number(form.courseHours),
      },
      managerContext: {
        id: currentUser && currentUser.id ? currentUser.id : "",
        name: currentUser && currentUser.name ? currentUser.name : "",
        school: currentUser && currentUser.school ? currentUser.school : "",
        province: currentUser && currentUser.province ? currentUser.province : "",
        region: currentUser && currentUser.region ? currentUser.region : "",
      },
      createdAt: DateUtils.nowTimestamp(),
    };
    setCaseItems(function (prev) {
      if (editingItemId) {
        return prev.map(function (old) {
          return String(old.id) === String(editingItemId) ? Object.assign({}, old, item) : old;
        });
      }
      return prev.concat([item]);
    });
    handleCloseForm();
  }
  function buildCaseItemTitle(item) {
    var operationalTitle = item && item.operationalPlan && item.operationalPlan.title ? String(item.operationalPlan.title).trim() : "";
    if (operationalTitle) return operationalTitle;
    var periodLabel = PermitFormSpecApi.getPermitOptionLabel("periodType", item.periodType, PERIOD_TYPES);
    return [
      displayMajorLabel(item.major) || "رشته نامشخص",
      item.grade ? ("پایه " + fa(item.grade)) : "",
      periodLabel || "",
    ].filter(Boolean).join(" - ");
  }

  /** فیلدهای تخصصی هر مجوز باید روی خود آیتم باشند؛ فقط permissionData برای UI legacy کافی نیست. */
  function mapCaseItemForApiPayload(item, extras) {
    var base = {
      id: item.id,
      title: buildCaseItemTitle(item),
      periodType: item.periodType,
      locationScope: item.locationScope,
      academicYear: item.academicYear,
      majorBranch: item.majorBranch,
      vocationalGroupKey: item.vocationalGroupKey,
      occupationalFieldKey: item.occupationalFieldKey,
      grade: item.grade,
      major: item.major,
      courseHours: item.courseHours,
      operationalPlan: Object.assign({}, item.operationalPlan || {}),
      managerContext: Object.assign({}, item.managerContext || {}),
      permissionData: {
        periodType: item.periodType,
        locationScope: item.locationScope,
        majorBranch: item.majorBranch,
        vocationalGroupKey: item.vocationalGroupKey,
        occupationalFieldKey: item.occupationalFieldKey,
        grade: item.grade,
        major: item.major,
        courseHours: item.courseHours,
        operationalPlan: Object.assign({}, item.operationalPlan || {}),
        managerContext: Object.assign({}, item.managerContext || {}),
      },
    };
    return Object.assign(base, extras || {});
  }
  function handleSubmitCaseFile() {
    var currentUserId = currentUser && currentUser.id ? currentUser.id : "";
    if (!currentUserId) {
      Actions.showToast("اطلاعات کاربر بارگذاری نشده است", "error");
      return;
    }
    if (!caseItems.length) {
      Actions.showToast("پرونده خالی است. ابتدا حداقل یک مجوز ثبت کنید", "error");
      return;
    }
    var hasDraftItem = caseItems.some(function (item) {
      return String(item.submitMode || "") === "draft";
    });
    if (hasDraftItem) {
      Actions.showToast("تا زمانی که آیتم پیش‌نویس دارید، ارسال پرونده ممکن نیست", "error");
      return;
    }

    var trimmedCaseTitle = String(caseTitle || "").trim();
    var trimmedCaseDescription = String(caseDescription || "").trim();
    var caseMessages = PermitFormSpecApi.caseSubmitMessages({
      caseTitle: trimmedCaseTitle,
      caseDescription: trimmedCaseDescription,
    });
    if (caseMessages.length) {
      Actions.showToast(caseMessages[0], "error");
      return;
    }

    var seed = caseItems[0];
    var payload = {
      id: editingCaseId || undefined,
      submitMode: "submit",
      managerId: currentUserId,
      managerName: currentUser.name,
      caseTitle: trimmedCaseTitle,
      caseDescription: trimmedCaseDescription,
      school: currentUser.school,
      region: currentUser.region,
      province: currentUser.province,
      periodType: seed.periodType,
      locationScope: seed.locationScope,
      academicYear: seed.academicYear || form.academicYear || DEFAULT_ACADEMIC_YEAR_LABEL,
      majorBranch: seed.majorBranch,
      grade: seed.grade,
      major: seed.major,
      courseHours: Number(seed.courseHours || (seed.operationalPlan && seed.operationalPlan.totalHours) || 0),
      operationalPlan: Object.assign({}, seed.operationalPlan || {}),
      items: caseItems.map(function (item) {
        var itemState = String(item.state || (item.workflow && item.workflow.state) || "draft_stage_1");
        var isNewOrReturned = itemState === "draft_stage_1" || itemState === "needs_manager_correction";
        var newState = isNewOrReturned ? "pending_stage_1" : itemState;
        var newWorkflow = isNewOrReturned ? createItemWorkflow(1, "pending_stage_1") : (item.workflow || createItemWorkflow(1, newState));
        return mapCaseItemForApiPayload(item, {
          currentStage: isNewOrReturned ? 1 : (item.currentStage || 1),
          state: newState,
          isActive: true,
          isLocked: isNewOrReturned ? false : !!(item.isLocked || (item.workflow && item.workflow.locked)),
          workflow: newWorkflow,
          lastDecision: isNewOrReturned ? "" : (item.lastDecision || ""),
          expertNote: isNewOrReturned ? "" : (item.expertNote || ""),
          updatedAt: DateUtils.nowTimestamp(),
        });
      }),
    };



  var saved = Actions.submitTimingPermission(payload, currentUserId);
    if (!saved) return;
    if (editingCaseId) {
      Actions.navigate("timing-permission");
    }
  }
  function handleSaveCaseFileDraft() {
    var currentUserId = currentUser && currentUser.id ? currentUser.id : "";
    if (!currentUserId) {
      Actions.showToast("اطلاعات کاربر بارگذاری نشده است", "error");
      return;
    }
    if (!caseItems.length) {
      Actions.showToast("برای ذخیره پیش‌نویس، ابتدا حداقل یک مجوز اضافه کنید", "error");
      return;
    }
    var trimmedCaseTitle = String(caseTitle || "").trim();
    var trimmedCaseDescription = String(caseDescription || "").trim();
    if (!trimmedCaseTitle) trimmedCaseTitle = "پرونده مجوز " + DateUtils.today();
    var nextItems = caseItems.map(function (item) {
      var nextWorkflow = createItemWorkflow(1, "draft_stage_1");
      return Object.assign({}, item, {
        submitMode: "draft",
        state: nextWorkflow.state,
        currentStage: nextWorkflow.currentStage,
        isLocked: false,
        workflow: nextWorkflow,
      });
    });
    var seed = nextItems[0];
    var payload = {
      id: editingCaseId || undefined,
      submitMode: "draft",
      managerId: currentUserId,
      managerName: currentUser.name,
      caseTitle: trimmedCaseTitle,
      caseDescription: trimmedCaseDescription,
      school: currentUser.school,
      region: currentUser.region,
      province: currentUser.province,
      periodType: seed.periodType,
      locationScope: seed.locationScope,
      academicYear: seed.academicYear || form.academicYear || DEFAULT_ACADEMIC_YEAR_LABEL,
      majorBranch: seed.majorBranch,
      grade: seed.grade,
      major: seed.major,
      courseHours: Number(seed.courseHours || (seed.operationalPlan && seed.operationalPlan.totalHours) || 0),
      operationalPlan: Object.assign({}, seed.operationalPlan || {}),
      items: nextItems.map(function (item) {
        return mapCaseItemForApiPayload(item, {
          currentStage: 1,
          state: "draft_stage_1",
          isActive: true,
          isLocked: false,
          workflow: createItemWorkflow(1, "draft_stage_1"),
          lastDecision: "",
          expertNote: "",
          updatedAt: DateUtils.nowTimestamp(),
        });
      }),
    };
    var saved = Actions.submitTimingPermission(payload, currentUserId);
    if (!saved) return;
    setCaseItems(nextItems);
    var nextUiState = Object.assign({}, Store.get().uiState || {}, {
      timingPermissionActiveTab: "draft",
    });
    Store.update(function () {
      return { uiState: nextUiState };
    });
    Store.persist("uiState", "update", nextUiState);
    Actions.navigate("timing-permission");
  }

  function handleCancelCaseFile() {
    if (caseItems.length) {
      handleSaveCaseFileDraft();
      return;
    }
    Actions.navigate("timing-permission");
  }
  function handleEditCaseItem(item) {
    if (!item) return;
    var catalog = schoolCapacity && schoolCapacity.catalogByMajorId ? schoolCapacity.catalogByMajorId[String(item.major || "")] : null;
    setEditingItemId(String(item.id || ""));
    setForm({
      id: item.id || "",
      periodType: item.periodType || "",
      locationScope: item.locationScope || "",
      academicYear: item.academicYear || DEFAULT_ACADEMIC_YEAR_LABEL,
      majorBranch: item.majorBranch || (catalog && catalog.professionalGroupLabel) || "",
      vocationalGroupKey: item.vocationalGroupKey || (catalog && catalog.professionalGroupKey) || "",
      occupationalFieldKey: item.occupationalFieldKey || (catalog && catalog.occupationalFieldKey) || "",
      grade: item.grade ? String(item.grade) : "",
      major: item.major || "",
      planTitle: item.operationalPlan && item.operationalPlan.title ? item.operationalPlan.title : "",
      description: item.operationalPlan && item.operationalPlan.description ? item.operationalPlan.description : "",
      startDate: item.operationalPlan && item.operationalPlan.startDate ? item.operationalPlan.startDate : "",
      endDate: item.operationalPlan && item.operationalPlan.endDate ? item.operationalPlan.endDate : "",
      courseHours: item.courseHours ? String(item.courseHours) : "",
    });
    setErrors({});
    setShowForm(true);
  }
  function handleRemoveCaseItem(itemId) {
    setCaseItems(function (prev) {
      return prev.filter(function (item) {
        return String(item.id) !== String(itemId);
      });
    });
  }
  function isArchivedItem(item) {
    var state = getCaseItemState(item);
    return state === "rejected_at_any_stage" || state === "cancelled_by_manager";
  }
  function isEditableItem(item) {
    if (!item) return false;
    var state = getCaseItemState(item);
    var locked = !!((item.workflow && item.workflow.locked) || item.isLocked);
    return !locked && (String(item.submitMode || "") === "draft" || state.indexOf("needs_correction_stage_") === 0 || state === "needs_manager_correction" || state === "pending_stage_1" || state === "draft_stage_1");
  }
  function getItemStatusMeta(item) {
    var state = getCaseItemState(item);
    if (String(item && item.submitMode || "") === "draft" || state === "draft_stage_1") {
      return { label: "پیش‌نویس", className: "bg-amber-100 text-amber-800" };
    }
    if (state === "approved_final" || state.indexOf("approved_stage_") === 0) {
      return { label: "تاییدشده/قفل", className: "bg-emerald-100 text-emerald-800" };
    }
    if (state.indexOf("needs_correction_stage_") === 0) {
      return { label: "نیازمند اصلاح", className: "bg-blue-100 text-blue-800" };
    }
    if (state === "needs_manager_correction") {
      return { label: "بازگشت برای اصلاح مدیر", className: "bg-orange-100 text-orange-800" };
    }
    if (state === "rejected_at_any_stage") {
      return { label: "ردشده", className: "bg-red-100 text-red-800" };
    }
    if (state === "cancelled_by_manager") {
      return { label: "لغوشده", className: "bg-slate-200 text-slate-700" };
    }
    return { label: "آماده ارسال پرونده", className: "bg-emerald-100 text-emerald-800" };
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
      <p className={"mt-1.5 text-xs leading-5 " + (errors[field] ? "text-red-600" : "text-slate-500")}>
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
                onChange={function () { handleFieldChange(field, option.value); }}
                className="mt-1 h-4 w-4 accent-cyan-600"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className={"inline-flex h-9 w-9 items-center justify-center rounded-xl " + (checked ? "bg-cyan-100 text-cyan-700" : "bg-slate-100 text-slate-500")}>
                    <span className="material-symbols-outlined text-lg leading-none">{icon || "radio_button_checked"}</span>
                  </span>
                  <span className="text-sm font-semibold text-slate-800">{option.label}</span>
                </div>
                {option.hint && <p className="mt-2 pr-11 text-xs leading-5 text-slate-500">{option.hint}</p>}
              </div>
            </label>
          );
        })}
      </div>
    );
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

  var approvalHint = getApprovalHint();
  var planTitleLength = String(form.planTitle || "").trim().length;
  var descriptionLength = String(form.description || "").trim().length;
  var descriptionRequiredByMode = isDescriptionRequired(form.periodType, form.locationScope);
  var permissionTimeLabel = getPermissionTimeLabel(form);

  return (
    <div className="space-y-4">
      <div className="internship-guides-embed-root w-full" />
      <section className="relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 shadow-sm">
        <div className="relative flex flex-col items-start gap-2">
          <button
            onClick={handleCancelCaseFile}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <span className="material-symbols-outlined text-sm leading-none">arrow_forward</span>
            بازگشت
          </button>
          <h2 className="w-full text-right text-base md:text-lg font-bold text-slate-900">ایجاد پرونده مجوز</h2>
        </div>
        <p className="mt-2 text-xs md:text-sm text-slate-600 leading-6">
          در این صفحه می‌توانید برای مدرسه خود پرونده مجوز دوره کارآموزی ایجاد کنید، برای هر آیتم عنوان و توضیحات دقیق ثبت کنید و سپس پرونده را یک‌جا ارسال کنید.
        </p>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p className="text-[11px] text-slate-500">مدیر ثبت‌کننده</p>
            <p className="text-sm font-semibold text-slate-800">{currentUser ? currentUser.name : "-"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p className="text-[11px] text-slate-500">مدرسه</p>
            <p className="text-sm font-semibold text-slate-800">{currentUser ? currentUser.school : "-"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p className="text-[11px] text-slate-500">استان / منطقه</p>
            <p className="text-sm font-semibold text-slate-800">{currentUser ? ((currentUser.province || "-") + " - " + (currentUser.region || "-")) : "-"}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-4 flex flex-col gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">{PermitFormSpecApi.getCaseFieldLabel("caseTitle", "عنوان پرونده")}</label>
            <input
              type="text"
              value={caseTitle}
              onChange={function (e) { setCaseTitle(e.target.value.slice(0, CASE_TITLE_LIMITS.max || 120)); }}
              placeholder={PermitFormSpecApi.getCaseFieldPlaceholder("caseTitle", "مثال: پرونده مجوز کارآموزی پایه یازدهم")}
              className="w-full rounded-2xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">{PermitFormSpecApi.getCaseFieldLabel("caseDescription", "توضیحات پرونده")}</label>
            <textarea
              value={caseDescription}
              onChange={function (e) { setCaseDescription(e.target.value.slice(0, CASE_DESC_LIMITS.max || 500)); }}
              placeholder={PermitFormSpecApi.getCaseFieldPlaceholder("caseDescription", "شرح کلی پرونده و نکات مهم همه مجوزها")}
              rows={2}
              className="w-full rounded-2xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div className="text-sm font-bold text-slate-800">مجوزهای پرونده</div>
          <span className="text-xs text-slate-500">{fa(caseItems.length)} از {fa(MAX_ITEMS)}</span>
        </div>
        <div className="mt-4 table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>ردیف</th>
                <th className="table-col-title">عنوان برنامه</th>
                <th>نوع دوره</th>
                <th>محل اجرا</th>
                <th>رشته / پایه</th>
                <th>زمان‌بندی</th>
                <th>ساعت دوره</th>
                <th>وضعیت</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {caseItems.filter(function (it) { return !isArchivedItem(it); }).length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-5 text-center text-xs text-slate-500">
                    هنوز مجوزی به پرونده اضافه نشده است.
                  </td>
                </tr>
              ) : (
                caseItems.filter(function (it) { return !isArchivedItem(it); }).map(function (item, idx) {
                  var periodLabel = PermitFormSpecApi.getPermitOptionLabel("periodType", item.periodType, PERIOD_TYPES);
                  var locationLabel = PermitFormSpecApi.getPermitOptionLabel("locationScope", item.locationScope, LOCATION_SCOPES);
                  var itemStatus = getItemStatusMeta(item);
                  var editable = isEditableItem(item);
                  var planTitle = item.operationalPlan && item.operationalPlan.title ? item.operationalPlan.title : "بدون عنوان";
                  var planTitleClip = Formatters.truncateForTableCell(planTitle, 40);
                  var startDate = item.operationalPlan && item.operationalPlan.startDate ? item.operationalPlan.startDate : "-";
                  var endDate = item.operationalPlan && item.operationalPlan.endDate ? item.operationalPlan.endDate : "-";
                  var dateRange = startDate !== "-" || endDate !== "-" ? (startDate + " تا " + endDate) : "-";
                  var hours = item.courseHours || (item.operationalPlan && item.operationalPlan.totalHours) || "-";
                  return (
                    <tr key={item.id}>
                      <td className="table-cell-muted">{fa(idx + 1)}</td>
                      <td className="table-col-title">
                        <div
                          className={"table-cell-title" + (planTitleClip.truncated ? " table-cell-title--tooltip" : "")}
                          data-tooltip={planTitleClip.truncated ? planTitleClip.full : undefined}
                          title={planTitleClip.truncated ? planTitleClip.full : undefined}
                        >
                          {planTitleClip.display}
                        </div>
                      </td>
                      <td className="table-cell-muted">{periodLabel || "-"}</td>
                      <td className="table-cell-muted">{locationLabel || "-"}</td>
                      <td className="table-cell-muted">
                        {(displayMajorLabel(item.major) || "—") + " / " + (item.grade ? ("پایه " + fa(item.grade)) : "—")}
                      </td>
                      <td className="table-cell-muted">{fa(dateRange)}</td>
                      <td className="table-cell-muted">
                        {hours === "-" ? "—" : fa(hours) + " ساعت"}
                      </td>
                      <td>
                        <span className={"table-chip " + itemStatus.className}>
                          {itemStatus.label}
                        </span>
                      </td>
                      <td>
                        <div className="table-cell-actions">
                          {editable ? (
                            <button
                              type="button"
                              onClick={function () { handleEditCaseItem(item); }}
                              className="border border-blue-200 bg-blue-50 font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              ویرایش
                            </button>
                          ) : (
                            <span className="table-chip border border-slate-200 bg-slate-50 text-slate-500">
                              قفل
                            </span>
                          )}
                          {editable ? (
                            <button
                              type="button"
                              onClick={function () { handleRemoveCaseItem(item.id); }}
                              className="border border-red-200 bg-red-50 font-semibold text-red-700 hover:bg-red-100"
                            >
                              حذف
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {caseItems.some(function (it) { return isArchivedItem(it); }) ? (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs font-bold text-slate-700 mb-2">سوابق آرشیوی</div>
            <div className="space-y-2">
              {caseItems.filter(function (it) { return isArchivedItem(it); }).map(function (item) {
                var itemStatus = getItemStatusMeta(item);
                return (
                  <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                    <div className="text-sm text-slate-700">
                      {(displayMajorLabel(item.major) || "—") + " / " + (item.grade ? ("پایه " + fa(item.grade)) : "—")}
                    </div>
                    <span className={"inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold " + itemStatus.className}>{itemStatus.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
        <div className="mt-4 flex justify-center">
          <button
            onClick={function () {
              if (caseItems.length >= MAX_ITEMS) {
                Actions.showToast("حداکثر " + fa(MAX_ITEMS) + " مجوز در هر پرونده قابل ثبت است", "error");
                return;
              }
              setEditingItemId("");
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--primary)] bg-[var(--primary)] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-95"
          >
            <span className="material-symbols-outlined text-[15px] leading-none">add</span>
            افزودن مجوز
          </button>
        </div>
        <div className="mt-4 flex items-center justify-start gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleSubmitCaseFile}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            ارسال پرونده
          </button>
          <button
            type="button"
            onClick={handleSaveCaseFileDraft}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
          >
            ذخیره پیش‌نویس
          </button>
          <button
            type="button"
            onClick={handleCancelCaseFile}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            انصراف
          </button>
        </div>
      </section>

      <Modal
        open={showForm}
        onClose={handleCloseForm}
        closeOnBackdrop={false}
        closeOnEscape={false}
        showCloseButton={false}
        title={editingItemId ? "ویرایش درخواست مجوز دوره کاراموزی" : "فرم درخواست مجوز دوره کاراموزی"}
        size="xl"
        footer={
          <div className="w-full flex items-center justify-end gap-2">
            <button onClick={handleCloseForm} className="px-4 py-2 text-sm border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors">انصراف</button>
            <button onClick={function () { handleAddPermissionToCase("draft"); }} className="px-4 py-2 text-sm border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors">ذخیره پیش‌نویس</button>
            <button onClick={function () { handleAddPermissionToCase("submit"); }} className="px-4 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors">ثبت مجوز</button>
          </div>
        }
      >
        <div className="space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(135deg,#ecfeff_0%,#f8fafc_55%,#eff6ff_100%)] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-500 mb-1">مدرسه</p>
              <p className="text-sm font-semibold text-slate-800">{currentUser ? currentUser.school : "-"}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-500 mb-1">استان / منطقه</p>
              <p className="text-sm font-semibold text-slate-800">{currentUser ? (currentUser.province || "-") + " - " + (currentUser.region || "-") : "-"}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-500 mb-1">مدیر ثبت‌کننده</p>
              <p className="text-sm font-semibold text-slate-800">{currentUser ? currentUser.name : "-"}</p>
            </div>
          </div>

          <div className={"rounded-3xl border px-5 py-4 " + (approvalHint.tone === "emerald" ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50")}>
            <div className="flex items-start gap-3">
              <span className={"inline-flex h-11 w-11 items-center justify-center rounded-2xl " + (approvalHint.tone === "emerald" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700")}>
                <span className="material-symbols-outlined text-xl leading-none">{approvalHint.icon}</span>
              </span>
              <div>
                <h4 className={"text-sm font-bold " + (approvalHint.tone === "emerald" ? "text-emerald-900" : "text-amber-900")}>{approvalHint.title}</h4>
                <p className={"text-xs leading-6 mt-1 " + (approvalHint.tone === "emerald" ? "text-emerald-800" : "text-amber-800")}>{approvalHint.text}</p>
              </div>
            </div>
          </div>

          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700">
                <span className="material-symbols-outlined text-xl leading-none">info</span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-800">اطلاعات پایه دوره</h3>
                <p className="text-xs text-slate-500 mt-1">مشخصات اصلی دوره را ثبت کنید تا مسیر بررسی و ساعات استاندارد مشخص شود.</p>
              </div>
            </div>
            <div className="p-5 space-y-4 overflow-visible">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">{PermitFormSpecApi.getPermitFieldLabel("periodType", "نوع دوره")}</label>
                {renderChoiceCards("periodType", PermitFormSpecApi.getPeriodTypeOptions(), "calendar_month")}
                {renderFieldHint("periodType", "یکی از دو نوع دوره را انتخاب کنید.")}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">{PermitFormSpecApi.getPermitFieldLabel("locationScope", "محل اجرا")}</label>
                {renderChoiceCards("locationScope", PermitFormSpecApi.getLocationScopeOptions(), "location_on")}
                {renderFieldHint("locationScope", "برای دو گزینه محل اجرا از کارت‌های انتخابی استفاده کنید.")}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{PermitFormSpecApi.getPermitFieldLabel("academicYear", "سال تحصیلی")}</label>
                  <select
                    value={form.academicYear}
                    onChange={function (e) { handleFieldChange("academicYear", e.target.value); }}
                    className={getFieldClass("academicYear")}
                    disabled={!form.periodType || capacityLoading}
                  >
                    {ACADEMIC_YEAR_OPTIONS.map(function (item) {
                      return <option key={item.value} value={item.value}>{item.label}</option>;
                    })}
                  </select>
                  {renderFieldHint("academicYear", PermitFormSpecApi.getPermitFieldHelp("academicYear", "سال تحصیلی قابل انتخاب است. با تغییر آن، رشته‌های مدرسه دوباره از سیدا بارگذاری می‌شود."))}
                </div>
                <div className="md:col-span-2 xl:col-span-3 rounded-2xl border border-cyan-100 bg-cyan-50/60 px-3 py-2 text-xs text-cyan-900">
                  {!form.periodType
                    ? "پس از انتخاب نوع دوره، رشته‌های مدرسه از سیدا بارگذاری می‌شود."
                    : capacityLoading
                      ? "در حال دریافت رشته‌های مدرسه از سیدا…"
                      : capacityError
                        ? capacityError
                        : !sidaMajorsByGrade
                          ? "برای این نوع دوره در سیدا ظرفیت ثبت نشده است."
                          : schoolCapacity && schoolCapacity.capacitySource === "sida_summer_from_during_year"
                            ? "پایه‌ها از ظرفیت ضمن‌سال بارگذاری شد (سیدا برای تابستان رشته جدا ثبت نکرده است)."
                            : "ابتدا پایه را انتخاب کنید؛ سپس رشته‌های همان پایه قابل انتخاب است."}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{PermitFormSpecApi.getPermitFieldLabel("grade", "پایه")}</label>
                  <select
                    value={form.grade}
                    onChange={function (e) { handleFieldChange("grade", e.target.value); }}
                    className={getFieldClass("grade")}
                    disabled={!form.periodType || capacityLoading || !sidaMajorsByGrade}
                  >
                    <option value="">
                      {!form.periodType
                        ? "ابتدا نوع دوره را انتخاب کنید"
                        : capacityLoading
                          ? "در حال بارگذاری…"
                          : "پایه را انتخاب کنید"}
                    </option>
                    {gradeOptions.map(function (item) { return <option key={item.value} value={item.value}>{item.label}</option>; })}
                  </select>
                  {renderFieldHint("grade", "فقط پایه‌هایی که برای مدرسه و سال تحصیلی انتخاب‌شده در سیدا ثبت شده‌اند نمایش داده می‌شوند.")}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">گروه حرفه‌ای و شغلی</label>
                  <select
                    value={form.vocationalGroupKey}
                    onChange={function (e) { handleFieldChange("vocationalGroupKey", e.target.value); }}
                    className={getFieldClass("vocationalGroupKey")}
                    disabled={!form.grade || capacityLoading || !vocationalGroupOptions.length}
                  >
                    <option value="">
                      {form.grade ? (vocationalGroupOptions.length ? "گروه را انتخاب کنید" : "گروهی برای این پایه یافت نشد") : "ابتدا پایه را انتخاب کنید"}
                    </option>
                    {vocationalGroupOptions.map(function (item) { return <option key={item.key} value={item.key}>{fa(item.label)}</option>; })}
                  </select>
                  {renderFieldHint("vocationalGroupKey", "بر اساس رشته‌های موجود مدرسه در سیدا و جدول ساعت کارورزی نمایش داده می‌شود.")}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">رشته شغلی</label>
                  <select
                    value={form.occupationalFieldKey}
                    onChange={function (e) { handleFieldChange("occupationalFieldKey", e.target.value); }}
                    className={getFieldClass("occupationalFieldKey")}
                    disabled={!form.vocationalGroupKey || capacityLoading || !occupationalFieldOptions.length}
                  >
                    <option value="">
                      {form.vocationalGroupKey ? (occupationalFieldOptions.length ? "رشته شغلی را انتخاب کنید" : "رشته شغلی برای این گروه یافت نشد") : "ابتدا گروه را انتخاب کنید"}
                    </option>
                    {occupationalFieldOptions.map(function (item) { return <option key={item.key} value={item.key}>{fa(item.label)}</option>; })}
                  </select>
                  {renderFieldHint("occupationalFieldKey", "پس از انتخاب رشته شغلی، لیست رشته‌ها فیلتر می‌شود.")}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{PermitFormSpecApi.getPermitFieldLabel("major", "رشته")}</label>
                  <select
                    value={form.major}
                    onChange={function (e) { handleFieldChange("major", e.target.value); }}
                    className={getFieldClass("major")}
                    disabled={!form.occupationalFieldKey || capacityLoading || !sidaMajorsByGrade}
                  >
                    <option value="">
                      {form.occupationalFieldKey ? (majorOptions.length ? "رشته را انتخاب کنید" : "برای این رشته شغلی موردی در مدرسه ثبت نشده") : "ابتدا رشته شغلی را انتخاب کنید"}
                    </option>
                    {majorOptions.map(function (item) { return <option key={item.value} value={item.value}>{item.label}</option>; })}
                  </select>
                  {renderFieldHint("major", "پس از انتخاب پایه، رشته‌های همان پایه از سیدا نمایش داده می‌شوند.")}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{PermitFormSpecApi.getPermitFieldLabel("courseHours", "ساعت")}</label>
                  <input type="text" value={form.courseHours ? fa(form.courseHours) + " ساعت" : ""} readOnly placeholder={PermitFormSpecApi.getPermitFieldPlaceholder("courseHours", "با انتخاب رشته، ساعت استاندارد نمایش داده می‌شود")} className={getFieldClass("courseHours") + " bg-white"} />
                  {renderFieldHint("courseHours", PermitFormSpecApi.getPermitFieldHelp("courseHours", "این مقدار به صورت خودکار از اطلاعات استاندارد رشته پر می‌شود."))}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <span className="material-symbols-outlined text-xl leading-none">schedule</span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-800">زمانبندی دوره</h3>
                <p className="text-xs text-slate-500 mt-1">
                  بازه اجرای دوره را کنترل و ثبت کنید.
                </p>
              </div>
            </div>
            <div className="p-5 space-y-4 overflow-visible">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start overflow-visible">
                <DateInput label={PermitFormSpecApi.getPermitFieldLabel("startDate", "تاریخ شروع")} name="startDate" value={form.startDate} onChange={function (v) { handleFieldChange("startDate", v); }} placeholder={PermitFormSpecApi.getPermitFieldPlaceholder("startDate", "۱۴۰۴/۰۱/۰۱")} inputClassName={getFieldClass("startDate")} error={errors.startDate} hint={PermitFormSpecApi.getPermitFieldHelp("startDate", "فرمت مجاز: ۱۴۰۴/۰۱/۰۱")} />
                <DateInput label={PermitFormSpecApi.getPermitFieldLabel("endDate", "تاریخ پایان")} name="endDate" value={form.endDate} onChange={function (v) { handleFieldChange("endDate", v); }} placeholder={PermitFormSpecApi.getPermitFieldPlaceholder("endDate", "۱۴۰۴/۰۶/۳۱")} minDate={form.startDate} inputClassName={getFieldClass("endDate")} error={errors.endDate} hint={PermitFormSpecApi.getPermitFieldHelp("endDate", "باید بعد از تاریخ شروع و با همین فرمت باشد.")} />
              </div>
              <div className="rounded-3xl border border-cyan-100 bg-[linear-gradient(135deg,#ecfeff_0%,#f8fafc_50%,#eff6ff_100%)] p-4">
                <div className="flex items-start justify-between gap-4 flex-wrap mb-3">
                  <div>
                    <p className="text-sm font-bold text-slate-800">نمایش زمانبندی مجوز</p>
                    <p className="text-xs text-slate-500 mt-1">
                      قبل از ثبت، بازه تاریخ اجرای دوره را در این کارت بررسی کنید.
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3">
                  <p className="text-xs text-slate-500 mb-1">بازه تاریخ</p>
                  <p className="text-sm font-semibold text-slate-800">{permissionTimeLabel.dateLabel}</p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
                <span className="material-symbols-outlined text-xl leading-none">article</span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-800">{"توضیحات برنامه عملیاتی" + (descriptionRequiredByMode ? " (اجباری)" : " (اختیاری)")}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  حداقل و حداکثر کاراکتر کنترل می‌شود و شمارنده زنده نمایش داده می‌شود.
                </p>
              </div>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">{PermitFormSpecApi.getPermitFieldLabel("planTitle", "عنوان برنامه عملیاتی")}</label>
                <input
                  type="text"
                  value={form.planTitle}
                  onChange={function (e) { handleFieldChange("planTitle", e.target.value.slice(0, TITLE_LIMITS.max || 120)); }}
                  placeholder={PermitFormSpecApi.getPermitFieldPlaceholder("planTitle", "مثال: برنامه اجرایی دوره کارآموزی رشته شبکه برای پایه یازدهم")}
                  className={getFieldClass("planTitle")}
                />
                <div className="mt-2 flex items-center justify-between gap-3 flex-wrap">
                  {renderFieldHint("planTitle", "عنوانی کوتاه و دقیق ثبت کنید تا در پرونده به‌راحتی قابل پیگیری باشد.")}
                  <div className={"text-xs rounded-full px-3 py-1 border " + (TITLE_LIMITS.min && planTitleLength < TITLE_LIMITS.min ? "border-amber-200 bg-amber-50 text-amber-700" : "border-emerald-200 bg-emerald-50 text-emerald-700")}>
                    {fa(planTitleLength) + " / " + fa(TITLE_LIMITS.max || 120) + " کاراکتر"}
                  </div>
                </div>
              </div>
              <textarea
                value={form.description}
                onChange={function (e) { handleFieldChange("description", e.target.value.slice(0, DESCRIPTION_LIMITS.max || 500)); }}
                placeholder={PermitFormSpecApi.getPermitFieldPlaceholder("description", "شرح برنامه عملیاتی، نحوه اجرا، ظرفیت کارگاه، برنامه نظارت و خروجی‌های مورد انتظار را بنویسید...")}
                className={getFieldClass("description") + " min-h-[132px] resize-y leading-7"}
                rows={5}
              />
              <div className="flex items-center justify-between gap-3 flex-wrap">
                {renderFieldHint(
                  "description",
                  descriptionRequiredByMode
                    ? "این بخش برای این نوع مجوز اجباری است. بین " + fa(DESCRIPTION_LIMITS.min) + " تا " + fa(DESCRIPTION_LIMITS.max) + " کاراکتر وارد کنید."
                    : "این بخش برای حالت «تابستان + خارج از هنرستان» اختیاری است. در صورت ثبت توضیح، حداکثر " + fa(DESCRIPTION_LIMITS.max) + " کاراکتر وارد کنید.",
                )}
                <div className={"text-xs rounded-full px-3 py-1 border " + (descriptionRequiredByMode && DESCRIPTION_LIMITS.min && descriptionLength < DESCRIPTION_LIMITS.min ? "border-amber-200 bg-amber-50 text-amber-700" : "border-emerald-200 bg-emerald-50 text-emerald-700")}>
                  {fa(descriptionLength) + " / " + fa(DESCRIPTION_LIMITS.max || 500) + " کاراکتر"}
                </div>
              </div>
            </div>
          </section>
        </div>
      </Modal>
    </div>
  );
}
