/**
 * مسیرهای Shell به میکروفرانت‌های پلتفرم (بوتکمپ).
 */
export interface ShellRoute {
  path?: string;
  href?: string;
  label: string;
  icon: string;
}

export const shellRoutes: ShellRoute[] = [
  { path: '/', label: 'داشبورد', icon: 'dashboard' },
  { href: '/login', label: 'ورود', icon: 'login' },
  { href: '/iam', label: 'مدیریت دسترسی (IAM)', icon: 'security' },
  { path: '/md-viewer', label: 'نمایشگر Markdown', icon: 'description' },
  { href: '/base-entity', label: 'موجودیت پایه', icon: 'category' },
  { href: '/workflow', label: 'استودیو گردش‌کار', icon: 'account_tree' },
  { href: '/flow-monitor', label: 'پایش فلوها', icon: 'monitoring' },
  { href: '/internship', label: 'کارورزی و کارآموزی', icon: 'engineering' },
  { href: '/stays', label: 'Stays (اجاره اقامتگاه)', icon: 'cottage' },
];
