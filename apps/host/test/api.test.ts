import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, TOKEN_KEY } from '@/api';

const fetchMock = vi.fn();

function reply(body: unknown, ok = true, status = 200) {
  fetchMock.mockResolvedValueOnce({
    ok,
    status,
    json: async () => body
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api 请求层', () => {
  it('成功时解包 data 并附带 Bearer token', async () => {
    localStorage.setItem(TOKEN_KEY, 'tk');
    reply({ code: 0, message: 'ok', data: { id: 'u1' } });

    await expect(api.me()).resolves.toEqual({ id: 'u1' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/me');
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer tk');
    expect((init.headers as Headers).get('Content-Type')).toBeNull();
  });

  it('POST 请求写入 JSON 与 Content-Type', async () => {
    reply({ code: 0, message: 'ok', data: { token: 't', user: { id: 'u1' } } });

    await api.login('a@b.com', '123456');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/login');
    expect(init.method).toBe('POST');
    expect((init.headers as Headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@b.com', password: '123456' });
  });

  it('业务错误码抛出带 message 的 ApiError', async () => {
    reply({ code: 400, message: '邮箱格式不正确', data: null }, false, 400);
    await expect(api.register('x', '123456', 'n')).rejects.toMatchObject({
      name: 'ApiError',
      code: 400,
      message: '邮箱格式不正确'
    });
  });

  it('非 JSON 响应回退到 HTTP 状态提示', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error('bad json');
      }
    });
    await expect(api.stats()).rejects.toThrow('请求失败（502）');
  });

  it('网络异常抛出 code -1', async () => {
    fetchMock.mockRejectedValueOnce(new Error('fail'));
    const error = await api.memories().catch((err) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe(-1);
    expect(error.message).toContain('无法连接');
  });

  it('各接口使用正确的路径与方法', async () => {
    const ok = { code: 0, message: 'ok', data: null };
    reply(ok);
    await api.memories();
    reply(ok);
    await api.createMemory({ title: 't', body: 'b', mood: 2, happenedAt: '2026-01-01T00:00:00.000Z' });
    reply(ok);
    await api.updateMemory('m1', { title: 't', body: 'b', mood: 2, happenedAt: '2026-01-01T00:00:00.000Z' });
    reply(ok);
    await api.deleteMemory('m1');
    reply(ok);
    await api.shareMemory('m1');
    reply(ok);
    await api.shared('tok');

    const calls = fetchMock.mock.calls.map(([url, init]) => `${(init as RequestInit).method ?? 'GET'} ${url}`);
    expect(calls).toEqual([
      'GET /api/memories',
      'POST /api/memories',
      'PATCH /api/memories/m1',
      'DELETE /api/memories/m1',
      'POST /api/memories/m1/share',
      'GET /api/share/tok'
    ]);
  });
});
