<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MOODS, type SkyStats } from '@aster/shared';
import StarIsland from '@/components/StarIsland.vue';
import MemoryCard from '@/components/MemoryCard.vue';
import { api } from '@/api';
import { DEMO_MEMORIES, moodMeta } from '@/lib/format';
import { useAuthStore } from '@/stores/auth';
import { useMemoriesStore } from '@/stores/memories';
import { useUiStore } from '@/stores/ui';

const auth = useAuthStore();
const memories = useMemoriesStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();

const selectedId = ref<string | null>(null);
const stats = ref<SkyStats | null>(null);

const skyMemories = computed(() => (auth.isLoggedIn ? memories.sorted : DEMO_MEMORIES));
const selected = computed(() => skyMemories.value.find((item) => item.id === selectedId.value) ?? null);
const streak = computed(() => stats.value?.streakDays ?? 0);
const dominant = computed(() => {
  if (!auth.isLoggedIn) return moodMeta(2);
  return moodMeta(stats.value?.dominantMood ?? 2);
});

onMounted(async () => {
  if (route.query.star && typeof route.query.star === 'string') {
    selectedId.value = route.query.star;
  }
  if (!auth.isLoggedIn) return;
  await memories.load();
  stats.value = await api.stats().catch(() => null);
  if (!selectedId.value && memories.sorted.length > 0) {
    selectedId.value = memories.sorted[0]!.id;
  }
});

function select(id: string) {
  selectedId.value = id;
}

async function share(id: string) {
  try {
    const { path } = await memories.share(id);
    const url = `${location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      ui.notify('分享链接已复制到剪贴板');
    } catch {
      ui.notify(`分享链接：${url}`);
    }
  } catch (error) {
    ui.notify(error instanceof Error ? error.message : '生成分享链接失败', 'error');
  }
}

async function remove(id: string) {
  if (!window.confirm('这颗星会从星图上消失，确定要删除吗？')) return;
  try {
    await memories.remove(id);
    selectedId.value = null;
    stats.value = await api.stats().catch(() => null);
    ui.notify('这颗星已回归夜空');
  } catch (error) {
    ui.notify(error instanceof Error ? error.message : '删除失败', 'error');
  }
}

function edit(id: string) {
  void router.push(`/memory/${id}/edit`);
}
</script>

<template>
  <div class="sky">
    <StarIsland :memories="skyMemories" :selected-id="selectedId" class="sky__map" @select="select" />
    <div class="sky__veil" aria-hidden="true" />

    <section class="sky__intro">
      <p class="eyebrow">MEMORY CONSTELLATION · 记忆星座</p>
      <h1 class="display">
        把记忆<br />
        <em>写成星空</em>
      </h1>
      <p class="lede">
        每一条记忆是一颗星：情绪决定它的色温，时间决定它的轨迹。拖动、缩放、点击——回到那些被留下的时刻。
      </p>

      <dl class="sky__stats">
        <div>
          <dt>星点</dt>
          <dd>{{ skyMemories.length }}</dd>
        </div>
        <div>
          <dt>连续观星</dt>
          <dd>{{ streak }}<small>天</small></dd>
        </div>
        <div>
          <dt>主色</dt>
          <dd class="mono" :style="{ color: dominant.color }">{{ dominant.label }}</dd>
        </div>
      </dl>

      <div class="sky__actions">
        <RouterLink v-if="auth.isLoggedIn" to="/memory/new" class="btn btn--primary">写下一颗星</RouterLink>
        <RouterLink v-else to="/login" class="btn btn--primary">登录，点亮你的星空</RouterLink>
        <RouterLink to="/archive" class="btn btn--ghost" v-if="auth.isLoggedIn">记忆档案</RouterLink>
        <RouterLink to="/register" class="btn btn--ghost" v-else>先看看怎么玩</RouterLink>
      </div>

      <ul class="sky__legend">
        <li v-for="mood in MOODS" :key="mood.mood">
          <span :style="{ background: mood.color, boxShadow: `0 0 10px ${mood.color}` }" />
          {{ mood.label }}
        </li>
      </ul>

      <p v-if="!auth.isLoggedIn" class="sky__demo">当前为演示星图 · 注册后这片星空属于你</p>
    </section>

    <aside class="sky__panel">
      <MemoryCard
        v-if="selected"
        :memory="selected"
        :owned="auth.isLoggedIn"
        @close="selectedId = null"
        @share="share"
        @edit="edit"
        @delete="remove"
      />
      <div v-else class="panel guide">
        <p class="guide__kicker">STARGUIDE</p>
        <h2 class="guide__title">观星指南</h2>
        <ol class="guide__list">
          <li><span>01</span>拖拽旋转星图，滚轮缩放远近，双击回到初始视角。</li>
          <li><span>02</span>点击任意星点，在右侧读到那一天的完整记忆。</li>
          <li><span>03</span>写下新记忆时选择情绪，它会决定这颗星的颜色与亮度。</li>
        </ol>
        <p class="guide__note">
          星图由独立的 React 引擎绘制，通过模块联邦在运行时加载进 Vue 宿主。
        </p>
      </div>
    </aside>

    <p class="sky__badge"><i />React Star Engine · Module Federation</p>
  </div>
</template>

<style scoped>
.sky {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #05060c;
}
.sky__veil {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(5, 6, 12, 0.94) 0%, rgba(5, 6, 12, 0.62) 30%, rgba(5, 6, 12, 0) 56%),
    linear-gradient(0deg, rgba(5, 6, 12, 0.88), rgba(5, 6, 12, 0) 32%);
}
.sky__intro {
  position: absolute;
  z-index: 3;
  left: clamp(1.3rem, 4.5vw, 4.8rem);
  top: 50%;
  transform: translateY(-46%);
  width: min(31rem, 40vw);
}
.display {
  font-family: var(--serif);
  font-size: clamp(2.5rem, 4.6vw, 4.1rem);
  line-height: 1.08;
  font-weight: 500;
  letter-spacing: 0.02em;
  margin: 0.9rem 0 1.1rem;
  color: var(--text);
}
.display em {
  font-style: normal;
  background: linear-gradient(100deg, #ffe6a8 0%, #ffd479 42%, #b6a6ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.lede {
  color: var(--muted);
  font-size: 0.9rem;
  line-height: 2;
  max-width: 26rem;
}
.sky__stats {
  display: flex;
  gap: clamp(1.4rem, 3vw, 2.6rem);
  margin: 1.9rem 0 1.7rem;
  padding: 1.1rem 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.sky__stats dt {
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.26em;
  color: var(--faint);
  text-transform: uppercase;
}
.sky__stats dd {
  font-family: var(--serif);
  font-size: 1.55rem;
  color: var(--text);
  margin-top: 0.35rem;
}
.sky__stats small {
  font-size: 0.7rem;
  color: var(--faint);
  margin-left: 0.15rem;
}
.sky__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
}
.sky__legend {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.9rem;
  margin-top: 1.8rem;
  font-size: 0.7rem;
  color: var(--faint);
  letter-spacing: 0.08em;
}
.sky__legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}
.sky__legend span {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}
.sky__demo {
  margin-top: 1rem;
  font-size: 0.7rem;
  color: rgba(255, 212, 121, 0.6);
  letter-spacing: 0.08em;
}
.sky__panel {
  position: absolute;
  z-index: 4;
  right: clamp(1.1rem, 3vw, 3rem);
  top: 50%;
  transform: translateY(-50%);
  width: min(22rem, 28vw);
  max-height: 74vh;
  overflow-y: auto;
  scrollbar-width: thin;
}
.guide {
  padding: 1.5rem 1.4rem;
}
.guide__kicker {
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.3em;
  color: var(--faint);
}
.guide__title {
  font-family: var(--serif);
  font-size: 1.25rem;
  font-weight: 500;
  margin: 0.5rem 0 1rem;
}
.guide__list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  font-size: 0.82rem;
  line-height: 1.8;
  color: var(--muted);
}
.guide__list span {
  font-family: var(--mono);
  font-size: 9px;
  color: var(--gold);
  margin-right: 0.5rem;
  letter-spacing: 0.12em;
}
.guide__note {
  margin-top: 1.3rem;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
  font-size: 0.7rem;
  line-height: 1.9;
  color: var(--faint);
}
.sky__badge {
  position: absolute;
  z-index: 4;
  right: clamp(1.1rem, 3vw, 3rem);
  bottom: 1.15rem;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.18em;
  color: rgba(206, 212, 240, 0.35);
}
.sky__badge i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--teal);
  box-shadow: 0 0 8px var(--teal);
}
@media (max-width: 980px) {
  .sky {
    min-height: auto;
    padding-bottom: 3rem;
  }
  .sky__map {
    position: relative !important;
    height: 56vh;
    display: block;
  }
  .sky__veil {
    display: none;
  }
  .sky__intro,
  .sky__panel {
    position: static;
    transform: none;
    width: auto;
    max-height: none;
    padding: 2rem 1.4rem 0;
  }
  .sky__panel {
    margin-top: 1.5rem;
  }
  .sky__badge {
    position: static;
    margin: 1.5rem 1.4rem 0;
  }
  .display {
    font-size: clamp(2.2rem, 9vw, 3rem);
  }
}
</style>
