/**
 * Application Router
 * Handles hash-based routing and page rendering
 */

function AppRouter({ user }) {
  const route = useStore((s) => s.activeRoute);
  const safeRoute = resolveAllowedRoute(
    user.role,
    getRouteFromHash() || route || getDefaultRouteForRole(user.role),
    user,
  );
  const pageKey =
    String(user && user.id ? user.id : "anonymous") +
    ":" +
    String(safeRoute || "dashboard");

  React.useEffect(
    function () {
      if (!user || !user.role) return;

      function applyResolvedRoute(candidate) {
        var currentStateRoute = Store.get().activeRoute || "";
        var currentHashRoute = getRouteFromHash() || "";
        var requestedRoute =
          candidate ||
          currentHashRoute ||
          currentStateRoute ||
          getDefaultRouteForRole(user.role);
        var nextRoute = resolveAllowedRoute(user.role, requestedRoute, user);
        if (!canAccessLegacyRouteForUser(nextRoute, user)) {
          nextRoute = fallbackRouteForModuleAccess(user);
        }

        if (currentStateRoute !== nextRoute) {
          Store.update(function () {
            return { activeRoute: nextRoute };
          });
          Store.persist("activeRoute", "update", nextRoute);
        }

        if (currentHashRoute !== nextRoute) {
          window.location.hash = "#/" + nextRoute;
        }

        return nextRoute;
      }

      function handleHash() {
        applyResolvedRoute(getRouteFromHash());
      }

      function handleModuleAccessReady() {
        applyResolvedRoute(getRouteFromHash());
      }

      window.addEventListener("hashchange", handleHash);
      window.addEventListener("internship:module-access-ready", handleModuleAccessReady);
      applyResolvedRoute(
        getRouteFromHash() ||
          route ||
          Store.get().activeRoute ||
          getDefaultRouteForRole(user.role),
      );

      return function () {
        window.removeEventListener("hashchange", handleHash);
        window.removeEventListener("internship:module-access-ready", handleModuleAccessReady);
      };
    },
    [user.role],
  );

  var routeAccessDenied =
    safeRoute &&
    user &&
    typeof canAccessLegacyRouteForUser === "function" &&
    !canAccessLegacyRouteForUser(safeRoute, user);

  const r = user.role;

  const renderPage = () => {
    if (routeAccessDenied) {
      return (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-6 py-12 text-center">
          <span className="material-symbols-outlined text-5xl text-amber-600 mb-3 block">lock</span>
          <p className="text-lg font-bold text-slate-800">دسترسی به این بخش مجاز نیست</p>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            سطح دسترسی نقش شما در ماتریس مدیریت دسترسی (HQ) اجازهٔ مشاهده این صفحه را نمی‌دهد.
          </p>
        </div>
      );
    }
    if (
      safeRoute === "workflows/hq-analytics" ||
      safeRoute === "workflows/permit-monitoring" ||
      safeRoute === "workflows/permit-verify" ||
      safeRoute === "workflows/hq-runtime" ||
      safeRoute === "workflows/hq-impersonate" ||
      safeRoute === "workflows/hq-role-access" ||
      safeRoute === "workflows/hq-reset" ||
      safeRoute === "workflows/hq-users"
    ) {
      return null;
    }
    if (safeRoute === "action-feedback") {
      if (typeof ActionFeedbackPage === "function") {
        return <ActionFeedbackPage user={user} />;
      }
      return (
        <div className="text-center py-20 text-gray-500">
          {"\u062f\u0631 \u062d\u0627\u0644 \u0628\u0627\u0631\u06af\u0630\u0627\u0631\u06cc \u0646\u062a\u06cc\u062c\u0647 \u0639\u0645\u0644\u06cc\u0627\u062a..."}
        </div>
      );
    }
    if (safeRoute === "notifications") {
      return <NotificationsPage user={user} />;
    }
    if (safeRoute === "requests") {
      return <RequestManagementPage user={user} />;
    }
    if (safeRoute === "timing-approvals" &&
        (r === ROLES.MANAGER || r === ROLES.REGION_EXPERT || r === ROLES.PROVINCE_EXPERT || r === ROLES.HQ ||
         r === ROLES.SUPERVISOR || r === ROLES.WORKSHOP_EXPERT)) {
      return <TimingPermissionApprovalPage user={user} />;
    }
    if (safeRoute === "timing-approvals-detail" &&
        (r === ROLES.MANAGER || r === ROLES.REGION_EXPERT || r === ROLES.PROVINCE_EXPERT || r === ROLES.HQ ||
         r === ROLES.SUPERVISOR || r === ROLES.WORKSHOP_EXPERT)) {
      return <TimingPermissionApprovalDetailPage user={user} />;
    }

    // Student routes
    if (r === ROLES.STUDENT) {
      switch (safeRoute) {
        case "dashboard":
          return <StudentDashboard user={user} />;
        case "location":
          return <InternshipLocationPage user={user} />;
        case "reports":
          return <DailyReportsPage user={user} />;
        case "experiences":
          return <ExperiencesPage user={user} />;
        case "survey":
          return <SurveyPage user={user} />;
        case "centers":
          return <TrainingCentersPage user={user} />;
        case "certificate":
          return <CertificatePage user={user} />;
        default:
          return <StudentDashboard user={user} />;
      }
    }
    // Manager routes
    if (r === ROLES.MANAGER) {
      switch (safeRoute) {
        case "dashboard":
          return <ManagerDashboard user={user} />;
        case "location-review":
          return <LocationReviewPage user={user} />;
        case "students-directory":
          return <StudentsDirectoryPage user={user} />;
        case "classes":
          return <ClassManagementPage user={user} />;
        case "hr":
          return <HRManagementPage user={user} />;
        case "reports-review":
          return <ReportsReviewPage user={user} />;
        case "grades":
          return <GradeManagementPage user={user} />;
        case "certificate-issue":
          return <CertificateIssuePage user={user} />;
        case "centers":
          return <TrainingCentersPage user={user} />;
        case "internship-places":
          return <InternshipPlacesBankPage user={user} />;
        case "timing-permission":
          return <TimingPermissionPage user={user} />;
        case "timing-permission-create":
          return <TimingPermissionCreatePage user={user} />;
        case "timing-approvals":
          return <TimingPermissionApprovalPage user={user} />;
        case "timing-approvals-detail":
          return <TimingPermissionApprovalDetailPage user={user} />;
        default:
          return <ManagerDashboard user={user} />;
      }
    }
    // Supervisor and Workshop Expert routes
    if (r === ROLES.SUPERVISOR || r === ROLES.WORKSHOP_EXPERT) {
      switch (safeRoute) {
        case "dashboard":
          return <SupervisorDashboard user={user} />;
        case "my-classes":
          return <SupervisorDashboard user={user} />;
        case "reports-review":
          return <SupervisorReportsPage user={user} />;
        case "grade-entry":
          return <SupervisorGradeEntry user={user} />;
        case "survey-results":
          return <SurveyResultsPage user={user} />;
        case "location-verify":
          return <LocationVerificationPage user={user} />;
        case "internship-places":
          return <InternshipPlacesBankPage user={user} />;
        default:
          return <SupervisorDashboard user={user} />;
      }
    }
    // Region Expert, Province Expert, HQ
    if ([ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].includes(r)) {
      switch (safeRoute) {
        case "dashboard":
          return <ExpertDashboard user={user} />;
        case "course-approval":
          return <CourseApprovalPage user={user} />;
        case "certificate-approve":
          return <CertificateApprovePage user={user} />;
        case "centers":
          return <TrainingCentersPage user={user} />;
        case "reports-list":
          return <ExpertReportsPage user={user} />;
        case "timing-approvals":
          return <TimingPermissionApprovalPage user={user} />;
        case "timing-approvals-detail":
          return <TimingPermissionApprovalDetailPage user={user} />;
        case "hq-settings":
          return <HqSettingsPage user={user} />;
        case "internship-places":
          return <InternshipPlacesBankPage user={user} />;
        default:
          return <ExpertDashboard user={user} />;
      }
    }
    return (
      <div className="text-center py-20 text-gray-500">
        {"\u0635\u0641\u062d\u0647 \u06cc\u0627\u0641\u062a \u0646\u0634\u062f"}
      </div>
    );
  };

  return (
    <Layout user={user} activeRoute={safeRoute}>
      <React.Fragment key={pageKey}>{renderPage()}</React.Fragment>
    </Layout>
  );
}
