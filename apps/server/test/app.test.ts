import { beforeEach, describe, expect, it } from 'vitest';
import { createApp, computeStats, parseMemoryInput } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { hashPassword, newId, shareToken, verifyPassword } from '../src/auth.ts';
import type { AuthResult, Memory, ApiEnvelope } from '@aster/shared';

let db: Db;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = createDb(':memory:');
  app = createApp({ db, secret: 'test-secret' });
});

async function call<T>(path: string, init?: RequestInit & { token?: string }) {
  const headers = new Headers(init?.headers);
  if (init?.token) headers.set('Authorization', `Bearer ${init.token}`);
  if (init?.body) headers.set('Content-Type', 'application/json');
  const res = await app.request(path, { ...init, headers });
  const json = (await res.json()) as ApiEnvelope<T>;
  return { status: res.status, json };
}

async function register(email = 'star@aster.dev', displayName = '观星者') {
  const { json } = await call<AuthResult>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password: 'secret123', displayName })
  });
  return json.data;
}

const memoryPayload = {
  title: '第一次看到银河',
  body: '在山上待到凌晨两点，风很冷，但抬头的一瞬间什么都值了。',
  mood: 4,
  happenedAt: '2026-11-02T15:30:00.000Z'
};

describe('账号与鉴权', () => {
  it('健康检查返回 up', async () => {
    const { status, json } = await call<{ status: string }>('/api/health');
    expect(status).toBe(200);
    expect(json.data.status).toBe('up');
  });

  it('邮箱格式错误时返回 400', async () => {
    const { status, json } = await call('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'bad', password: 'secret123', displayName: 'x' })
    });
    expect(status).toBe(400);
    expect(json.message).toContain('邮箱');
  });

  it('密码过短时返回 400', async () => {
    const { status } = await call('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'a@b.co', password: '123', displayName: 'x' })
    });
    expect(status).toBe(400);
  });

  it('昵称为空时返回 400', async () => {
    const { status } = await call('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'a@b.co', password: 'secret123', displayName: '' })
    });
    expect(status).toBe(400);
  });

  it('注册成功返回 token 与用户资料', async () => {
    const { status, json } = await call<AuthResult>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'Star@Aster.dev', password: 'secret123', displayName: '小星' })
    });
    expect(status).toBe(201);
    expect(json.data.user.email).toBe('star@aster.dev');
    expect(json.data.user.displayName).toBe('小星');
    expect(json.data.token.split('.')).toHaveLength(3);
  });

  it('重复邮箱返回 409', async () => {
    await register();
    const { status } = await call('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'star@aster.dev', password: 'secret123', displayName: '另一位' })
    });
    expect(status).toBe(409);
  });

  it('登录成功后可读取 /api/me', async () => {
    await register();
    const login = await call<AuthResult>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'star@aster.dev', password: 'secret123' })
    });
    expect(login.status).toBe(200);
    const me = await call<{ email: string }>('/api/me', { token: login.json.data.token });
    expect(me.status).toBe(200);
    expect(me.json.data.email).toBe('star@aster.dev');
  });

  it('密码错误返回 401', async () => {
    await register();
    const { status } = await call('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'star@aster.dev', password: 'wrong-pass' })
    });
    expect(status).toBe(401);
  });

  it('未知邮箱返回 401', async () => {
    const { status } = await call('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'nobody@aster.dev', password: 'secret123' })
    });
    expect(status).toBe(401);
  });

  it('缺少 token 时 /api/me 返回 401', async () => {
    const { status } = await call('/api/me');
    expect(status).toBe(401);
  });

  it('伪造 token 返回 401', async () => {
    const { status } = await call('/api/me', { token: 'abc.def.ghi' });
    expect(status).toBe(401);
  });

  it('未知接口返回 404', async () => {
    const { status } = await call('/api/nope');
    expect(status).toBe(404);
  });
});

describe('记忆 CRUD', () => {
  it('未登录无法创建记忆', async () => {
    const { status } = await call('/api/memories', { method: 'POST', body: JSON.stringify(memoryPayload) });
    expect(status).toBe(401);
  });

  it('创建后可在列表中读到，并按时间倒序', async () => {
    const { token } = await register();
    const first = await call<Memory>('/api/memories', { method: 'POST', token, body: JSON.stringify(memoryPayload) });
    expect(first.status).toBe(201);
    await call('/api/memories', {
      method: 'POST',
      token,
      body: JSON.stringify({ ...memoryPayload, title: '更近的一天', happenedAt: '2026-12-01T10:00:00.000Z' })
    });

    const list = await call<Memory[]>('/api/memories', { token });
    expect(list.json.data).toHaveLength(2);
    expect(list.json.data[0]?.title).toBe('更近的一天');
  });

  it('标题为空返回 400', async () => {
    const { token } = await register();
    const { status } = await call('/api/memories', {
      method: 'POST',
      token,
      body: JSON.stringify({ ...memoryPayload, title: '   ' })
    });
    expect(status).toBe(400);
  });

  it('内容为空返回 400', async () => {
    const { token } = await register();
    const { status } = await call('/api/memories', {
      method: 'POST',
      token,
      body: JSON.stringify({ ...memoryPayload, body: '' })
    });
    expect(status).toBe(400);
  });

  it('情绪越界返回 400', async () => {
    const { token } = await register();
    const { status } = await call('/api/memories', {
      method: 'POST',
      token,
      body: JSON.stringify({ ...memoryPayload, mood: 9 })
    });
    expect(status).toBe(400);
  });

  it('时间格式非法返回 400', async () => {
    const { token } = await register();
    const { status } = await call('/api/memories', {
      method: 'POST',
      token,
      body: JSON.stringify({ ...memoryPayload, happenedAt: 'not-a-date' })
    });
    expect(status).toBe(400);
  });

  it('可以读取单条记忆', async () => {
    const { token } = await register();
    const created = await call<Memory>('/api/memories', { method: 'POST', token, body: JSON.stringify(memoryPayload) });
    const one = await call<Memory>(`/api/memories/${created.json.data.id}`, { token });
    expect(one.status).toBe(200);
    expect(one.json.data.title).toBe(memoryPayload.title);
  });

  it('读取他人记忆返回 404', async () => {
    const mine = await register('me@aster.dev');
    const other = await register('other@aster.dev');
    const created = await call<Memory>('/api/memories', { method: 'POST', token: mine.token, body: JSON.stringify(memoryPayload) });
    const { status } = await call(`/api/memories/${created.json.data.id}`, { token: other.token });
    expect(status).toBe(404);
  });

  it('可以更新记忆', async () => {
    const { token } = await register();
    const created = await call<Memory>('/api/memories', { method: 'POST', token, body: JSON.stringify(memoryPayload) });
    const updated = await call<Memory>(`/api/memories/${created.json.data.id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ ...memoryPayload, title: '改过的标题', mood: 1 })
    });
    expect(updated.status).toBe(200);
    expect(updated.json.data.title).toBe('改过的标题');
    expect(updated.json.data.mood).toBe(1);
  });

  it('删除后无法再读取', async () => {
    const { token } = await register();
    const created = await call<Memory>('/api/memories', { method: 'POST', token, body: JSON.stringify(memoryPayload) });
    const removed = await call<{ id: string }>(`/api/memories/${created.json.data.id}`, { method: 'DELETE', token });
    expect(removed.status).toBe(200);
    const after = await call(`/api/memories/${created.json.data.id}`, { token });
    expect(after.status).toBe(404);
  });
});

describe('分享与星象', () => {
  it('生成分享链接后匿名可读，且重复调用返回同一 token', async () => {
    const { token } = await register('share@aster.dev', '分享者');
    const created = await call<Memory>('/api/memories', { method: 'POST', token, body: JSON.stringify(memoryPayload) });
    const first = await call<{ token: string }>(`/api/memories/${created.json.data.id}/share`, { method: 'POST', token });
    const second = await call<{ token: string }>(`/api/memories/${created.json.data.id}/share`, { method: 'POST', token });
    expect(first.json.data.token).toBe(second.json.data.token);

    const shared = await call<{ displayName: string; title: string }>(`/api/share/${first.json.data.token}`);
    expect(shared.status).toBe(200);
    expect(shared.json.data.displayName).toBe('分享者');
    expect(shared.json.data.title).toBe(memoryPayload.title);
  });

  it('不存在的分享 token 返回 404', async () => {
    const { status } = await call('/api/share/unknown-token');
    expect(status).toBe(404);
  });

  it('星象统计聚合情绪、月份与连续天数', async () => {
    const { token } = await register();
    const today = new Date().toISOString();
    const yesterday = new Date(Date.now() - 86400000).toISOString();
    await call('/api/memories', { method: 'POST', token, body: JSON.stringify({ ...memoryPayload, mood: 4, happenedAt: today }) });
    await call('/api/memories', { method: 'POST', token, body: JSON.stringify({ ...memoryPayload, mood: 4, happenedAt: yesterday }) });

    const stats = await call<{ total: number; streakDays: number; dominantMood: number; months: unknown[] }>('/api/stats/sky', { token });
    expect(stats.json.data.total).toBe(2);
    expect(stats.json.data.streakDays).toBe(2);
    expect(stats.json.data.dominantMood).toBe(4);
    expect(stats.json.data.months).toHaveLength(6);
  });

  it('空账户的星象统计为 0', async () => {
    const { token } = await register();
    const stats = await call<{ total: number; dominantMood: null; firstAt: null }>('/api/stats/sky', { token });
    expect(stats.json.data.total).toBe(0);
    expect(stats.json.data.dominantMood).toBeNull();
    expect(stats.json.data.firstAt).toBeNull();
  });
});

describe('纯函数', () => {
  it('parseMemoryInput 规整输入并转换时间', () => {
    const parsed = parseMemoryInput({ ...memoryPayload, title: '  标题  ', mood: '3' });
    expect('value' in parsed).toBe(true);
    if ('value' in parsed) {
      expect(parsed.value.title).toBe('标题');
      expect(parsed.value.mood).toBe(3);
    }
  });

  it('parseMemoryInput 拒绝非对象与超长标题', () => {
    expect(parseMemoryInput(null)).toEqual({ error: '请求体必须是 JSON 对象' });
    expect('error' in parseMemoryInput({ ...memoryPayload, title: 'x'.repeat(61) })).toBe(true);
    expect('error' in parseMemoryInput({ ...memoryPayload, body: 'x'.repeat(4001) })).toBe(true);
  });

  it('computeStats 在只有昨天记录时仍保留连续天数', () => {
    const today = new Date('2026-12-22T12:00:00.000Z');
    const stats = computeStats([{ mood: 2, happened_at: '2026-12-21T08:00:00.000Z' }], today);
    expect(stats.streakDays).toBe(1);
  });

  it('computeStats 在没有近期记录时连续天数为 0', () => {
    const stats = computeStats([{ mood: 2, happened_at: '2025-01-01T08:00:00.000Z' }], new Date('2026-12-22T12:00:00.000Z'));
    expect(stats.streakDays).toBe(0);
  });

  it('密码哈希可验证且错误密码失败', () => {
    const stored = hashPassword('secret123');
    expect(stored).toContain(':');
    expect(verifyPassword('secret123', stored)).toBe(true);
    expect(verifyPassword('secret124', stored)).toBe(false);
    expect(verifyPassword('secret123', 'broken')).toBe(false);
  });

  it('ID 与分享 token 具备足够随机性', () => {
    expect(newId('mem')).toMatch(/^mem_/);
    expect(newId('mem')).not.toBe(newId('mem'));
    expect(shareToken()).not.toBe(shareToken());
  });
});
