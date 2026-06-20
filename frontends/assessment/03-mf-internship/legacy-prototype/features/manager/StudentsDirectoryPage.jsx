// ===================== STUDENTS DIRECTORY PAGE (MANAGER) =====================

function StudentsDirectoryPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var data = useStore(function (s) {
    return {
      users: s.users || [],
      classes: s.classes || [],
      reports: s.reports || [],
      scores: s.scores || [],
      locations: s.locations || [],
      certificates: s.certificates || [],
      approvalRequests: s.approvalRequests || []
    };
  });
  var users = data.users;
  var classes = data.classes;
  var reports = data.reports;
  var scores = data.scores;
  var locations = data.locations;
  var certificates = data.certificates;
  var approvalRequests = data.approvalRequests;

  var managerSchool = String((currentUser && currentUser.school) || '').trim();
  var managerProvince = String((currentUser && currentUser.province) || '').trim();
  var managerRegion = String((currentUser && currentUser.region) || '').trim();

  var _useState = React.useState('all');
  var gradeFilter = _useState[0];
  var setGradeFilter = _useState[1];

  var _useState2 = React.useState('all');
  var majorFilter = _useState2[0];
  var setMajorFilter = _useState2[1];

  var _useState3 = React.useState('all');
  var classFilter = _useState3[0];
  var setClassFilter = _useState3[1];

  var _useState4 = React.useState('');
  var search = _useState4[0];
  var setSearch = _useState4[1];

  var _useState5 = React.useState('all');
  var locationFilter = _useState5[0];
  var setLocationFilter = _useState5[1];

  var _useState6 = React.useState(null);
  var selectedStudentId = _useState6[0];
  var setSelectedStudentId = _useState6[1];

  var _useState7 = React.useState(false);
  var guestModalOpen = _useState7[0];
  var setGuestModalOpen = _useState7[1];

  var _useState8 = React.useState('');
  var guestNationalId = _useState8[0];
  var setGuestNationalId = _useState8[1];

  var _useState8b = React.useState(null);
  var guestLookupResult = _useState8b[0];
  var setGuestLookupResult = _useState8b[1];

  var _useState9 = React.useState(true);
  var filtersOpen = _useState9[0];
  var setFiltersOpen = _useState9[1];

  var _useState10 = React.useState(false);
  var locationModalOpen = _useState10[0];
  var setLocationModalOpen = _useState10[1];

  var _useState11 = React.useState(null);
  var locationTargetId = _useState11[0];
  var setLocationTargetId = _useState11[1];

  var _useState12 = React.useState({
    orgType: 'private',
    orgName: '',
    orgAddress: '',
    orgPhone: '',
    province: '',
    region: '',
    activityField: '',
    orgIdentifier: '',
    mapLink: '',
    supervisorFirstName: '',
    supervisorLastName: '',
    supervisorPhone: '',
    supervisorRole: '',
    guardianName: '',
    guardianPhone: '',
    consentLetterName: '',
    consentFileSize: '',
    consentFileData: '',
    consentFileMime: ''
  });
  var locationForm = _useState12[0];
  var setLocationForm = _useState12[1];

  var students = React.useMemo(function () {
    return users.filter(function (u) {
      if (u.role !== ROLES.STUDENT) return false;
      var ownSchool = String(u.school || '').trim() === managerSchool;
      var guestHosted = !!u.internshipGuestActive && String(u.internshipHostSchool || '').trim() === managerSchool;
      return ownSchool || guestHosted;
    });
  }, [users, managerSchool]);

  var studentById = React.useMemo(function () {
    var map = {};
    students.forEach(function (s) { map[String(s.id)] = s; });
    return map;
  }, [students]);

  var scopedClasses = React.useMemo(function () {
    return classes.filter(function (cls) {
      var clsSchool = String((cls && cls.school) || '').trim();
      if (clsSchool && clsSchool === managerSchool) return true;
      var ids = Array.isArray(cls.studentIds) ? cls.studentIds : [];
      return ids.some(function (sid) { return !!studentById[String(sid)]; });
    });
  }, [classes, managerSchool, studentById]);

  var classOfStudent = React.useMemo(function () {
    var map = {};
    scopedClasses.forEach(function (cls) {
      (Array.isArray(cls.studentIds) ? cls.studentIds : []).forEach(function (sid) {
        if (!map[String(sid)]) map[String(sid)] = cls;
      });
    });
    return map;
  }, [scopedClasses]);

  function computeProgressModel(student, location, score, certificate, certApproval) {
    var locationWeight = 25;
    var reportsWeight = 35;
    var scoringWeight = 20;
    var certWeight = 20;

    var phase1Score = 0;
    var phase1Stage = 'محل کارورزی انتخاب نشده';
    if (location) {
      if (location.status === 'approved') {
        phase1Score = locationWeight;
        phase1Stage = 'محل کارورزی تایید شده';
      } else if (location.status === 'submitted') {
        phase1Score = 18;
        phase1Stage = 'محل انتخاب شده و در انتظار تایید مدیر';
      } else if (location.status === 'returned') {
        phase1Score = 12;
        phase1Stage = 'محل انتخاب شده و نیازمند اصلاح';
      } else if (location.status === 'draft') {
        phase1Score = 8;
        phase1Stage = 'محل به صورت پیش‌نویس ثبت شده';
      } else if (location.status === 'rejected') {
        phase1Score = 6;
        phase1Stage = 'محل رد شده و نیازمند انتخاب مجدد';
      } else {
        phase1Score = 10;
        phase1Stage = 'محل کارورزی در حال بررسی';
      }
    }

    var requiredHours = Number(student && student.courseHours ? student.courseHours : 120);
    if (!Number.isFinite(requiredHours) || requiredHours <= 0) requiredHours = 120;
    var studentReports = reports.filter(function (r) { return String(r.studentId) === String(student.id) && r.status !== 'draft'; });
    var loggedHours = studentReports.length * 4;
    var reportRatio = Math.min(1, loggedHours / requiredHours);
    var phase2Score = Math.round(reportRatio * reportsWeight);
    var phase2Stage = 'گزارشات روزانه: ' + loggedHours + ' از ' + requiredHours + ' ساعت تقریبی';

    var phase3Score = 0;
    var phase3Stage = 'نمره‌دهی شروع نشده';
    if (score) {
      if (score.isFinalized || score.finalScore != null) {
        phase3Score = scoringWeight;
        phase3Stage = 'نمره نهایی ثبت و قطعی شده';
      } else {
        if (score.supervisorScore && score.supervisorScore.calculated != null) phase3Score += 8;
        if (score.workshopScore && score.workshopScore.calculated != null) phase3Score += 6;
        if (score.nonTechnical) phase3Score += 3;
        if (phase3Score > scoringWeight) phase3Score = scoringWeight;
        phase3Stage = 'نمره‌دهی در حال تکمیل';
      }
    }

    var phase4Score = 0;
    var phase4Stage = 'گواهی صادر نشده';
    if (certificate) {
      if (certApproval) {
        if (certApproval.status === 'approved') {
          phase4Score = certWeight;
          phase4Stage = 'گواهی تایید نهایی شده';
        } else if (certApproval.status === 'in_progress') {
          var passedLevels = certApproval.levels.filter(function (l) { return l.status === 'approved'; }).length;
          var levelRatio = certApproval.levels.length ? (passedLevels / certApproval.levels.length) : 0;
          phase4Score = Math.max(8, Math.round(levelRatio * certWeight));
          var curLevel = certApproval.levels[certApproval.currentLevel];
          phase4Stage = 'گواهی در حال تایید (' + (curLevel ? curLevel.label : 'مرحله جاری') + ')';
        } else if (certApproval.status === 'returned') {
          phase4Score = 8;
          phase4Stage = 'گواهی بازگشت خورده و نیازمند اصلاح';
        } else if (certApproval.status === 'rejected') {
          phase4Score = 6;
          phase4Stage = 'گواهی رد شده';
        }
      } else if (certificate.stage2Approved) {
        phase4Score = certWeight;
        phase4Stage = 'گواهی نهایی آماده است';
      } else if (certificate.stage1Approved) {
        phase4Score = 10;
        phase4Stage = 'گواهی صادر شده و در مسیر تایید نهایی';
      } else {
        phase4Score = 6;
        phase4Stage = 'گواهی اولیه ثبت شده';
      }
    }

    var total = phase1Score + phase2Score + phase3Score + phase4Score;
    if (total > 100) total = 100;

    var currentStage = '';
    if (phase1Score < locationWeight) currentStage = phase1Stage;
    else if (phase2Score < reportsWeight) currentStage = phase2Stage;
    else if (phase3Score < scoringWeight) currentStage = phase3Stage;
    else currentStage = phase4Stage;

    return {
      totalPercent: total,
      currentStage: currentStage,
      phases: [
        { key: 'location', title: 'فاز ۱: انتخاب محل کارورزی', score: phase1Score, weight: locationWeight, stage: phase1Stage },
        { key: 'reports', title: 'فاز ۲: گزارشات روزانه', score: phase2Score, weight: reportsWeight, stage: phase2Stage },
        { key: 'scoring', title: 'فاز ۳: نمره‌دهی', score: phase3Score, weight: scoringWeight, stage: phase3Stage },
        { key: 'certificate', title: 'فاز ۴: ارائه مدرک', score: phase4Score, weight: certWeight, stage: phase4Stage }
      ]
    };
  }

  function progressColorByPercent(percent) {
    var p = Number(percent || 0);
    if (p < 30) return 'red';
    if (p < 60) return 'amber';
    if (p < 85) return 'blue';
    return 'green';
  }

  var rows = React.useMemo(function () {
    return students.map(function (s) {
      var cls = classOfStudent[String(s.id)] || null;
      var sc = scores.find(function (x) { return String(x.studentId) === String(s.id); });
      var location = locations.find(function (l) { return String(l.studentId) === String(s.id); });
      var cert = certificates.find(function (c) { return String(c.studentId) === String(s.id); });
      var certApproval = cert && cert.approvalRequestId
        ? approvalRequests.find(function (ar) { return String(ar.id) === String(cert.approvalRequestId); })
        : null;
      var progress = computeProgressModel(s, location, sc, cert, certApproval);
      var isGuest = !!s.internshipGuestActive && String(s.internshipHostSchool || '').trim() === managerSchool && String(s.school || '').trim() !== managerSchool;
      return {
        id: s.id,
        name: s.name,
        studentCode: s.studentCode || '-',
        grade: s.grade,
        major: s.major || '-',
        school: s.school || '-',
        isGuest: isGuest,
        className: cls ? cls.name : 'بدون کلاس',
        progressPercent: progress.totalPercent,
        currentStage: progress.currentStage,
        progressPhases: progress.phases,
        hasLocation: !!location,
        locationStatusKey: location ? String(location.status || '') : '',
        locationStatus: location ? (STATUS_LABELS[location.status] || location.status) : 'ثبت نشده',
        score: sc && sc.finalScore != null ? Number(sc.finalScore).toFixed(1) : '-'
      };
    });
  }, [students, classOfStudent, scores, locations, managerSchool, reports, certificates, approvalRequests]);

  var filteredRows = React.useMemo(function () {
    var q = String(search || '').trim().toLowerCase();
    return rows.filter(function (r) {
      if (gradeFilter !== 'all' && String(r.grade) !== String(gradeFilter)) return false;
      if (majorFilter !== 'all' && String(r.major) !== String(majorFilter)) return false;
      if (classFilter !== 'all' && String(r.className) !== String(classFilter)) return false;
      if (locationFilter === 'no_location') {
        // In this mode, only students with submitted/approved internship location are excluded.
        if (r.locationStatusKey === 'submitted' || r.locationStatusKey === 'approved') return false;
      }
      if (!q) return true;
      return String(r.name || '').toLowerCase().indexOf(q) >= 0 ||
        String(r.studentCode || '').toLowerCase().indexOf(q) >= 0;
    });
  }, [rows, gradeFilter, majorFilter, classFilter, locationFilter, search]);

  var selectedRow = selectedStudentId ? rows.find(function (r) { return String(r.id) === String(selectedStudentId); }) : null;
  var selectedStudent = selectedStudentId ? students.find(function (s) { return String(s.id) === String(selectedStudentId); }) : null;

  var gradeOptions = [{ value: 'all', label: 'همه پایه‌ها' }, { value: '11', label: 'پایه 11' }, { value: '12', label: 'پایه 12' }];
  var majorOptions = [{ value: 'all', label: 'همه رشته‌ها' }].concat(
    [...new Set(students.map(function (s) { return s.major; }).filter(Boolean))]
      .sort(function (a, b) { return String(a).localeCompare(String(b), 'fa'); })
      .map(function (m) { return { value: m, label: m }; })
  );
  var classOptions = [{ value: 'all', label: 'همه کلاس‌ها' }].concat(
    [...new Set(rows.map(function (r) { return r.className; }).filter(Boolean))]
      .sort(function (a, b) { return String(a).localeCompare(String(b), 'fa'); })
      .map(function (c) { return { value: c, label: c }; })
  );
  var locationFilterOptions = [
    { value: 'all', label: 'همه هنرجویان' },
    { value: 'no_location', label: 'بدون انتخاب محل کارورزی' }
  ];

  function resetGuestForm() {
    setGuestNationalId('');
    setGuestLookupResult(null);
  }

  function clearAllFilters() {
    setLocationFilter('all');
    setGradeFilter('all');
    setMajorFilter('all');
    setClassFilter('all');
    setSearch('');
  }

  function openAssignLocationModal(studentId) {
    var target = students.find(function (s) { return String(s.id) === String(studentId); });
    if (!target) {
      Actions.showToast('هنرجو یافت نشد.', 'error');
      return;
    }
    setLocationTargetId(studentId);
    setLocationForm({
      orgType: 'private',
      orgName: '',
      orgAddress: '',
      orgPhone: '',
      province: target.province || managerProvince || '',
      region: target.region || managerRegion || '',
      activityField: '',
      orgIdentifier: '',
      mapLink: '',
      supervisorFirstName: '',
      supervisorLastName: '',
      supervisorPhone: '',
      supervisorRole: '',
      guardianName: '',
      guardianPhone: '',
      consentLetterName: '',
      consentFileSize: '',
      consentFileData: '',
      consentFileMime: ''
    });
    setLocationModalOpen(true);
  }

  function closeAssignLocationModal() {
    setLocationModalOpen(false);
    setLocationTargetId(null);
  }

  function submitAssignLocation() {
    if (!locationTargetId) return;
    if (!locationForm.orgName || !locationForm.orgAddress || !locationForm.province || !locationForm.region) {
      Actions.showToast('لطفا اطلاعات اصلی محل کارورزی را تکمیل کنید.', 'warning');
      return;
    }
    var created = Actions.assignLocationToStudent(locationTargetId, {
      orgType: locationForm.orgType,
      orgName: locationForm.orgName,
      orgAddress: locationForm.orgAddress,
      orgPhone: locationForm.orgPhone,
      province: locationForm.province,
      region: locationForm.region,
      activityField: locationForm.activityField,
      orgIdentifier: locationForm.orgIdentifier,
      mapLink: locationForm.mapLink,
      supervisorFirstName: locationForm.supervisorFirstName,
      supervisorLastName: locationForm.supervisorLastName,
      supervisorPhone: locationForm.supervisorPhone,
      supervisorRole: locationForm.supervisorRole,
      guardianName: locationForm.guardianName,
      guardianPhone: locationForm.guardianPhone,
      consentLetterName: locationForm.consentLetterName,
      consentFileSize: locationForm.consentFileSize,
      consentFileData: locationForm.consentFileData,
      consentFileMime: locationForm.consentFileMime
    }, currentUser ? currentUser.id : '');
    if (created) {
      closeAssignLocationModal();
    }
  }

  function handleGuestInquiry() {
    var result = Actions.findGuestStudentByNationalId(
      currentUser ? currentUser.id : '',
      guestNationalId
    );
    setGuestLookupResult(result || null);
  }

  function handleLocationConsentFile(event) {
    var file = event && event.target && event.target.files && event.target.files[0];
    if (!file) return;
    var allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    var extension = String(file.name || '').split('.').pop().toLowerCase();
    var allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
    if (!allowed.includes(file.type) && !allowedExtensions.includes(extension)) {
      Actions.showToast('فرمت فایل باید PDF، JPG یا PNG باشد', 'error');
      return;
    }
    if (Number(file.size || 0) > 1024 * 1024) {
      Actions.showToast('حجم فایل رضایت‌نامه باید حداکثر ۱ مگابایت باشد', 'error');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var fileData = typeof reader.result === 'string' ? reader.result : '';
      if (!fileData) {
        Actions.showToast('خواندن فایل رضایت‌نامه ناموفق بود', 'error');
        return;
      }
      var kb = Math.max(1, Math.round(Number(file.size || 0) / 1024));
      setLocationForm(function (f) {
        return Object.assign({}, f, {
          consentLetterName: file.name || '',
          consentFileSize: String(kb) + 'KB',
          consentFileData: fileData,
          consentFileMime: file.type || ''
        });
      });
    };
    reader.onerror = function () {
      Actions.showToast('خواندن فایل رضایت‌نامه ناموفق بود', 'error');
    };
    reader.readAsDataURL(file);
  }

  function handleAssignGuestStudent() {
    if (!guestLookupResult || !guestLookupResult.id) {
      Actions.showToast('ابتدا هنرجو را استعلام کنید.', 'warning');
      return;
    }
    var assigned = Actions.assignGuestStudentToSchool(
      guestLookupResult.id,
      currentUser ? currentUser.id : '',
      null
    );
    if (assigned) {
      setGuestModalOpen(false);
      resetGuestForm();
    }
  }

  return React.createElement('div', { className: 'space-y-6 fade-in' },
    React.createElement('div', { className: 'page-header' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'لیست جامع هنرجویان'),
        React.createElement('p', { className: 'text-gray-500 text-sm mt-1' }, 'نمایش وضعیت کامل هنرجویان مدرسه و مهمانان کارورزی')
      ),
      React.createElement('div', { className: 'page-header-actions' },
        React.createElement(Btn, {
          icon: 'person_add',
          onClick: function () {
            setGuestModalOpen(true);
            resetGuestForm();
          }
        }, 'افزودن هنرجوی مهمان')
      )
    ),

    React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4' },
      React.createElement(StatCard, { label: 'کل هنرجویان', value: rows.length, icon: 'groups', color: 'blue' }),
      React.createElement(StatCard, { label: 'هنرجوی مهمان', value: rows.filter(function (r) { return r.isGuest; }).length, icon: 'person_pin_circle', color: 'purple' }),
      React.createElement(StatCard, { label: 'دارای کلاس', value: rows.filter(function (r) { return r.className !== 'بدون کلاس'; }).length, icon: 'class', color: 'green' }),
      React.createElement(StatCard, { label: 'میانگین پیشرفت', value: (rows.length ? Math.round(rows.reduce(function (sum, r) { return sum + r.progressPercent; }, 0) / rows.length) : 0) + '%', icon: 'trending_up', color: 'amber' })
    ),

    React.createElement(Card, { title: 'فیلترها', actions: React.createElement('div', { className: 'flex items-center gap-2' },
      React.createElement(Btn, {
        size: 'sm',
        variant: 'secondary',
        icon: filtersOpen ? 'expand_less' : 'expand_more',
        onClick: function () { setFiltersOpen(!filtersOpen); }
      }, filtersOpen ? 'بستن فیلترها' : 'باز کردن فیلترها'),
      React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'filter_alt_off', onClick: clearAllFilters }, 'پاک کردن فیلترها')
    ) },
      filtersOpen && React.createElement('div', { className: 'grid grid-cols-1 md:grid-cols-5 gap-3' },
        React.createElement(Select, { label: 'وضعیت محل کارورزی', value: locationFilter, onChange: setLocationFilter, options: locationFilterOptions }),
        React.createElement(Select, { label: 'پایه', value: gradeFilter, onChange: setGradeFilter, options: gradeOptions }),
        React.createElement(Select, { label: 'رشته', value: majorFilter, onChange: setMajorFilter, options: majorOptions }),
        React.createElement(Select, { label: 'کلاس', value: classFilter, onChange: setClassFilter, options: classOptions }),
        React.createElement(Input, { label: 'جستجو', value: search, onChange: setSearch, placeholder: 'نام یا کد هنرجو...' })
      ),
      !filtersOpen && React.createElement('div', { className: 'text-xs text-slate-500' }, 'پنل فیلترها بسته است. برای ویرایش فیلترها، گزینه «باز کردن فیلترها» را بزنید.')
    ),

    React.createElement(Card, { padding: false },
      React.createElement(Table, {
        columns: [
          {
            key: 'name',
            label: 'هنرجو',
            render: function (v, row) {
              return React.createElement('button', {
                onClick: function () { setSelectedStudentId(row.id); },
                className: 'text-blue-700 hover:text-blue-900 font-semibold'
              }, v);
            }
          },
          { key: 'studentCode', label: 'کد هنرجو' },
          { key: 'grade', label: 'پایه', render: function (v) { return 'پایه ' + v; } },
          { key: 'major', label: 'رشته' },
          { key: 'className', label: 'کلاس' },
          {
            key: 'progressPercent',
            label: 'پیشرفت کارورزی',
            render: function (v, row) {
              var progressColor = progressColorByPercent(v);
              return React.createElement('div', { className: 'min-w-[8.5rem]' },
                React.createElement(ProgressBar, { value: v, max: 100, color: progressColor }),
                React.createElement('div', { className: 'text-xs text-slate-500 mt-1' }, v + '%'),
                React.createElement('div', { className: 'text-[11px] text-slate-500 mt-0.5 line-clamp-2' }, row.currentStage || '-')
              );
            }
          },
          { key: 'locationStatus', label: 'وضعیت محل' },
          { key: 'score', label: 'نمره نهایی' },
          {
            key: 'isGuest',
            label: 'نوع',
            render: function (v) { return React.createElement(Badge, { variant: v ? 'warning' : 'primary' }, v ? 'مهمان' : 'اصلی'); }
          },
          {
            key: 'id',
            label: 'اقدام مدیر',
            render: function (id, row) {
              var needsLocation = row.locationStatusKey !== 'submitted' && row.locationStatusKey !== 'approved';
              if (!needsLocation) return React.createElement('span', { className: 'text-xs text-slate-400' }, 'نیاز ندارد');
              return React.createElement(Btn, {
                size: 'sm',
                variant: 'outline',
                icon: 'add_location_alt',
                onClick: function () { openAssignLocationModal(id); }
              }, 'انتخاب محل کارورزی');
            }
          }
        ],
        data: filteredRows,
        emptyMessage: 'هنرجویی برای نمایش یافت نشد'
      })
    ),

    React.createElement(Modal, {
      open: !!selectedRow,
      onClose: function () { setSelectedStudentId(null); },
      title: selectedRow ? ('جزئیات هنرجو: ' + selectedRow.name) : 'جزئیات هنرجو',
      size: 'lg'
    },
      selectedRow && selectedStudent && React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm' },
          [
            { k: 'کد هنرجو', v: selectedRow.studentCode },
            { k: 'پایه', v: 'پایه ' + (selectedRow.grade || '-') },
            { k: 'رشته', v: selectedRow.major || '-' },
            { k: 'کلاس', v: selectedRow.className || 'بدون کلاس' },
            { k: 'مدرسه اصلی', v: selectedStudent.school || '-' },
            { k: 'وضعیت', v: selectedRow.isGuest ? 'مهمان کارورزی' : 'هنرجوی اصلی مدرسه' }
          ].map(function (item) {
            return React.createElement('div', { key: item.k, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2' },
              React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, item.k),
              React.createElement('div', { className: 'text-sm font-semibold text-slate-800' }, item.v)
            );
          })
        ),
        React.createElement(Card, { title: 'پیشرفت کارورزی (فازبندی‌شده)' },
          React.createElement('div', { className: 'space-y-3' },
            React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-slate-50 p-3' },
              React.createElement('div', { className: 'flex items-center justify-between gap-2' },
                React.createElement('div', { className: 'text-sm font-semibold text-slate-800' }, 'پیشرفت کل'),
                React.createElement('div', { className: 'text-sm font-bold text-blue-700' }, selectedRow.progressPercent + '%')
              ),
              React.createElement('div', { className: 'mt-2' },
                React.createElement(ProgressBar, {
                  value: selectedRow.progressPercent,
                  max: 100,
                  color: progressColorByPercent(selectedRow.progressPercent)
                })
              ),
              React.createElement('p', { className: 'text-xs text-slate-600 mt-2' }, 'مرحله فعلی: ' + (selectedRow.currentStage || '-'))
            ),
            React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-white px-3 py-3 space-y-2' },
              React.createElement('div', { className: 'text-sm font-semibold text-slate-800' }, 'نمودار یکپارچه فازها'),
              React.createElement('div', { className: 'progress-bar flex overflow-hidden' },
                selectedRow.progressPhases.map(function (phase) {
                  var colorMap = {
                    location: 'bg-indigo-500',
                    reports: 'bg-cyan-500',
                    scoring: 'bg-amber-500',
                    certificate: 'bg-emerald-500'
                  };
                  var width = Math.max(0, Math.min(100, phase.score));
                  if (!width) return null;
                  return React.createElement('div', {
                    key: phase.key,
                    className: colorMap[phase.key] || 'bg-blue-500',
                    style: { width: width + '%' }
                  });
                }),
                selectedRow.progressPercent < 100 && React.createElement('div', {
                  className: 'bg-slate-200',
                  style: { width: (100 - selectedRow.progressPercent) + '%' }
                })
              ),
              React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs' },
                selectedRow.progressPhases.map(function (phase) {
                  var colorDotMap = {
                    location: 'bg-indigo-500',
                    reports: 'bg-cyan-500',
                    scoring: 'bg-amber-500',
                    certificate: 'bg-emerald-500'
                  };
                  return React.createElement('div', { key: phase.key, className: 'flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2 py-1.5' },
                    React.createElement('div', { className: 'flex items-center gap-1.5 min-w-0' },
                      React.createElement('span', { className: 'w-2.5 h-2.5 rounded-full ' + (colorDotMap[phase.key] || 'bg-blue-500') }),
                      React.createElement('span', { className: 'truncate text-slate-700' }, phase.title)
                    ),
                    React.createElement('span', { className: 'font-semibold text-slate-600' }, phase.score + '/' + phase.weight)
                  );
                })
              ),
              React.createElement('p', { className: 'text-xs text-slate-500 mt-1' },
                'توضیح مرحله فعلی: ' + (selectedRow.currentStage || '-')
              )
            ),
            React.createElement('p', { className: 'text-xs text-slate-500' }, 'وزن تقریبی فازها: محل کارورزی ۲۵٪، گزارشات روزانه ۳۵٪، نمره‌دهی ۲۰٪، ارائه مدرک ۲۰٪.')
          )
        ),
        (selectedRow.locationStatusKey !== 'submitted' && selectedRow.locationStatusKey !== 'approved') && React.createElement(Card, { title: 'اقدام مدیر برای محل کارورزی' },
          React.createElement('div', { className: 'flex items-center justify-between gap-3 flex-wrap' },
            React.createElement('p', { className: 'text-sm text-slate-600' }, 'برای این هنرجو هنوز محل کارورزی ارسال/تایید نشده است.'),
            React.createElement(Btn, {
              variant: 'primary',
              icon: 'add_location_alt',
              onClick: function () { openAssignLocationModal(selectedRow.id); }
            }, 'ثبت محل کارورزی برای هنرجو')
          )
        ),
        selectedStudent.internshipGuestActive && selectedStudent.internshipHostSchool && React.createElement('div', { className: 'rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800' },
          'این هنرجو برای دوره کارورزی به «' + selectedStudent.internshipHostSchool + '» منتقل شده است.'
        )
      )
    ),

    React.createElement(Modal, {
      open: guestModalOpen,
      onClose: function () { setGuestModalOpen(false); },
      title: 'افزودن هنرجوی مهمان برای کارورزی',
      size: 'lg',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, { variant: 'secondary', onClick: function () { setGuestModalOpen(false); } }, 'انصراف'),
        guestLookupResult && React.createElement(Btn, { variant: 'primary', icon: 'check', onClick: handleAssignGuestStudent }, 'افزودن هنرجوی مهمان')
      )
    },
      React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700' },
          'کد ملی هنرجوی مهمان را وارد کنید، سپس «استعلام هنرجو» را بزنید. بعد از نمایش اطلاعات، امکان افزودن فعال می‌شود.'
        ),
        React.createElement('div', { className: 'grid grid-cols-1 md:grid-cols-3 gap-3 items-end' },
          React.createElement(Input, {
            label: 'کد ملی',
            value: guestNationalId,
            onChange: function (v) {
              setGuestNationalId(v);
              setGuestLookupResult(null);
            },
            placeholder: '۱۰ رقم'
          }),
          React.createElement('div', null,
            React.createElement(Btn, { variant: 'outline', icon: 'search', onClick: handleGuestInquiry }, 'استعلام هنرجو')
          )
        ),
        guestLookupResult && React.createElement('div', { className: 'rounded-lg border border-emerald-200 bg-emerald-50 p-3' },
          React.createElement('div', { className: 'text-sm font-semibold text-emerald-800 mb-2' }, 'اطلاعات هنرجو'),
          React.createElement('div', { className: 'grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-emerald-900' },
            React.createElement('div', null, 'نام: ' + (guestLookupResult.name || '-')),
            React.createElement('div', null, 'کد ملی: ' + (guestLookupResult.nationalId || '-')),
            React.createElement('div', null, 'کد هنرجو: ' + (guestLookupResult.studentCode || '-')),
            React.createElement('div', null, 'پایه و رشته: ' + (guestLookupResult.grade || '-') + ' - ' + (guestLookupResult.major || '-')),
            React.createElement('div', { className: 'md:col-span-2' }, 'مدرسه مبدا: ' + (guestLookupResult.school || '-') + ' (' + (guestLookupResult.province || '-') + ' / ' + (guestLookupResult.region || '-') + ')')
          )
        )
      )
    ),

    React.createElement(Modal, {
      open: locationModalOpen,
      onClose: closeAssignLocationModal,
      title: 'انتخاب محل کارورزی برای هنرجو',
      size: 'lg',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, { variant: 'secondary', onClick: closeAssignLocationModal }, 'انصراف'),
        React.createElement(Btn, { variant: 'primary', icon: 'check', onClick: submitAssignLocation }, 'ثبت محل کارورزی')
      )
    },
      React.createElement('div', { className: 'grid grid-cols-1 md:grid-cols-2 gap-3' },
        React.createElement(Select, {
          label: 'نوع ارگان',
          value: locationForm.orgType,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { orgType: v }); }); },
          options: ORG_TYPES
        }),
        React.createElement(Input, {
          label: 'نام ارگان',
          value: locationForm.orgName,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { orgName: v }); }); },
          placeholder: 'مثلا شرکت/کارگاه...'
        }),
        React.createElement(Input, {
          label: 'استان',
          value: locationForm.province,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { province: v }); }); },
          placeholder: 'استان'
        }),
        React.createElement(Input, {
          label: 'منطقه',
          value: locationForm.region,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { region: v }); }); },
          placeholder: 'منطقه'
        }),
        React.createElement(Input, {
          label: 'شماره تماس ارگان',
          value: locationForm.orgPhone,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { orgPhone: v }); }); },
          placeholder: 'مثلا 021...'
        }),
        React.createElement(Select, {
          label: 'زمینه کاری ارگان',
          value: locationForm.activityField,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { activityField: v }); }); },
          options: ACTIVITY_FIELDS.map(function (it) { return { value: it, label: it }; })
        }),
        React.createElement(Input, {
          label: 'کد شناسایی',
          value: locationForm.orgIdentifier,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { orgIdentifier: v }); }); },
          placeholder: 'اختیاری'
        }),
        React.createElement(Input, {
          label: 'نام کارشناس کارگاه',
          value: locationForm.supervisorFirstName,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { supervisorFirstName: v }); }); },
          placeholder: 'نام'
        }),
        React.createElement(Input, {
          label: 'نام خانوادگی کارشناس کارگاه',
          value: locationForm.supervisorLastName,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { supervisorLastName: v }); }); },
          placeholder: 'نام خانوادگی'
        }),
        React.createElement(Input, {
          label: 'سمت کارشناس کارگاه',
          value: locationForm.supervisorRole,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { supervisorRole: v }); }); },
          placeholder: 'مثل سرپرست فنی'
        }),
        React.createElement(Input, {
          label: 'شماره کارشناس کارگاه',
          value: locationForm.supervisorPhone,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { supervisorPhone: v }); }); },
          placeholder: '09... ?? 021...'
        }),
        React.createElement(Input, {
          label: 'نام سرپرست/ولی',
          value: locationForm.guardianName,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { guardianName: v }); }); },
          placeholder: 'اختیاری'
        }),
        React.createElement(Input, {
          label: 'شماره سرپرست/ولی',
          value: locationForm.guardianPhone,
          onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { guardianPhone: v }); }); },
          placeholder: 'اختیاری'
        }),
        React.createElement('div', { className: 'md:col-span-2' },
          React.createElement(Input, {
            label: 'لینک موقعیت (اختیاری)',
            value: locationForm.mapLink,
            onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { mapLink: v }); }); },
            placeholder: 'https://maps.google.com/...'
          })
        ),
        React.createElement('div', { className: 'md:col-span-2 rounded-lg border border-blue-200 bg-blue-50 p-3' },
          React.createElement('div', { className: 'text-sm font-semibold text-blue-800 mb-2' }, 'رضایت‌نامه'),
          React.createElement('label', { className: 'cursor-pointer inline-flex items-center gap-2 px-3 py-2 bg-white border border-blue-300 rounded-lg text-sm text-blue-700 hover:bg-blue-50' },
            React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'upload_file'),
            locationForm.consentLetterName ? 'تغییر فایل' : 'انتخاب فایل',
            React.createElement('input', { type: 'file', accept: '.pdf,.jpg,.jpeg,.png', className: 'hidden', onChange: handleLocationConsentFile })
          ),
          locationForm.consentLetterName && React.createElement('div', { className: 'text-xs text-blue-800 mt-2' },
            locationForm.consentLetterName + (locationForm.consentFileSize ? (' (' + locationForm.consentFileSize + ')') : '')
          )
        ),
        React.createElement('div', { className: 'md:col-span-2' },
          React.createElement(Textarea, {
            label: 'آدرس کامل ارگان',
            value: locationForm.orgAddress,
            onChange: function (v) { setLocationForm(function (f) { return Object.assign({}, f, { orgAddress: v }); }); },
            rows: 3,
            placeholder: 'آدرس دقیق محل کارورزی'
          })
        )
      )
    )
  );
}
