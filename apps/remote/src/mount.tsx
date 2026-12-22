import { createRoot } from 'react-dom/client';
import type { Memory } from '@aster/shared';
import { StarMap } from './StarMap';

export interface StarIslandProps {
  memories: Memory[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}

export interface StarIslandHandle {
  update: (next: Partial<StarIslandProps>) => void;
  unmount: () => void;
}

/**
 * 框架无关的挂载适配层：Vue 宿主只需要 mount / update / unmount 三个语义，
 * 完全不需要知道内部是 React，也不需要安装 react 依赖。
 */
export function mount(container: HTMLElement, initial: StarIslandProps): StarIslandHandle {
  const root = createRoot(container);
  let current: StarIslandProps = { ...initial, selectedId: initial.selectedId ?? null, memories: initial.memories ?? [] };

  const render = () => {
    root.render(
      <StarMap
        memories={current.memories}
        selectedId={current.selectedId ?? null}
        onSelect={(id) => current.onSelect?.(id)}
      />
    );
  };

  render();

  return {
    update(next) {
      current = { ...current, ...next };
      render();
    },
    unmount() {
      root.unmount();
    }
  };
}

export default { mount };
