import type {
  ApiEnvelope,
  AuthResult,
  Memory,
  MemoryInput,
  PublicMemory,
  SkyStats,
  UserProfile
} from '@aster/shared';

export const TOKEN_KEY = 'aster.token';
const BASE = import.meta.env.VITE_API_BASE ?? '/api';

export class ApiError extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(-1, '无法连接到星空服务，请检查网络或后端是否启动');
  }

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!response.ok || !payload || payload.code !== 0) {
    throw new ApiError(payload?.code ?? response.status, payload?.message ?? `请求失败（${response.status}）`);
  }
  return payload.data;
}

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const api = {
  register: (email: string, password: string, displayName: string) =>
    request<AuthResult>('/auth/register', json({ email, password, displayName })),
  login: (email: string, password: string) => request<AuthResult>('/auth/login', json({ email, password })),
  me: () => request<UserProfile>('/me'),
  memories: () => request<Memory[]>('/memories'),
  createMemory: (input: MemoryInput) => request<Memory>('/memories', json(input)),
  updateMemory: (id: string, input: MemoryInput) =>
    request<Memory>(`/memories/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteMemory: (id: string) => request<{ id: string }>(`/memories/${id}`, { method: 'DELETE' }),
  shareMemory: (id: string) => request<{ token: string; path: string }>(`/memories/${id}/share`, { method: 'POST' }),
  stats: () => request<SkyStats>('/stats/sky'),
  shared: (token: string) => request<PublicMemory>(`/share/${token}`)
};
