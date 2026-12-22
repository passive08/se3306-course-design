<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { MOODS } from '@aster/shared';
import { excerpt, formatDate, moodColor, moodLabel } from '@/lib/format';
import { useMemoriesStore } from '@/stores/memories';
import { useUiStore } from '@/stores/ui';

const memories = useMemoriesStore();
const ui = useUiStore();
const router = useRouter();

const keyword = ref('');
const moodFilter = ref<number | null>(null);

const filtered = computed(() =>
  memories.sorted.filter((item) => {
    const matchMood = moodFilter.value === null || item.mood === moodFilter.value;
    const text = `${item.title} ${item.body}`.toLowerCase();
    return matchMood && text.includes(keyword.value.trim().toLowerCase());
  })
);

onMounted(() => {
  void memories.load();
});

function open(id: string) {
  router.push({ path: '/', query: { star: id } });
}

async function remove(id: string, title: string) {
  if (!window.confirm(`确定删除「${title}」吗？`)) return;
  try {
    await memories.remove(id);
    ui.notify('这颗星已回归夜空');
  } catch (error) {
    ui.notify(error instanceof Error ? error.message : '删除失败', 'error');
  }
}

function exportJson() {
  const blob = new Blob([JSON.stringify(memories.sorted, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'aster-memories.json';
  link.click();
  URL.revokeObjectURL(url);
  ui.notify('已导出 JSON 备份');
}
</script>

<template>
  <section class="page">
    <header class="page__head">
      <p class="eyebrow">ARCHIVE · 记忆档案</p>
      <div class="page__title-row">
        <h1 class="page__title">所有被留下的时刻</h1>
        <span class="page__count">{{ memories.count }} 颗星</span>
      </div>
      <p class="page__desc">
        这里按时间倒序排列你的全部记忆。点击任意一张卡片，会回到星图上对应的那颗星。
      </p>
    </header>

    <div class="toolbar">
      <label class="search">
        <span class="search__icon" aria-hidden="true">⌕</span>
        <input v-model="keyword" type="search" placeholder="搜索标题或内容…" aria-label="搜索记忆" />
      </label>
      <div class="chips" role="group" aria-label="按情绪筛选">
        <button type="button" :class="{ 'is-active': moodFilter === null }" @click="moodFilter = null">全部</button>
        <button
          v-for="mood in MOODS"
          :key="mood.mood"
          type="button"
          :class="{ 'is-active': moodFilter === mood.mood }"
          :style="{ '--tone': mood.color }"
          @click="moodFilter = mood.mood"
        >
          <i />
          {{ mood.label }}
        </button>
      </div>
      <button type="button" class="btn btn--ghost btn--small" @click="exportJson">导出 JSON</button>
    </div>

    <div v-if="memories.loading && !memories.loaded" class="state">正在打捞星点…</div>
    <div v-else-if="memories.error" class="state state--error">{{ memories.error }}</div>
    <div v-else-if="filtered.length === 0" class="state state--empty">
      <p>没有找到符合条件的记忆。</p>
      <RouterLink to="/memory/new" class="btn btn--primary btn--small">写下一颗星</RouterLink>
    </div>

    <div v-else class="grid">
      <article
        v-for="item in filtered"
        :key="item.id"
        class="entry"
        :style="{ '--tone': moodColor(item.mood) }"
        tabindex="0"
        role="button"
        @click="open(item.id)"
        @keydown.enter="open(item.id)"
      >
        <div class="entry__top">
          <span class="entry__mood">{{ moodLabel(item.mood) }}</span>
          <time class="entry__date">{{ formatDate(item.happenedAt) }}</time>
        </div>
        <h2 class="entry__title">{{ item.title }}</h2>
        <p class="entry__body">{{ excerpt(item.body, 96) }}</p>
        <div class="entry__foot">
          <span class="entry__line" />
          <button type="button" class="entry__action" @click.stop="remove(item.id, item.title)">删除</button>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin: 2rem 0 1.8rem;
}
.search {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.55rem 0.9rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.02);
  min-width: 16rem;
}
.search__icon {
  color: var(--faint);
}
.search input {
  background: none;
  border: none;
  outline: none;
  color: var(--text);
  font: inherit;
  font-size: 0.84rem;
  width: 100%;
}
.search input::placeholder {
  color: var(--faint);
}
.chips {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}
.chips button {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.85rem;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: 0.76rem;
  cursor: pointer;
  transition: all 0.2s ease;
}
.chips button i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--tone, var(--gold));
}
.chips button:hover {
  color: var(--text);
}
.chips button.is-active {
  border-color: rgba(255, 212, 121, 0.5);
  color: var(--gold);
  background: rgba(255, 212, 121, 0.06);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
  gap: 1rem;
  padding-bottom: 3rem;
}
.entry {
  position: relative;
  padding: 1.2rem 1.15rem 1rem;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.008));
  cursor: pointer;
  transition: transform 0.3s ease, border-color 0.3s ease, background 0.3s ease;
  overflow: hidden;
}
.entry::after {
  content: '';
  position: absolute;
  inset: auto -30% -60% auto;
  width: 12rem;
  height: 12rem;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--tone) 22%, transparent), transparent 70%);
  opacity: 0;
  transition: opacity 0.4s ease;
}
.entry:hover,
.entry:focus-visible {
  transform: translateY(-4px);
  border-color: color-mix(in srgb, var(--tone) 45%, transparent);
  outline: none;
}
.entry:hover::after {
  opacity: 1;
}
.entry__top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.18em;
  color: var(--faint);
}
.entry__mood {
  color: var(--tone);
}
.entry__title {
  font-family: var(--serif);
  font-size: 1.18rem;
  font-weight: 500;
  margin: 0.75rem 0 0.5rem;
  color: var(--text);
  line-height: 1.4;
}
.entry__body {
  font-size: 0.8rem;
  line-height: 1.85;
  color: var(--muted);
  min-height: 4.4rem;
}
.entry__foot {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-top: 1rem;
}
.entry__line {
  flex: 1;
  height: 1px;
  background: var(--line);
}
.entry__action {
  background: none;
  border: none;
  color: var(--faint);
  font-size: 0.72rem;
  cursor: pointer;
  padding: 0;
}
.entry__action:hover {
  color: var(--rose);
}
.state {
  padding: 5rem 0;
  text-align: center;
  color: var(--faint);
  font-size: 0.9rem;
}
.state--error {
  color: var(--rose);
}
.state--empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}
</style>
