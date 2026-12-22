import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import type { Component } from 'vue';
import type { Memory, SkyStats, UserProfile } from '@aster/shared';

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

import ArchiveView from '@/views/ArchiveView.vue';
import LoginView from '@/views/LoginView.vue';
import MemoryFormView from '@/views/MemoryFormView.vue';
import NotFoundView from '@/views/NotFoundView.vue';
import RegisterView from '@/views/RegisterView.vue';
import ReportView from '@/views/ReportView.vue';
import SharedView from '@/views/SharedView.vue';
import SkyView from '@/views/SkyView.vue';
import { useAuthStore } from '@/stores/auth';
import { atRouter } from './router';

const user: UserProfile = { id: 'u1', email: 'a@b.com', displayName: '小洋', createdAt: '2026-01-01T00:00:00.000Z' };

const memory: Memory = {
  id: 'm1',
  title: '外婆的桂花糕',
  body: '甜味和蒸汽一起涌出来。',
  mood: 2,
  happenedAt: new Date(2026, 9, 5, 11, 0).toISOString(),
  createdAt: new Date(2026, 9, 5, 11, 0).toISOString()
};

function makeStats(patch: Partial<SkyStats> = {}): SkyStats {
  return {
    total: 1,
    moods: [
      { mood: 0, count: 0 },
      { mood: 1, count: 0 },
      { mood: 2, count: 1 },
      { mood: 3, count: 0 },
      { mood: 4, count: 0 }
    ],
    months: [
      { month: '2026-11', count: 0 },
      { month: '2026-12', count: 1 }
    ],
    streakDays: 1,
    dominantMood: 2,
    firstAt: memory.happenedAt,
    lastAt: memory.happenedAt,
    ...patch
  };
}

let pinia = createPinia();

async function mountView(component: Component, path: string, options: { global?: Record<string, unknown> } = {}) {
  const router = await atRouter(path);
  return mount(component, {
    global: { plugins: [pinia, router], ...(options.global ?? {}) }
  });
}

beforeEach(() => {
  pinia = createPinia();
  setActivePinia(pinia);
  localStorage.clear();
  vi.clearAllMocks();
});

describe('NotFoundView', () => {
  it('展示 404 与当前路径', async () => {
    const wrapper = await mountView(NotFoundView, '/nope/abc');
    expect(wrapper.find('.missing__code').text()).toBe('404');
    expect(wrapper.text()).toContain('/nope/abc');
  });
});

describe('LoginView', () => {
  it('空表单与缺密码时本地校验', async () => {
    const wrapper = await mountView(LoginView, '/login');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.find('.form__error').text()).toBe('请输入邮箱');
    await wrapper.find('input[name="email"]').setValue('a@b.com');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.find('.form__error').text()).toBe('请输入密码');
    expect(mockApi.login).not.toHaveBeenCalled();
  });

  it('登录成功后按 redirect 跳转', async () => {
    mockApi.login.mockResolvedValue({ token: 'tk', user });
    const wrapper = await mountView(LoginView, '/login?redirect=/report');
    await wrapper.find('input[name="email"]').setValue(' a@b.com ');
    await wrapper.find('input[name="password"]').setValue('123456');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mockApi.login).toHaveBeenCalledWith('a@b.com', '123456');
    expect(useAuthStore().isLoggedIn).toBe(true);
    expect(wrapper.vm.$router.currentRoute.value.path).toBe('/report');
  });

  it('登录失败展示 store 中的错误信息', async () => {
    mockApi.login.mockRejectedValue(new Error('邮箱或密码不正确'));
    const wrapper = await mountView(LoginView, '/login');
    await wrapper.find('input[name="email"]').setValue('a@b.com');
    await wrapper.find('input[name="password"]').setValue('badpass');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('.form__error').text()).toBe('邮箱或密码不正确');
  });
});

describe('RegisterView', () => {
  it('逐项校验昵称、邮箱、密码与确认密码', async () => {
    const wrapper = await mountView(RegisterView, '/register');
    const submit = () => wrapper.find('form').trigger('submit');

    await submit();
    expect(wrapper.find('.form__error').text()).toBe('昵称需为 1-20 个字符');

    await wrapper.find('input[name="displayName"]').setValue('小洋');
    await wrapper.find('input[name="email"]').setValue('bad-email');
    await submit();
    expect(wrapper.find('.form__error').text()).toBe('邮箱格式不正确');

    await wrapper.find('input[name="email"]').setValue('a@b.com');
    await wrapper.find('input[name="password"]').setValue('123');
    await submit();
    expect(wrapper.find('.form__error').text()).toBe('密码至少 6 位');

    await wrapper.find('input[name="password"]').setValue('123456');
    await wrapper.find('input[name="confirm"]').setValue('654321');
    await submit();
    expect(wrapper.find('.form__error').text()).toBe('两次输入的密码不一致');
    expect(mockApi.register).not.toHaveBeenCalled();
  });

  it('注册成功后自动登录并跳转首页', async () => {
    mockApi.register.mockResolvedValue({ token: 'tk', user });
    const wrapper = await mountView(RegisterView, '/register');
    await wrapper.find('input[name="displayName"]').setValue(' 小洋 ');
    await wrapper.find('input[name="email"]').setValue('a@b.com');
    await wrapper.find('input[name="password"]').setValue('123456');
    await wrapper.find('input[name="confirm"]').setValue('123456');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mockApi.register).toHaveBeenCalledWith('a@b.com', '123456', '小洋');
    expect(wrapper.vm.$router.currentRoute.value.path).toBe('/');
  });

  it('注册失败展示服务端错误', async () => {
    mockApi.register.mockRejectedValue(new Error('该邮箱已注册'));
    const wrapper = await mountView(RegisterView, '/register');
    await wrapper.find('input[name="displayName"]').setValue('小洋');
    await wrapper.find('input[name="email"]').setValue('a@b.com');
    await wrapper.find('input[name="password"]').setValue('123456');
    await wrapper.find('input[name="confirm"]').setValue('123456');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('.form__error').text()).toBe('该邮箱已注册');
  });
});

describe('MemoryFormView', () => {
  it('新建模式：校验后创建记忆并跳回星图定位新星', async () => {
    const created = { ...memory, id: 'new1', title: '新的星', body: '新的内容', mood: 4 as const };
    mockApi.createMemory.mockResolvedValue(created);
    const wrapper = await mountView(MemoryFormView, '/memory/new');

    expect(wrapper.text()).toContain('此刻，你想记住什么');
    expect((wrapper.find('input[name="happenedAt"]').element as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

    await wrapper.find('form').trigger('submit');
    expect(wrapper.find('.form__error').text()).toBe('请给这颗星起一个名字');

    await wrapper.find('input[name="title"]').setValue('新的星');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.find('.form__error').text()).toBe('记忆内容不能为空');

    await wrapper.find('textarea[name="body"]').setValue('新的内容');
    const radios = wrapper.findAll('[role="radio"]');
    await radios[4]!.trigger('click');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mockApi.createMemory).toHaveBeenCalledWith(
      expect.objectContaining({ title: '新的星', body: '新的内容', mood: 4 })
    );
    expect(wrapper.vm.$router.currentRoute.value.fullPath).toBe('/?star=new1');
  });

  it('编辑模式：回填已有记忆并提交更新', async () => {
    mockApi.memories.mockResolvedValue([memory]);
    mockApi.updateMemory.mockResolvedValue({ ...memory, title: '改过的桂花糕' });
    const wrapper = await mountView(MemoryFormView, '/memory/m1/edit');
    await flushPromises();

    expect((wrapper.find('input[name="title"]').element as HTMLInputElement).value).toBe('外婆的桂花糕');
    expect((wrapper.find('textarea[name="body"]').element as HTMLTextAreaElement).value).toBe('甜味和蒸汽一起涌出来。');
    expect(wrapper.text()).toContain('修改这颗星');

    await wrapper.find('input[name="title"]').setValue('改过的桂花糕');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mockApi.updateMemory).toHaveBeenCalledWith('m1', expect.objectContaining({ title: '改过的桂花糕' }));
    expect(wrapper.vm.$router.currentRoute.value.fullPath).toBe('/?star=m1');
  });

  it('编辑模式：保存失败时提示错误', async () => {
    mockApi.memories.mockResolvedValue([memory]);
    mockApi.updateMemory.mockRejectedValue(new Error('无权限'));
    const wrapper = await mountView(MemoryFormView, '/memory/m1/edit');
    await flushPromises();
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('.form__error').text()).toBe('无权限');
  });

  it('编辑模式：找不到记忆时展示空状态', async () => {
    mockApi.memories.mockResolvedValue([]);
    const wrapper = await mountView(MemoryFormView, '/memory/ghost/edit');
    await flushPromises();
    expect(wrapper.text()).toContain('没有找到这颗星');
    expect(mockApi.memories).toHaveBeenCalledTimes(2);
  });
});

describe('SharedView', () => {
  it('成功加载时展示公开记忆与作者', async () => {
    mockApi.shared.mockResolvedValue({
      title: '一个人的末班车',
      body: '车厢很空。',
      mood: 0,
      happenedAt: memory.happenedAt,
      displayName: '小洋'
    });
    const wrapper = await mountView(SharedView, '/s/tok-1');
    await flushPromises();
    expect(mockApi.shared).toHaveBeenCalledWith('tok-1');
    expect(wrapper.text()).toContain('一个人的末班车');
    expect(wrapper.text()).toContain('车厢很空。');
    expect(wrapper.text()).toContain('小洋');
    expect(wrapper.text()).toContain('沉静');
  });

  it('分享失效时展示空状态', async () => {
    mockApi.shared.mockRejectedValue(new Error('分享链接不存在'));
    const wrapper = await mountView(SharedView, '/s/bad');
    await flushPromises();
    expect(wrapper.text()).toContain('这颗星已经不在原来的位置');
    expect(wrapper.text()).toContain('分享链接不存在');
  });

  it('缺少 token 时直接报错', async () => {
    const wrapper = await mountView(SharedView, '/s/');
    await flushPromises();
    expect(mockApi.shared).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('这颗星已经不在原来的位置');
  });
});

describe('ReportView', () => {
  it('渲染统计卡、图表与星象解读', async () => {
    mockApi.stats.mockResolvedValue(makeStats({ total: 7, streakDays: 3 }));
    const wrapper = await mountView(ReportView, '/report');
    await flushPromises();
    expect(wrapper.text()).toContain('你的星空正在这样生长');
    expect(wrapper.text()).toContain('7');
    expect(wrapper.text()).toContain('连续 3 天');
    expect(wrapper.findAll('.bars .bar')).toHaveLength(2);
    expect(wrapper.findAll('.tones li')).toHaveLength(5);
  });

  it('接口失败展示错误信息', async () => {
    mockApi.stats.mockRejectedValue(new Error('星象暂时不可读'));
    const wrapper = await mountView(ReportView, '/report');
    await flushPromises();
    expect(wrapper.find('.state--error').text()).toBe('星象暂时不可读');
  });
});

describe('ArchiveView', () => {
  it('渲染记忆列表、支持搜索与点击回到星图', async () => {
    mockApi.memories.mockResolvedValue([memory]);
    const wrapper = await mountView(ArchiveView, '/archive');
    await flushPromises();
    expect(wrapper.findAll('.entry')).toHaveLength(1);
    expect(wrapper.text()).toContain('1 颗星');

    await wrapper.find('.search input').setValue('不存在');
    await flushPromises();
    expect(wrapper.text()).toContain('没有找到符合条件的记忆');

    await wrapper.find('.search input').setValue('桂花');
    await flushPromises();
    expect(wrapper.findAll('.entry')).toHaveLength(1);

    await wrapper.find('.entry').trigger('click');
    await flushPromises();
    expect(wrapper.vm.$router.currentRoute.value.fullPath).toBe('/?star=m1');
  });

  it('支持按情绪筛选、删除与导出 JSON', async () => {
    mockApi.memories.mockResolvedValue([memory]);
    mockApi.deleteMemory.mockResolvedValue({ id: 'm1' });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));

    const wrapper = await mountView(ArchiveView, '/archive');
    await flushPromises();

    // 选择「沉静」后，唯一一条「温暖」记忆被筛掉
    await wrapper.findAll('.chips button')[1]!.trigger('click');
    expect(wrapper.findAll('.entry')).toHaveLength(0);
    await wrapper.findAll('.chips button')[0]!.trigger('click');
    expect(wrapper.findAll('.entry')).toHaveLength(1);

    await wrapper.find('.toolbar .btn').trigger('click');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');

    await wrapper.find('.entry__action').trigger('click');
    await flushPromises();
    expect(mockApi.deleteMemory).toHaveBeenCalledWith('m1');
    expect(wrapper.text()).toContain('没有找到符合条件的记忆');

    confirmSpy.mockRestore();
    clickSpy.mockRestore();
  });
});

describe('SkyView', () => {
  it('未登录时展示演示星图与五个情绪图例', async () => {
    const wrapper = await mountView(SkyView, '/', {
      global: { stubs: { StarIsland: true, MemoryCard: true } }
    });
    expect(wrapper.text()).toContain('写成星空');
    expect(wrapper.text()).toContain('演示星图');
    expect(wrapper.findAll('.sky__legend li')).toHaveLength(5);
    expect(mockApi.memories).not.toHaveBeenCalled();
  });

  it('登录后加载记忆与星象统计', async () => {
    mockApi.memories.mockResolvedValue([memory]);
    mockApi.stats.mockResolvedValue(makeStats({ total: 1, streakDays: 4 }));
    const auth = useAuthStore();
    auth.token = 'tk';
    auth.user = user;

    const wrapper = await mountView(SkyView, '/', {
      global: { stubs: { StarIsland: true, MemoryCard: true } }
    });
    await flushPromises();
    expect(mockApi.memories).toHaveBeenCalledTimes(1);
    expect(mockApi.stats).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain('连续观星');
  });
});
