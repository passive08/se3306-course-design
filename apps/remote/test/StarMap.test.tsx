import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StarMap } from '../src/StarMap';
import type { Memory } from '@aster/shared';

afterEach(cleanup);

const memories: Memory[] = [
  { id: 'm1', title: '山巅的风', body: '银河横过头顶。', mood: 4, happenedAt: '2026-11-02T15:00:00.000Z', createdAt: '' },
  { id: 'm2', title: '雨天咖啡馆', body: '玻璃上全是水痕。', mood: 1, happenedAt: '2026-11-18T09:00:00.000Z', createdAt: '' }
];

describe('StarMap', () => {
  it('渲染 canvas 与操作提示', () => {
    render(<StarMap memories={memories} />);
    expect(screen.getByRole('application')).toBeTruthy();
    expect(screen.getByText(/拖拽旋转星图/)).toBeTruthy();
  });

  it('空星空显示引导文案', () => {
    render(<StarMap memories={[]} />);
    expect(screen.getByText('这片星空仍然安静')).toBeTruthy();
  });

  it('有数据时不显示空状态', () => {
    render(<StarMap memories={memories} />);
    expect(screen.queryByText('这片星空仍然安静')).toBeNull();
  });

  it('支持拖拽旋转且不抛错', () => {
    render(<StarMap memories={memories} />);
    const canvas = screen.getByRole('application');
    fireEvent.pointerDown(canvas, { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 160, clientY: 130, pointerId: 1 });
    fireEvent.pointerUp(canvas, { clientX: 160, clientY: 130, pointerId: 1 });
    expect(canvas).toBeTruthy();
  });

  it('滚轮缩放与双击复位不抛错', () => {
    render(<StarMap memories={memories} />);
    const canvas = screen.getByRole('application');
    fireEvent.wheel(canvas, { deltaY: 120 });
    fireEvent.doubleClick(canvas);
    expect(screen.getByText(/拖拽旋转星图/)).toBeTruthy();
  });

  it('渲染时回调 onReady', () => {
    const onReady = vi.fn();
    render(<StarMap memories={memories} onReady={onReady} />);
    expect(onReady).toHaveBeenCalled();
  });

  it('卸载时清理动画帧', () => {
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const view = render(<StarMap memories={memories} />);
    view.unmount();
    expect(cancel).toHaveBeenCalled();
    cancel.mockRestore();
  });
});
