const TOKEN_KEY = 'stays_auth_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export type WorkflowProgressStep = {
  step: string;
  label: string;
  status: 'completed' | 'active' | 'locked';
};

export type WorkflowProgress = {
  workflow_id: string;
  type: 'home' | 'experience' | 'service';
  current_step: string;
  status: 'Draft' | 'Completed';
  listing_id: number | null;
  requested_step: string | null;
  allowed_step: string;
  step_access_denied: boolean;
  completed_steps: string[];
  steps: WorkflowProgressStep[];
  created_at?: string;
  updated_at?: string;
};

export type WorkflowInstanceSummary = {
  workflow_id: string;
  type: 'home' | 'experience' | 'service';
  current_step: string;
  status: 'Draft' | 'Completed';
  listing_id: number | null;
  created_at: string;
  updated_at: string;
};

export type User = {
  id: number;
  email: string;
  full_name: string;
  is_host?: boolean;
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...init, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || res.statusText || 'Request failed');
  }
  return json as T;
}

export const staysApi = {
  me: () => api<{ ok: boolean; user: User }>('/api/v1/stays/auth/me'),
  login: (body: { login: string; password: string }) =>
    api<{ ok: boolean; token: string; user: User }>('/api/v1/stays/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listMyWorkflows: () =>
    api<{ ok: boolean; data: WorkflowInstanceSummary[] }>('/api/v1/stays/workflows/mine'),
  getWorkflowProgress: (workflowId: string, step?: string) => {
    const q = step ? `?step=${encodeURIComponent(step)}` : '';
    return api<{ ok: boolean; data: WorkflowProgress }>(
      `/api/v1/stays/workflows/${workflowId}/progress${q}`,
    );
  },
};
