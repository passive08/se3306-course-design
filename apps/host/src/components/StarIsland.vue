<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { loadRemote } from '@module-federation/runtime';
import type { Memory } from '@aster/shared';

/**
 * 跨框架桥：Vue 宿主通过 mount / update / unmount 三个语义驱动 React 星图。
 * 宿主不依赖 react，也不关心远程实现细节；失败时自动降级为列表视图。
 */
const props = defineProps<{ memories: Memory[]; selectedId?: string | null }>();
const emit = defineEmits<{ select: [id: string] }>();

interface RemoteHandle {
  update: (next: { memories?: Memory[]; selectedId?: string | null; onSelect?: (id: string) => void }) => void;
  unmount: () => void;
}

const host = ref<HTMLElement | null>(null);
const failed = ref(false);
const ready = ref(false);
let handle: RemoteHandle | null = null;
let modulePromise: Promise<unknown> | null = null;

function loadMountFactory() {
  if (!modulePromise) modulePromise = loadRemote('star-remote/mount');
  return modulePromise;
}

onMounted(async () => {
  if (!host.value) return;
  try {
    const mod = (await loadMountFactory()) as { mount?: unknown; default?: { mount?: unknown } };
    const factory = (typeof mod.mount === 'function' ? mod.mount : mod.default?.mount) as
      | ((el: HTMLElement, p: unknown) => RemoteHandle)
      | undefined;
    if (!factory) throw new Error('远程模块未导出 mount()');
    handle = factory(host.value, {
      memories: props.memories,
      selectedId: props.selectedId ?? null,
      onSelect: (id: string) => emit('select', id)
    });
    ready.value = true;
  } catch (error) {
    console.warn('[aster] 星图引擎加载失败，已降级为列表视图', error);
    failed.value = true;
  }
});

watch(
  () => [props.memories, props.selectedId] as const,
  () => {
    handle?.update({ memories: props.memories, selectedId: props.selectedId ?? null });
  }
);

onBeforeUnmount(() => {
  try {
    handle?.unmount();
  } catch {
    /* 远程已卸载时忽略 */
  }
  handle = null;
});
</script>

<template>
  <div class="island">
    <div ref="host" class="island__host" :class="{ 'is-ready': ready }" />
    <div v-if="failed" class="island__fallback">
      <p class="island__fallback-kicker">STAR ENGINE OFFLINE</p>
      <p class="island__fallback-title">星图引擎暂时离线，已切换为列表视图</p>
      <ul class="island__fallback-list">
        <li v-for="memory in memories" :key="memory.id">
          <button type="button" @click="emit('select', memory.id)">
            <span class="dot" :style="{ background: `var(--mood-${memory.mood})` }" />
            {{ memory.title }}
          </button>
        </li>
      </ul>
      <p v-if="memories.length === 0" class="island__fallback-empty">你的记忆都还在，只是暂时看不见星星。</p>
    </div>
  </div>
</template>

<style scoped>
.island {
  position: absolute;
  inset: 0;
}
.island__host {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.6s ease;
}
.island__host.is-ready {
  opacity: 1;
}
.island__fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.75rem;
  padding: 8vh 8vw;
  background: radial-gradient(ellipse at 60% 30%, rgba(104, 76, 214, 0.22), transparent 60%), #05060c;
}
.island__fallback-kicker {
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.3em;
  color: var(--faint);
}
.island__fallback-title {
  font-family: var(--serif);
  font-size: 1.4rem;
  color: var(--text);
}
.island__fallback-list {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
.island__fallback-list button {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.9rem;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.03);
  color: var(--muted);
  cursor: pointer;
  font: inherit;
}
.island__fallback-list button:hover {
  color: var(--text);
  border-color: rgba(255, 212, 121, 0.4);
}
.island__fallback-empty {
  color: var(--faint);
  font-size: 0.85rem;
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  box-shadow: 0 0 10px currentColor;
}
</style>
