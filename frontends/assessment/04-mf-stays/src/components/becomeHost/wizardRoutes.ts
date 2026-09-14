/** Route prefixes where become-a-host wizards run (chrome hidden, FA-only). */
export function isWizardRoute(pathname: string): boolean {
  return (
    pathname.startsWith('/host/become') ||
    pathname.startsWith('/host/new-listing') ||
    pathname.startsWith('/become-a-host') ||
    pathname.startsWith('/services/become-a-host') ||
    pathname.startsWith('/experiences/become-a-host')
  );
}
