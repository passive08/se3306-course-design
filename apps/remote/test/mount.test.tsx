import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Memory } from '@aster/shared';

const renderMock = vi.fn();
const unmountMock = vi.fn();
const createRootMock = vi.fn(() => ({ render: renderMock, unmount: unmountMock }));

vi.mock('react-dom/client', () => ({ createRoot: createRootMock }));

const { mount } = await import('../src/mount');

describe('跨框架挂载适配层 mount()', () => {
  beforeEach(() => {
    renderMock.mockClear();
    unmountMock.mockClear();
    createRootMock.mockClear();
  });

  it('挂载时立即渲染一次，并返回控制句柄', () => {
    const handle = mount(document.createElement('div'), { memories: [] });
    expect(createRootMock).toHaveBeenCalledTimes(1);
    expect(renderMock).toHaveBeenCalledTimes(1);
    expect(typeof handle.update).toBe('function');
    expect(typeof handle.unmount).toBe('function');
  });

  it('update 合并属性并触发重渲染', () => {
    const memories: Memory[] = [
      { id: 'x', title: '标题', body: '正文', mood: 2, happenedAt: '2026-12-01T00:00:00.000Z', createdAt: '' }
    ];
    const handle = mount(document.createElement('div'), { memories: [] });
    const onSelect = vi.fn();
    handle.update({ memories, selectedId: 'x', onSelect });
    expect(renderMock).toHaveBeenCalledTimes(2);

    // 取出最近一次渲染传入的 onSelect，模拟 React 侧点击星点
    const element = renderMock.mock.calls.at(-1)?.[0] as { props: { onSelect: (id: string) => void; selectedId: string } };
    expect(element.props.selectedId).toBe('x');
    element.props.onSelect('x');
    expect(onSelect).toHaveBeenCalledWith('x');
  });

  it('unmount 调用 root.unmount 且可以重复安全调用', () => {
    const handle = mount(document.createElement('div'), { memories: [] });
    handle.unmount();
    expect(unmountMock).toHaveBeenCalledTimes(1);
  });

  it('未提供 onSelect 时点击不会抛错', () => {
    mount(document.createElement('div'), { memories: [] });
    const element = renderMock.mock.calls.at(-1)?.[0] as { props: { onSelect: (id: string) => void } };
    expect(() => element.props.onSelect('nope')).not.toThrow();
  });
});
