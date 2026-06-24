/**
 * ریشهٔ URL اپ روی دامنه — همان `import.meta.env.BASE_URL` که Vite از `base` در `vite.config.ts` می‌سازد
 * (پیش‌فرض و env اورراید فقط آنجا تعریف می‌شود).
 */
export const WORKFLOW_BASE = import.meta.env.BASE_URL.replace(/\/$/, '') || ''

/** مسیر داخل اپ؛ خالی یعنی ریشهٔ داشبورد. */
export function workflowHref(path = ''): string {
  const p = path.replace(/^\//, '')
  if (!p) return WORKFLOW_BASE
  return `${WORKFLOW_BASE}/${p}`
}

/**
 * `location.pathname` را به مسیر نسبی زیر ریشهٔ اپ تبدیل می‌کند، مثل `specs/flows/uuid/edit`.
 */
export function workflowRelativePath(pathname: string): string {
  const baseSlash = import.meta.env.BASE_URL
  let relative = pathname

  // Shell/nginx sometimes produces /workflow/workflow/... — normalize to single base
  const dup = `${WORKFLOW_BASE}/workflow/`
  if (relative.startsWith(dup)) {
    relative = `${WORKFLOW_BASE}/${relative.slice(dup.length)}`
  }

  if (relative.startsWith(baseSlash)) {
    return normalizeTasksAlias(relative.slice(baseSlash.length))
  }
  if (relative === WORKFLOW_BASE) return ''
  if (relative.startsWith(`${WORKFLOW_BASE}/`)) {
    return normalizeTasksAlias(relative.slice(WORKFLOW_BASE.length + 1))
  }
  return normalizeTasksAlias(relative.replace(/^\//, ''))
}

/** Legacy bookmarks: /workflow/tasks → specs/tasks */
function normalizeTasksAlias(segment: string): string {
  if (segment === 'tasks' || segment.startsWith('tasks?')) {
    return `specs/${segment}`
  }
  return segment
}
