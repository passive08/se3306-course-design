<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { SkyStats } from '@aster/shared';
import { api } from '@/api';
import { formatDateCn, interpretSky, moodMeta, normalizeMoods } from '@/lib/format';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const stats = ref<SkyStats | null>(null);
const loading = ref(true);
const error = ref('');

const moodRows = computed(() => (stats.value ? normalizeMoods(stats.value) : []));
const lines = computed(() => (stats.value ? interpretSky(stats.value) : []));
const peakMonth = computed(() => Math.max(1, ...(stats.value?.months.map((m) => m.count) ?? [1])));
const dominant = computed(() => moodMeta(stats.value?.dominantMood ?? 2));

onMounted(async () => {
  try {
    stats.value = await api.stats();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '星象暂时不可读';
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section class="page">
    <header class="page__head">
      <p class="eyebrow">SKY REPORT · 今月星象</p>
      <div class="page__title-row">
        <h1 class="page__title">你的星空正在这样生长</h1>
        <span class="page__count">{{ auth.displayName }}</span>
      </div>
      <p class="page__desc">统计只来自你自己的记忆，用来回看这段时间的情绪底色与记录习惯。</p>
    </header>

    <p v-if="loading" class="state">正在读取星象…</p>
    <p v-else-if="error" class="state state--error">{{ error }}</p>

    <template v-else-if="stats">
      <div class="figures">
        <div class="figure panel">
          <p class="figure__label">TOTAL STARS</p>
          <p class="figure__value">{{ stats.total }}<small>颗</small></p>
          <p class="figure__note">已经写下的记忆</p>
        </div>
        <div class="figure panel">
          <p class="figure__label">STREAK</p>
          <p class="figure__value">{{ stats.streakDays }}<small>天</small></p>
          <p class="figure__note">连续观星</p>
        </div>
        <div class="figure panel">
          <p class="figure__label">DOMINANT TONE</p>
          <p class="figure__value" :style="{ color: dominant.color }">{{ dominant.label }}</p>
          <p class="figure__note">{{ dominant.story }}</p>
        </div>
        <div class="figure panel">
          <p class="figure__label">FIRST LIGHT</p>
          <p class="figure__value figure__value--small">{{ stats.firstAt ? formatDateCn(stats.firstAt) : '—' }}</p>
          <p class="figure__note">星图的起点</p>
        </div>
      </div>

      <div class="charts">
        <section class="panel chart">
          <header class="chart__head">
            <h2>近六个月星点</h2>
            <span class="chart__hint">每条记忆计 1 颗</span>
          </header>
          <div class="bars">
            <div v-for="month in stats.months" :key="month.month" class="bar">
              <div class="bar__track">
                <div class="bar__fill" :style="{ height: `${Math.max(6, (month.count / peakMonth) * 100)}%` }">
                  <span class="bar__value">{{ month.count }}</span>
                </div>
              </div>
              <span class="bar__label">{{ month.month.slice(2) }}</span>
            </div>
          </div>
        </section>

        <section class="panel chart">
          <header class="chart__head">
            <h2>情绪色温分布</h2>
            <span class="chart__hint">共 {{ stats.total }} 颗</span>
          </header>
          <ul class="tones">
            <li v-for="row in moodRows" :key="row.mood">
              <span class="tones__label">{{ row.label }}</span>
              <span class="tones__track">
                <i :style="{ width: `${Math.max(2, row.ratio * 100)}%`, background: row.color, boxShadow: `0 0 14px ${row.color}` }" />
              </span>
              <span class="tones__count">{{ row.count }}</span>
            </li>
          </ul>
        </section>
      </div>

      <section class="panel reading">
        <p class="reading__kicker">READING</p>
        <h2 class="reading__title">星象解读</h2>
        <p v-for="line in lines" :key="line" class="reading__line">{{ line }}</p>
        <RouterLink to="/memory/new" class="btn btn--primary btn--small reading__cta">再写一颗星</RouterLink>
      </section>
    </template>
  </section>
</template>

<style scoped>
.figures {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 0.9rem;
  margin: 2rem 0 1.4rem;
}
.figure {
  padding: 1.15rem 1.15rem 1rem;
}
.figure__label {
  font-family: var(--mono);
  font-size: 8.5px;
  letter-spacing: 0.26em;
  color: var(--faint);
}
.figure__value {
  font-family: var(--serif);
  font-size: 1.9rem;
  line-height: 1.2;
  margin: 0.6rem 0 0.3rem;
  color: var(--text);
}
.figure__value--small {
  font-size: 1.05rem;
  line-height: 2.2;
}
.figure__value small {
  font-size: 0.7rem;
  color: var(--faint);
  margin-left: 0.25rem;
}
.figure__note {
  font-size: 0.72rem;
  color: var(--faint);
}
.charts {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 0.9rem;
}
.chart {
  padding: 1.3rem 1.3rem 1.1rem;
}
.chart__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 1.4rem;
}
.chart__head h2 {
  font-family: var(--serif);
  font-size: 1.02rem;
  font-weight: 500;
}
.chart__hint {
  font-family: var(--mono);
  font-size: 9px;
  color: var(--faint);
  letter-spacing: 0.12em;
}
.bars {
  display: flex;
  align-items: flex-end;
  gap: 0.7rem;
  height: 12rem;
}
.bar {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  height: 100%;
}
.bar__track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  border-radius: 6px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.03), transparent);
}
.bar__fill {
  width: 100%;
  border-radius: 6px 6px 2px 2px;
  background: linear-gradient(180deg, rgba(255, 212, 121, 0.85), rgba(139, 124, 255, 0.35));
  position: relative;
  transition: height 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.bar__value {
  position: absolute;
  top: -1.2rem;
  width: 100%;
  text-align: center;
  font-family: var(--mono);
  font-size: 9px;
  color: var(--muted);
}
.bar__label {
  font-family: var(--mono);
  font-size: 9px;
  color: var(--faint);
  letter-spacing: 0.08em;
}
.tones {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}
.tones li {
  display: grid;
  grid-template-columns: 3rem 1fr 1.6rem;
  align-items: center;
  gap: 0.7rem;
  font-size: 0.76rem;
  color: var(--muted);
}
.tones__track {
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
}
.tones__track i {
  display: block;
  height: 100%;
  border-radius: 999px;
}
.tones__count {
  font-family: var(--mono);
  font-size: 10px;
  color: var(--faint);
  text-align: right;
}
.reading {
  margin-top: 0.9rem;
  padding: 1.5rem 1.5rem 1.3rem;
}
.reading__kicker {
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.3em;
  color: var(--faint);
}
.reading__title {
  font-family: var(--serif);
  font-size: 1.2rem;
  font-weight: 500;
  margin: 0.5rem 0 0.9rem;
}
.reading__line {
  font-size: 0.85rem;
  line-height: 2;
  color: var(--muted);
}
.reading__cta {
  margin-top: 1.1rem;
}
.state {
  padding: 4rem 0;
  color: var(--faint);
}
.state--error {
  color: var(--rose);
}
@media (max-width: 900px) {
  .charts {
    grid-template-columns: 1fr;
  }
}
</style>
