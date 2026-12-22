import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { Memory, UserProfile } from '@aster/shared';

const mockApi = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  me: vi.fn(),
  memories: vi.fn(),
  createMemory: vi.fn(),
  updateMemory: vi.fn(),
  deleteMemory: vi.fn(),
  shareMemory: vi.fn(),
  stats: vi.fn(),
  shared: vi.fn()
}));

vi.mock('@/api', () => ({
  api: mockApi,
  TOKEN_KEY: 'aster.token',
  ApiError: class ApiError extends Error {}
}));

import { useAuthStore } from '@/stores/auth';
import { useMemoriesStore } from '@/stores/memories';
import { useUiStore } from '@/stores/ui';

const user: UserProfile = { id: 'u1', email: 'a@b.com', displayName: '小洋', createdAt: '2026-01-01T00:00:00.000Z' };

function memory(id: string, happenedAt: string, patch: Partial<Memory> = {}): Memory {
  return { id, title: `标题${id}`, body: `内容${id}`, mood: 2, happenedAt, createdAt: happenedAt, ...patch };
}

beforeEach(() => {
  setActivePinia(createPinia());
  localStorage.clear();
  vi.clearAllMocks();
});

describe('auth store', () => {
  it('未登录时默认状态', async () => {
    const auth = useAuthStore();
    expect(auth.isLoggedIn).toBe(false);
    expect(auth.displayName).toBe('观星者');
    await auth.restore();
    expect(auth.ready).toBe(true);
    expect(mockApi.me).not.toHaveBeenCalled();
  });

  it('登录成功后持久化 token 与用户', async () => {
    mockApi.login.mockResolvedValue({ token: 'tk', user });
    const auth = useAuthStore();
    await auth.login('a@b.com', '123456');
    expect(auth.isLoggedIn).toBe(true);
    expect(auth.displayName).toBe('小洋');
    expect(auth.pending).toBe(false);
    expect(localStorage.getItem('aster.token')).toBe('tk');
  });

  it('登录失败写入错误并继续抛出', async () => {
    mockApi.login.mockRejectedValue(new Error('邮箱或密码不正确'));
    const auth = useAuthStore();
    await expect(auth.login('a@b.com', 'bad')).rejects.toThrow('邮箱或密码不正确');
    expect(auth.error).toBe('邮箱或密码不正确');
    expect(auth.isLoggedIn).toBe(false);
    expect(auth.pending).toBe(false);
  });

  it('注册成功与失败', async () => {
    mockApi.register.mockResolvedValueOnce({ token: 'tk2', user });
    const auth = useAuthStore();
    await auth.register('a@b.com', '123456', '小洋');
    expect(auth.isLoggedIn).toBe(true);
    expect(localStorage.getItem('aster.token')).toBe('tk2');

    auth.logout();
    mockApi.register.mockRejectedValueOnce(new Error('该邮箱已注册'));
    await expect(auth.register('a@b.com', '123456', '小洋')).rejects.toThrow('该邮箱已注册');
    expect(auth.error).toBe('该邮箱已注册');
  });

  it('restore 在有 token 时拉取用户，失败则登出', async () => {
    localStorage.setItem('aster.token', 'old');
    mockApi.me.mockResolvedValueOnce(user);
    const auth = useAuthStore();
    await auth.restore();
    expect(auth.isLoggedIn).toBe(true);
    expect(auth.ready).toBe(true);

    auth.logout();
    expect(localStorage.getItem('aster.token')).toBeNull();
    localStorage.setItem('aster.token', 'expired');
    mockApi.me.mockRejectedValueOnce(new Error('401'));
    // 模拟刷新页面：新的 Pinia 实例会重新从 localStorage 读取 token
    setActivePinia(createPinia());
    const next = useAuthStore();
    expect(next.token).toBe('expired');
    await next.restore();
    expect(next.isLoggedIn).toBe(false);
    expect(localStorage.getItem('aster.token')).toBeNull();
  });
});

describe('memories store', () => {
  it('load 拉取列表并支持缓存与强制刷新', async () => {
    const list = [memory('m1', '2026-11-01T00:00:00.000Z'), memory('m2', '2026-12-01T00:00:00.000Z')];
    mockApi.memories.mockResolvedValue(list);
    const store = useMemoriesStore();

    await store.load();
    expect(store.loaded).toBe(true);
    expect(store.count).toBe(2);
    expect(store.sorted.map((m) => m.id)).toEqual(['m2', 'm1']);
    expect(store.byId('m1')?.title).toBe('标题m1');
    expect(store.byId('nope')).toBeNull();

    await store.load();
    expect(mockApi.memories).toHaveBeenCalledTimes(1);
    await store.load(true);
    expect(mockApi.memories).toHaveBeenCalledTimes(2);
  });

  it('load 失败记录错误', async () => {
    mockApi.memories.mockRejectedValue(new Error('网络错误'));
    const store = useMemoriesStore();
    await store.load();
    expect(store.error).toBe('网络错误');
    expect(store.loading).toBe(false);
    expect(store.loaded).toBe(false);
  });

  it('create / update / remove / share / clear 维护本地列表', async () => {
    const store = useMemoriesStore();
    const m1 = memory('m1', '2026-11-01T00:00:00.000Z');
    const m2 = memory('m2', '2026-12-01T00:00:00.000Z');
    mockApi.createMemory.mockResolvedValueOnce(m1);
    await store.create({ title: m1.title, body: m1.body, mood: m1.mood, happenedAt: m1.happenedAt });
    expect(store.items.map((m) => m.id)).toEqual(['m1']);

    mockApi.updateMemory.mockResolvedValueOnce({ ...m1, title: '改过的标题' });
    await store.update('m1', { title: '改过的标题', body: m1.body, mood: 4, happenedAt: m1.happenedAt });
    expect(store.byId('m1')?.title).toBe('改过的标题');

    mockApi.createMemory.mockResolvedValueOnce(m2);
    await store.create({ title: m2.title, body: m2.body, mood: m2.mood, happenedAt: m2.happenedAt });
    expect(store.items).toHaveLength(2);

    mockApi.shareMemory.mockResolvedValueOnce({ token: 'abc', path: '/s/abc' });
    await expect(store.share('m1')).resolves.toEqual({ token: 'abc', path: '/s/abc' });

    mockApi.deleteMemory.mockResolvedValueOnce({ id: 'm1' });
    await store.remove('m1');
    expect(store.items.map((m) => m.id)).toEqual(['m2']);

    store.clear();
    expect(store.items).toHaveLength(0);
    expect(store.loaded).toBe(false);
  });
});

describe('ui store', () => {
  it('notify 显示消息并在 3.2 秒后自动消失', () => {
    vi.useFakeTimers();
    try {
      const ui = useUiStore();
      ui.notify('已保存');
      expect(ui.message).toBe('已保存');
      expect(ui.tone).toBe('info');
      ui.notify('出错了', 'error');
      expect(ui.tone).toBe('error');
      vi.advanceTimersByTime(3200);
      expect(ui.message).toBe('');

      ui.notify('再试一次');
      ui.clear();
      expect(ui.message).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });
});
