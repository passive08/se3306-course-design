import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import type { Memory } from '@aster/shared';

const fed = vi.hoisted(() => ({ loadRemote: vi.fn() }));
vi.mock('@module-federation/runtime', () => ({ loadRemote: fed.loadRemote }));

import AppNav from '@/components/AppNav.vue';
import AuthLayout from '@/components/AuthLayout.vue';
import MemoryCard from '@/components/MemoryCard.vue';
import MoodPicker from '@/components/MoodPicker.vue';
import StarIsland from '@/components/StarIsland.vue';
import { useAuthStore } from '@/stores/auth';
import { atRouter, makeRouter } from './router';

const memory: Memory = {
  id: 'm1',
  title: '雨停在窗外',
  body: '咖啡馆的玻璃上全是水痕。',
  mood: 2,
  happenedAt: new Date(2026, 9, 5, 11, 0).toISOString(),
  createdAt: new Date(2026, 9, 5, 11, 0).toISOString()
};

beforeEach(() => {
  setActivePinia(createPinia());
  localStorage.clear();
  fed.loadRemote.mockReset();
});

describe('MoodPicker', () => {
  it('渲染五档情绪并高亮当前值', () => {
    const wrapper = mount(MoodPicker, { props: { modelValue: 2 } });
    const radios = wrapper.findAll('[role="radio"]');
    expect(radios).toHaveLength(5);
    expect(radios[2]!.attributes('aria-checked')).toBe('true');
    expect(radios[2]!.classes()).toContain('is-active');
    expect(wrapper.text()).toContain('温暖');
  });

  it('点击后发出 update:modelValue', async () => {
    const wrapper = mount(MoodPicker, { props: { modelValue: 2 } });
    await wrapper.findAll('[role="radio"]')[4]!.trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([4]);
  });
});

describe('MemoryCard', () => {
  it('展示记忆内容并透出所有者操作事件', async () => {
    const wrapper = mount(MemoryCard, { props: { memory, owned: true } });
    expect(wrapper.text()).toContain('雨停在窗外');
    expect(wrapper.text()).toContain('2026 年 10 月 5 日');
    expect(wrapper.text()).toContain('温暖');
    expect(wrapper.text()).not.toContain('展开全文');

    const buttons = wrapper.findAll('.card__actions button');
    expect(buttons.map((b) => b.text())).toEqual(['生成分享链接', '编辑', '删除']);
    await buttons[0]!.trigger('click');
    await buttons[1]!.trigger('click');
    await buttons[2]!.trigger('click');
    await wrapper.find('.card__close').trigger('click');

    expect(wrapper.emitted('share')?.[0]).toEqual(['m1']);
    expect(wrapper.emitted('edit')?.[0]).toEqual(['m1']);
    expect(wrapper.emitted('delete')?.[0]).toEqual(['m1']);
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('长文本可展开收起，非所有者不显示操作区', async () => {
    const longMemory = { ...memory, body: '很长的一段记忆。'.repeat(40) };
    const wrapper = mount(MemoryCard, { props: { memory: longMemory } });
    expect(wrapper.find('.card__actions').exists()).toBe(false);
    expect(wrapper.text()).toContain('这是一颗来自公开分享的星');

    const more = wrapper.find('.card__more');
    expect(more.text()).toBe('展开全文');
    expect(wrapper.find('.card__body').classes()).toContain('is-clamped');
    await more.trigger('click');
    expect(wrapper.find('.card__more').text()).toBe('收起');
    expect(wrapper.find('.card__body').classes()).not.toContain('is-clamped');
  });
});

describe('AppNav', () => {
  it('未登录时展示登录与注册入口', async () => {
    const router = await atRouter('/');
    const wrapper = mount(AppNav, { global: { plugins: [router] } });
    expect(wrapper.find('.nav').classes()).toContain('nav--overlay');
    expect(wrapper.text()).toContain('登录');
    expect(wrapper.text()).toContain('开始观星');
    expect(wrapper.find('.nav__logout').exists()).toBe(false);
  });

  it('登录后展示昵称，退出会清空状态并回到首页', async () => {
    const router = await atRouter('/archive');
    const auth = useAuthStore();
    auth.token = 'tk';
    auth.user = { id: 'u1', email: 'a@b.com', displayName: '小洋', createdAt: '2026-01-01T00:00:00.000Z' };

    const wrapper = mount(AppNav, { global: { plugins: [router] } });
    expect(wrapper.find('.nav').classes()).not.toContain('nav--overlay');
    expect(wrapper.find('.nav__user').text()).toBe('小洋');

    await wrapper.find('.nav__logout').trigger('click');
    await flushPromises();
    expect(auth.isLoggedIn).toBe(false);
    expect(router.currentRoute.value.path).toBe('/');
  });
});

describe('AuthLayout', () => {
  it('渲染标题、默认插槽与页脚插槽', () => {
    const wrapper = mount(AuthLayout, {
      props: { kicker: 'WELCOME BACK', title: '欢迎回来', subtitle: '副标题' },
      slots: { default: '<form class="demo-form">表单</form>', foot: '<span class="demo-foot">页脚</span>' },
      global: { plugins: [makeRouter()] }
    });
    expect(wrapper.find('.auth__card-title').text()).toBe('欢迎回来');
    expect(wrapper.find('.demo-form').exists()).toBe(true);
    expect(wrapper.find('.demo-foot').exists()).toBe(true);
    expect(wrapper.findAll('.auth__star')).toHaveLength(46);
  });
});

describe('StarIsland 跨框架挂载桥', () => {
  it('加载成功后 mount / update / unmount 生命周期完整', async () => {
    const handle = { update: vi.fn(), unmount: vi.fn() };
    const mountFactory = vi.fn(() => handle);
    fed.loadRemote.mockResolvedValue({ mount: mountFactory });

    const wrapper = mount(StarIsland, { props: { memories: [memory], selectedId: null } });
    await flushPromises();

    expect(fed.loadRemote).toHaveBeenCalledWith('star-remote/mount');
    expect(mountFactory).toHaveBeenCalledTimes(1);
    const [el, props] = mountFactory.mock.calls[0] as unknown as [HTMLElement, Record<string, unknown>];
    expect(el).toBe(wrapper.find('.island__host').element);
    expect(props.memories).toEqual([memory]);
    expect(props.selectedId).toBeNull();
    expect(wrapper.find('.island__host').classes()).toContain('is-ready');

    // 宿主回调远程 onSelect
    (props.onSelect as (id: string) => void)('m1');
    expect(wrapper.emitted('select')?.[0]).toEqual(['m1']);

    // props 变化 → update
    await wrapper.setProps({ selectedId: 'm1' });
    expect(handle.update).toHaveBeenCalledWith({ memories: [memory], selectedId: 'm1' });

    // 卸载 → 释放远程实例
    wrapper.unmount();
    expect(handle.unmount).toHaveBeenCalledTimes(1);
  });

  it('兼容 default.mount 导出形式', async () => {
    const mountFactory = vi.fn(() => ({ update: vi.fn(), unmount: vi.fn() }));
    fed.loadRemote.mockResolvedValue({ default: { mount: mountFactory } });
    mount(StarIsland, { props: { memories: [] } });
    await flushPromises();
    expect(mountFactory).toHaveBeenCalledTimes(1);
  });

  it('加载失败时降级为列表视图，仍可点击选中', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fed.loadRemote.mockRejectedValue(new Error('offline'));

    const wrapper = mount(StarIsland, { props: { memories: [memory], selectedId: null } });
    await flushPromises();

    expect(wrapper.find('.island__fallback').exists()).toBe(true);
    expect(wrapper.text()).toContain('已切换为列表视图');
    const button = wrapper.find('.island__fallback-list button');
    expect(button.text()).toContain('雨停在窗外');
    expect(button.find('.dot').attributes('style')).toContain('--mood-2');
    await button.trigger('click');
    expect(wrapper.emitted('select')?.[0]).toEqual(['m1']);
    warn.mockRestore();
  });

  it('远程模块缺少 mount 导出时同样降级，空列表给出说明', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fed.loadRemote.mockResolvedValue({});
    const wrapper = mount(StarIsland, { props: { memories: [] } });
    await flushPromises();
    expect(wrapper.find('.island__fallback').exists()).toBe(true);
    expect(wrapper.find('.island__fallback-empty').exists()).toBe(true);
    warn.mockRestore();
  });
});
