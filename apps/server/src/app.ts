import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Context } from 'hono';
import {
  MAX_BODY,
  MAX_TITLE,
  type ApiEnvelope,
  type Memory,
  type MemoryInput,
  type Mood,
  type SkyStats,
  type UserProfile
} from '@aster/shared';
import type { Db } from './db.ts';
import { createToken, hashPassword, newId, readToken, shareToken, verifyPassword } from './auth.ts';

export interface AppOptions {
  db: Db;
  secret: string;
  /** 允许的跨域来源，默认允许全部（生产部署同源时可收紧）。 */
  origin?: string;
}

type Vars = { userId: string };

const moods = [0, 1, 2, 3, 4] as const;

export function ok<T>(data: T, message = 'ok'): ApiEnvelope<T> {
  return { code: 0, message, data };
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  created_at: string;
}

interface MemoryRow {
  id: string;
  user_id: string;
  title: string;
  body: string;
  mood: number;
  happened_at: string;
  share_token: string | null;
  created_at: string;
}

const toProfile = (row: UserRow): UserProfile => ({
  id: row.id,
  email: row.email,
  displayName: row.display_name,
  createdAt: row.created_at
});

const toMemory = (row: MemoryRow): Memory => ({
  id: row.id,
  title: row.title,
  body: row.body,
  mood: clampMood(row.mood),
  happenedAt: row.happened_at,
  createdAt: row.created_at,
  shareToken: row.share_token
});

function clampMood(value: number): Mood {
  const rounded = Math.round(value);
  return (rounded < 0 ? 0 : rounded > 4 ? 4 : rounded) as Mood;
}

/** 校验并规整记忆输入；返回错误信息或规范化数据。 */
export function parseMemoryInput(raw: unknown): { error: string } | { value: MemoryInput } {
  if (!raw || typeof raw !== 'object') return { error: '请求体必须是 JSON 对象' };
  const input = raw as Record<string, unknown>;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const body = typeof input.body === 'string' ? input.body.trim() : '';
  const mood = Number(input.mood);
  const happenedAt = typeof input.happenedAt === 'string' ? input.happenedAt : '';

  if (title.length === 0) return { error: '请给这颗星起一个名字' };
  if (title.length > MAX_TITLE) return { error: `标题不能超过 ${MAX_TITLE} 个字符` };
  if (body.length === 0) return { error: '记忆内容不能为空' };
  if (body.length > MAX_BODY) return { error: `内容不能超过 ${MAX_BODY} 个字符` };
  if (!Number.isFinite(mood) || mood < 0 || mood > 4) return { error: '情绪值必须在 0 到 4 之间' };
  if (!/^\d{4}-\d{2}-\d{2}/.test(happenedAt) || Number.isNaN(Date.parse(happenedAt))) {
    return { error: '发生时间格式不正确' };
  }

  return {
    value: {
      title,
      body,
      mood: clampMood(mood),
      happenedAt: new Date(happenedAt).toISOString()
    }
  };
}

/** 统计纯函数：便于单元测试，不依赖数据库。 */
export function computeStats(rows: Array<{ mood: number; happened_at: string }>, today = new Date()): SkyStats {
  const sorted = [...rows].sort((a, b) => a.happened_at.localeCompare(b.happened_at));
  const moodCounts = new Map<number, number>();
  const monthCounts = new Map<string, number>();

  for (const row of sorted) {
    const mood = clampMood(row.mood);
    moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1);
    const month = row.happened_at.slice(0, 7);
    monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);
  }

  const months: Array<{ month: string; count: number }> = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    months.push({ month: key, count: monthCounts.get(key) ?? 0 });
  }

  const days = new Set(sorted.map((r) => r.happened_at.slice(0, 10)));
  const dayKey = (d: Date) => d.toISOString().slice(0, 10);
  const cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (!days.has(dayKey(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  let streakDays = 0;
  while (days.has(dayKey(cursor))) {
    streakDays += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  let dominantMood: Mood | null = null;
  let best = 0;
  for (const mood of moods) {
    const count = moodCounts.get(mood) ?? 0;
    if (count > best) {
      best = count;
      dominantMood = mood;
    }
  }

  return {
    total: sorted.length,
    moods: moods.map((mood) => ({ mood, count: moodCounts.get(mood) ?? 0 })),
    months,
    streakDays,
    dominantMood,
    firstAt: sorted[0]?.happened_at ?? null,
    lastAt: sorted[sorted.length - 1]?.happened_at ?? null
  };
}

export function createApp({ db, secret, origin = '*' }: AppOptions) {
  const app = new Hono<{ Variables: Vars }>();

  app.use('/api/*', cors({ origin, allowHeaders: ['Content-Type', 'Authorization'], allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] }));

  app.onError((err, c) => {
    console.error('[api]', err);
    return c.json({ code: 500, message: '服务器打了个盹，请稍后再试', data: null }, 500);
  });

  app.notFound((c) => c.json({ code: 404, message: '接口不存在', data: null }, 404));

  const userById = (id: string) => db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  const memoryById = (id: string) => db.prepare('SELECT * FROM memories WHERE id = ?').get(id) as MemoryRow | undefined;

  /** 解析 Bearer Token，挂载 userId。 */
  async function auth(c: Context<{ Variables: Vars }>, next: () => Promise<void>) {
    const header = c.req.header('Authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const userId = token ? await readToken(token, secret) : null;
    if (!userId || !userById(userId)) {
      return c.json({ code: 401, message: '请先登录', data: null }, 401);
    }
    c.set('userId', userId);
    await next();
  }

  app.get('/api/health', (c) => c.json(ok({ status: 'up', time: new Date().toISOString() })));

  // ---------- 账号 ----------
  app.post('/api/auth/register', async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ code: 400, message: '邮箱格式不正确', data: null }, 400);
    if (password.length < 6) return c.json({ code: 400, message: '密码至少 6 位', data: null }, 400);
    if (displayName.length < 1 || displayName.length > 20) return c.json({ code: 400, message: '昵称需为 1-20 个字符', data: null }, 400);
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
      return c.json({ code: 409, message: '这个邮箱已经看过星空了', data: null }, 409);
    }

    const row: UserRow = {
      id: newId('usr'),
      email,
      password_hash: hashPassword(password),
      display_name: displayName,
      created_at: new Date().toISOString()
    };
    db.prepare('INSERT INTO users (id, email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?, ?)').run(
      row.id,
      row.email,
      row.password_hash,
      row.display_name,
      row.created_at
    );

    return c.json(ok({ token: await createToken(row.id, secret), user: toProfile(row) }, '注册成功'), 201);
  });

  app.post('/api/auth/login', async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      return c.json({ code: 401, message: '邮箱或密码不正确', data: null }, 401);
    }
    return c.json(ok({ token: await createToken(row.id, secret), user: toProfile(row) }, '欢迎回到星空'));
  });

  app.get('/api/me', auth, (c) => {
    const row = userById(c.get('userId'))!;
    return c.json(ok(toProfile(row)));
  });

  // ---------- 记忆 ----------
  app.get('/api/memories', auth, (c) => {
    const rows = db
      .prepare('SELECT * FROM memories WHERE user_id = ? ORDER BY happened_at DESC')
      .all(c.get('userId')) as unknown as MemoryRow[];
    return c.json(ok(rows.map(toMemory)));
  });

  app.post('/api/memories', auth, async (c) => {
    const parsed = parseMemoryInput(await c.req.json().catch(() => ({})));
    if ('error' in parsed) return c.json({ code: 400, message: parsed.error, data: null }, 400);

    const row: MemoryRow = {
      id: newId('mem'),
      user_id: c.get('userId'),
      title: parsed.value.title,
      body: parsed.value.body,
      mood: parsed.value.mood,
      happened_at: parsed.value.happenedAt,
      share_token: null,
      created_at: new Date().toISOString()
    };
    db.prepare(
      'INSERT INTO memories (id, user_id, title, body, mood, happened_at, share_token, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(row.id, row.user_id, row.title, row.body, row.mood, row.happened_at, row.share_token, row.created_at);

    return c.json(ok(toMemory(row), '这颗星已经亮起'), 201);
  });

  app.get('/api/memories/:id', auth, (c) => {
    const row = memoryById(c.req.param('id') ?? '');
    if (!row || row.user_id !== c.get('userId')) return c.json({ code: 404, message: '没有找到这颗星', data: null }, 404);
    return c.json(ok(toMemory(row)));
  });

  app.patch('/api/memories/:id', auth, async (c) => {
    const row = memoryById(c.req.param('id') ?? '');
    if (!row || row.user_id !== c.get('userId')) return c.json({ code: 404, message: '没有找到这颗星', data: null }, 404);

    const parsed = parseMemoryInput(await c.req.json().catch(() => ({})));
    if ('error' in parsed) return c.json({ code: 400, message: parsed.error, data: null }, 400);

    db.prepare('UPDATE memories SET title = ?, body = ?, mood = ?, happened_at = ? WHERE id = ?').run(
      parsed.value.title,
      parsed.value.body,
      parsed.value.mood,
      parsed.value.happenedAt,
      row.id
    );
    return c.json(ok(toMemory({ ...row, ...{ title: parsed.value.title, body: parsed.value.body, mood: parsed.value.mood, happened_at: parsed.value.happenedAt } }), '星光已更新'));
  });

  app.delete('/api/memories/:id', auth, (c) => {
    const row = memoryById(c.req.param('id') ?? '');
    if (!row || row.user_id !== c.get('userId')) return c.json({ code: 404, message: '没有找到这颗星', data: null }, 404);
    db.prepare('DELETE FROM memories WHERE id = ?').run(row.id);
    return c.json(ok({ id: row.id }, '这颗星回归夜空'));
  });

  // ---------- 分享 ----------
  app.post('/api/memories/:id/share', auth, (c) => {
    const row = memoryById(c.req.param('id') ?? '');
    if (!row || row.user_id !== c.get('userId')) return c.json({ code: 404, message: '没有找到这颗星', data: null }, 404);

    const token = row.share_token ?? shareToken();
    if (!row.share_token) db.prepare('UPDATE memories SET share_token = ? WHERE id = ?').run(token, row.id);
    return c.json(ok({ token, path: `/s/${token}` }, '分享链接已生成'));
  });

  app.get('/api/share/:token', (c) => {
    const row = db.prepare('SELECT * FROM memories WHERE share_token = ?').get(c.req.param('token')) as MemoryRow | undefined;
    if (!row) return c.json({ code: 404, message: '这颗星已经熄灭', data: null }, 404);
    const owner = userById(row.user_id);
    return c.json(
      ok({
        title: row.title,
        body: row.body,
        mood: clampMood(row.mood),
        happenedAt: row.happened_at,
        displayName: owner?.display_name ?? '匿名观星者'
      }, 'ok')
    );
  });

  // ---------- 星象 ----------
  app.get('/api/stats/sky', auth, (c) => {
    const rows = db.prepare('SELECT mood, happened_at FROM memories WHERE user_id = ?').all(c.get('userId')) as unknown as Array<{
      mood: number;
      happened_at: string;
    }>;
    return c.json(ok(computeStats(rows)));
  });

  return app;
}
