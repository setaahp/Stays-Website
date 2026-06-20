export async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
    const method = (options?.method ?? 'GET').toUpperCase();
    const requestInit: RequestInit = { cache: 'no-store', credentials: 'include', ...options };
    let res = await fetch(url, requestInit);
    if (res.status === 304 && method === 'GET') {
      res = await fetch(url, { ...requestInit, cache: 'reload' });
    }
    if (res.status === 403) {
      const err = new Error('دسترسی غیرمجاز. شما به این بخش دسترسی ندارید.');
      (err as Error & { status: number }).status = 403;
      throw err;
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      const msg = (err as { message?: string }).message || res.statusText;
      throw new Error(msg);
    }
    if (res.status === 204) return undefined as T;
    return res.json();
  }