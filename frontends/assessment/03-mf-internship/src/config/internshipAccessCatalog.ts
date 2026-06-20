export type InternshipRoleScope = 'hq' | 'province' | 'region' | 'school' | 'student' | 'supervisor';

export type InternshipModuleAccessLevel = 'none' | 'read' | 'write';

export type InternshipAccessModule = {
  id: string;
  label: string;
  description?: string;
  scope: InternshipRoleScope;
  legacyRoutes: string[];
  defaultReadOnly?: boolean;
  optIn?: boolean;
  icon?: string;
};

/**
 * کاتالوگ ماژول‌های کارورزی — منبع واحد برای:
 * - ماتریس hq-role-access
 * - فیلتر سایدبار legacy (moduleAccess)
 *
 * هر ماژول باید با یک یا چند hash-route پروتوتایپ (`legacy-prototype/helper/store/route.js`
 * و `features/layout/Layout.jsx`) هم‌تراز باشد.
 */
export const INTERNSHIP_ACCESS_MODULES: InternshipAccessModule[] = [
  // ── مدرسه (مدیر / roles.admin) ─────────────────────────────────────────
  { id: 'manager_dashboard', label: 'داشبورد مدیر', scope: 'school', legacyRoutes: ['dashboard'], icon: 'dashboard' },
  {
    id: 'timing_permission',
    label: 'مجوز دوره کارآموزی',
    scope: 'school',
    legacyRoutes: ['timing-permission', 'timing-permission-create'],
    icon: 'event_note',
  },
  {
    id: 'manager_timing_kartabl_view',
    label: 'پیگیری کارتابل مجوز (مدیر)',
    scope: 'school',
    legacyRoutes: ['timing-approvals', 'timing-approvals-detail'],
    defaultReadOnly: true,
    icon: 'fact_check',
  },
  {
    id: 'school_internship_monitoring',
    label: 'رصد مجوز (مدرسه)',
    scope: 'school',
    legacyRoutes: ['workflows/permit-monitoring'],
    defaultReadOnly: true,
    icon: 'travel_explore',
  },
  {
    id: 'permit_verification',
    label: 'راستی‌آزمایی مجوز (QR/کد مجوز)',
    description: 'اعتبارسنجی اصالت مجوز صادرشده و مشاهده تاریخچه استعلام',
    scope: 'school',
    legacyRoutes: ['workflows/permit-verify'],
    optIn: true,
    defaultReadOnly: true,
    icon: 'qr_code_scanner',
  },
  {
    id: 'manager_requests',
    label: 'مدیریت درخواست‌ها',
    scope: 'school',
    legacyRoutes: ['requests'],
    icon: 'inbox',
  },
  {
    id: 'location_review',
    label: 'بررسی محل کارورزی',
    scope: 'school',
    legacyRoutes: ['location-review'],
    icon: 'fact_check',
  },
  {
    id: 'students_directory',
    label: 'لیست هنرجویان',
    scope: 'school',
    legacyRoutes: ['students-directory'],
    icon: 'school',
  },
  {
    id: 'classes_management',
    label: 'کلاس‌بندی',
    scope: 'school',
    legacyRoutes: ['classes'],
    icon: 'groups',
  },
  {
    id: 'hr_management',
    label: 'نیروی انسانی',
    scope: 'school',
    legacyRoutes: ['hr'],
    icon: 'manage_accounts',
  },
  {
    id: 'reports_review',
    label: 'گزارشات روزانه',
    scope: 'school',
    legacyRoutes: ['reports-review'],
    icon: 'book',
  },
  {
    id: 'grades_management',
    label: 'ارزیابی و نمرات',
    scope: 'school',
    legacyRoutes: ['grades'],
    icon: 'grade',
  },
  {
    id: 'certificate_issue',
    label: 'صدور گواهی',
    scope: 'school',
    legacyRoutes: ['certificate-issue'],
    icon: 'workspace_premium',
  },
  {
    id: 'training_centers_school',
    label: 'بانک مراکز',
    scope: 'school',
    legacyRoutes: ['centers'],
    icon: 'business',
  },
  {
    id: 'internship_places_school',
    label: 'بانک مکان کارآموزی',
    scope: 'school',
    legacyRoutes: ['internship-places'],
    icon: 'place',
  },

  // ── منطقه ─────────────────────────────────────────────────────────────
  { id: 'region_expert_dashboard', label: 'داشبورد کارشناس منطقه', scope: 'region', legacyRoutes: ['dashboard'], icon: 'dashboard' },
  {
    id: 'timing_kartabl',
    label: 'کارتابل تایید مجوز (منطقه)',
    scope: 'region',
    legacyRoutes: ['timing-approvals', 'timing-approvals-detail'],
    icon: 'inbox',
  },
  {
    id: 'region_internship_monitoring',
    label: 'رصد مجوز (منطقه)',
    scope: 'region',
    legacyRoutes: ['workflows/permit-monitoring'],
    defaultReadOnly: true,
    icon: 'travel_explore',
  },
  {
    id: 'permit_verification',
    label: 'راستی‌آزمایی مجوز (QR/کد مجوز)',
    description: 'اعتبارسنجی اصالت مجوز صادرشده و مشاهده تاریخچه استعلام',
    scope: 'region',
    legacyRoutes: ['workflows/permit-verify'],
    optIn: true,
    defaultReadOnly: true,
    icon: 'qr_code_scanner',
  },
  {
    id: 'region_internship_users',
    label: 'مدیریت کاربران (منطقه)',
    description: 'مشاهده: فقط کاربران منطقه — ویرایش: امکان تخصیص/حذف نقش',
    scope: 'region',
    legacyRoutes: ['workflows/hq-users'],
    optIn: true,
    icon: 'manage_accounts',
  },
  {
    id: 'region_analytics',
    label: 'گزارش تحلیلی مجوز (منطقه)',
    scope: 'region',
    legacyRoutes: ['workflows/hq-analytics'],
    defaultReadOnly: true,
    optIn: true,
    icon: 'insert_chart',
  },
  {
    id: 'region_requests',
    label: 'مدیریت درخواست‌ها',
    scope: 'region',
    legacyRoutes: ['requests'],
    icon: 'inbox',
  },
  {
    id: 'region_course_approval',
    label: 'تأیید دوره‌ها',
    scope: 'region',
    legacyRoutes: ['course-approval'],
    icon: 'approval',
  },
  {
    id: 'region_certificate_approve',
    label: 'تأیید گواهی‌ها',
    scope: 'region',
    legacyRoutes: ['certificate-approve'],
    icon: 'workspace_premium',
  },
  {
    id: 'region_centers',
    label: 'مدیریت مراکز',
    scope: 'region',
    legacyRoutes: ['centers'],
    icon: 'business',
  },
  {
    id: 'region_reports',
    label: 'گزارشات',
    scope: 'region',
    legacyRoutes: ['reports-list'],
    defaultReadOnly: true,
    icon: 'analytics',
  },

  // ── استان ─────────────────────────────────────────────────────────────
  { id: 'province_expert_dashboard', label: 'داشبورد کارشناس استان', scope: 'province', legacyRoutes: ['dashboard'], icon: 'dashboard' },
  {
    id: 'timing_kartabl_province',
    label: 'کارتابل تایید مجوز (استان)',
    scope: 'province',
    legacyRoutes: ['timing-approvals', 'timing-approvals-detail'],
    icon: 'inbox',
  },
  {
    id: 'province_internship_monitoring',
    label: 'رصد مجوز (استان)',
    scope: 'province',
    legacyRoutes: ['workflows/permit-monitoring'],
    defaultReadOnly: true,
    icon: 'travel_explore',
  },
  {
    id: 'permit_verification',
    label: 'راستی‌آزمایی مجوز (QR/کد مجوز)',
    description: 'اعتبارسنجی اصالت مجوز صادرشده و مشاهده تاریخچه استعلام',
    scope: 'province',
    legacyRoutes: ['workflows/permit-verify'],
    optIn: true,
    defaultReadOnly: true,
    icon: 'qr_code_scanner',
  },
  {
    id: 'province_internship_users',
    label: 'مدیریت کاربران (استان)',
    description: 'مشاهده: فقط کاربران استان — ویرایش: امکان تخصیص/حذف نقش',
    scope: 'province',
    legacyRoutes: ['workflows/hq-users'],
    optIn: true,
    icon: 'manage_accounts',
  },
  {
    id: 'province_analytics',
    label: 'گزارش تحلیلی مجوز (استان)',
    scope: 'province',
    legacyRoutes: ['workflows/hq-analytics'],
    defaultReadOnly: true,
    optIn: true,
    icon: 'insert_chart',
  },
  {
    id: 'province_requests',
    label: 'مدیریت درخواست‌ها',
    scope: 'province',
    legacyRoutes: ['requests'],
    icon: 'inbox',
  },
  {
    id: 'province_course_approval',
    label: 'تأیید دوره‌ها',
    scope: 'province',
    legacyRoutes: ['course-approval'],
    icon: 'approval',
  },
  {
    id: 'province_certificate_approve',
    label: 'تأیید گواهی‌ها',
    scope: 'province',
    legacyRoutes: ['certificate-approve'],
    icon: 'workspace_premium',
  },
  {
    id: 'province_reports',
    label: 'گزارشات استان',
    scope: 'province',
    legacyRoutes: ['reports-list'],
    defaultReadOnly: true,
    icon: 'analytics',
  },

  // ── ستاد ──────────────────────────────────────────────────────────────
  { id: 'hq_dashboard', label: 'داشبورد ستاد', scope: 'hq', legacyRoutes: ['dashboard'], icon: 'dashboard' },
  {
    id: 'timing_kartabl_hq',
    label: 'کارتابل تایید مجوز (ستاد)',
    scope: 'hq',
    legacyRoutes: ['timing-approvals', 'timing-approvals-detail'],
    icon: 'inbox',
  },
  {
    id: 'hq_internship_analytics',
    label: 'گزارش تحلیلی مجوز کارآموزی',
    description: 'فقط مدیر سیستم ستاد کارورزی — آمار درخواست‌ها و مجوزهای صادرشده',
    scope: 'hq',
    legacyRoutes: ['workflows/hq-analytics'],
    defaultReadOnly: true,
    optIn: true,
    icon: 'insert_chart',
  },
  {
    id: 'hq_internship_monitoring',
    label: 'رصد مجوز کارآموزی',
    description: 'جستجوی کد مدرسه، فهرست درخواست‌ها و درخت وضعیت مجوز',
    scope: 'hq',
    legacyRoutes: ['workflows/permit-monitoring'],
    defaultReadOnly: true,
    icon: 'travel_explore',
  },
  {
    id: 'permit_verification',
    label: 'راستی‌آزمایی مجوز (QR/کد مجوز)',
    description: 'اعتبارسنجی اصالت مجوز صادرشده و مشاهده تاریخچه استعلام',
    scope: 'hq',
    legacyRoutes: ['workflows/permit-verify'],
    optIn: true,
    defaultReadOnly: true,
    icon: 'qr_code_scanner',
  },
  {
    id: 'hq_runtime',
    label: 'تنظیمات زمان اجرا',
    scope: 'hq',
    legacyRoutes: ['workflows/hq-runtime'],
    optIn: true,
    icon: 'tune',
  },
  {
    id: 'hq_users',
    label: 'مدیریت کاربران',
    scope: 'hq',
    legacyRoutes: ['workflows/hq-users'],
    icon: 'manage_accounts',
  },
  {
    id: 'hq_impersonate',
    label: 'ورود نمایشی (پایلوت)',
    scope: 'hq',
    legacyRoutes: ['workflows/hq-impersonate'],
    optIn: true,
    icon: 'visibility',
  },
  {
    id: 'hq_role_access',
    label: 'مدیریت دسترسی نقش‌ها',
    scope: 'hq',
    legacyRoutes: ['workflows/hq-role-access'],
    optIn: true,
    icon: 'shield',
  },
  {
    id: 'hq_internship_reset',
    label: 'ریست فرایند مجوز',
    scope: 'hq',
    legacyRoutes: ['workflows/hq-reset'],
    optIn: true,
    icon: 'restart_alt',
  },
  {
    id: 'hq_settings',
    label: 'تنظیمات ستاد',
    scope: 'hq',
    legacyRoutes: ['hq-settings'],
    icon: 'settings',
  },
  {
    id: 'hq_requests',
    label: 'مدیریت درخواست‌ها',
    scope: 'hq',
    legacyRoutes: ['requests'],
    icon: 'inbox',
  },
  {
    id: 'hq_course_approval',
    label: 'تأیید دوره‌ها',
    scope: 'hq',
    legacyRoutes: ['course-approval'],
    icon: 'approval',
  },
  {
    id: 'hq_certificate_approve',
    label: 'تأیید گواهی‌ها',
    scope: 'hq',
    legacyRoutes: ['certificate-approve'],
    icon: 'workspace_premium',
  },
  {
    id: 'hq_reports',
    label: 'گزارشات کل',
    scope: 'hq',
    legacyRoutes: ['reports-list'],
    defaultReadOnly: true,
    icon: 'analytics',
  },
  {
    id: 'training_centers_hq',
    label: 'مدیریت مراکز',
    scope: 'hq',
    legacyRoutes: ['centers', 'internship-places'],
    icon: 'business',
  },

  // ── مربی / کارشناس کارگاه ───────────────────────────────────────────
  { id: 'supervisor_dashboard', label: 'داشبورد', scope: 'supervisor', legacyRoutes: ['dashboard'], icon: 'dashboard' },
  {
    id: 'supervisor_requests',
    label: 'مدیریت درخواست‌ها',
    scope: 'supervisor',
    legacyRoutes: ['requests'],
    icon: 'inbox',
  },
  {
    id: 'supervisor_my_classes',
    label: 'کلاس‌های من',
    scope: 'supervisor',
    legacyRoutes: ['my-classes'],
    icon: 'groups',
  },
  {
    id: 'supervisor_reports_review',
    label: 'تأیید گزارشات',
    scope: 'supervisor',
    legacyRoutes: ['reports-review'],
    icon: 'fact_check',
  },
  {
    id: 'supervisor_grade_entry',
    label: 'ثبت نمرات',
    scope: 'supervisor',
    legacyRoutes: ['grade-entry'],
    icon: 'grade',
  },
  {
    id: 'supervisor_survey_results',
    label: 'نتایج نظرسنجی',
    scope: 'supervisor',
    legacyRoutes: ['survey-results'],
    defaultReadOnly: true,
    icon: 'bar_chart',
  },
  {
    id: 'supervisor_location_verify',
    label: 'تأیید محل کارآموزی',
    scope: 'supervisor',
    legacyRoutes: ['location-verify'],
    icon: 'verified',
  },
  {
    id: 'internship_places_supervisor',
    label: 'بانک مکان کارآموزی',
    scope: 'supervisor',
    legacyRoutes: ['internship-places'],
    icon: 'place',
  },
];

export function moduleById(moduleId: string): InternshipAccessModule | undefined {
  return INTERNSHIP_ACCESS_MODULES.find((m) => m.id === moduleId);
}

export const INTERNSHIP_ROLE_SCOPE_LABELS: Record<InternshipRoleScope, string> = {
  hq: 'ستاد',
  province: 'استان',
  region: 'منطقه',
  school: 'مدرسه',
  student: 'دانش‌آموز',
  supervisor: 'استاد راهنما',
};

export function modulesForRoleAccessMatrix(scope?: InternshipRoleScope): InternshipAccessModule[] {
  if (!scope) return INTERNSHIP_ACCESS_MODULES;
  return INTERNSHIP_ACCESS_MODULES.filter((m) => m.scope === scope);
}
