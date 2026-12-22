import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { Memory, MemoryInput } from '@aster/shared';
import { api } from '@/api';

/** 记忆星图的数据源：所有页面共享同一份列表，避免重复请求。 */
export const useMemoriesStore = defineStore('memories', () => {
  const items = ref<Memory[]>([]);
  const loading = ref(false);
  const error = ref('');
  const loaded = ref(false);

  const count = computed(() => items.value.length);

  const sorted = computed(() => [...items.value].sort((a, b) => b.happenedAt.localeCompare(a.happenedAt)));

  function byId(id: string | null | undefined) {
    return items.value.find((item) => item.id === id) ?? null;
  }

  async function load(force = false) {
    if (loading.value || (loaded.value && !force)) return;
    loading.value = true;
    error.value = '';
    try {
      items.value = await api.memories();
      loaded.value = true;
    } catch (err) {
      error.value = err instanceof Error ? err.message : '加载记忆失败';
    } finally {
      loading.value = false;
    }
  }

  async function create(input: MemoryInput) {
    const created = await api.createMemory(input);
    items.value = [created, ...items.value];
    return created;
  }

  async function update(id: string, input: MemoryInput) {
    const updated = await api.updateMemory(id, input);
    items.value = items.value.map((item) => (item.id === id ? updated : item));
    return updated;
  }

  async function remove(id: string) {
    await api.deleteMemory(id);
    items.value = items.value.filter((item) => item.id !== id);
  }

  async function share(id: string) {
    return api.shareMemory(id);
  }

  function clear() {
    items.value = [];
    loaded.value = false;
    error.value = '';
  }

  return { items, sorted, loading, error, loaded, count, byId, load, create, update, remove, share, clear };
});
