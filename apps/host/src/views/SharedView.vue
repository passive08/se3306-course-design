<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import type { PublicMemory } from '@aster/shared';
import { api } from '@/api';
import { formatDateCn, moodColor, moodLabel } from '@/lib/format';

const route = useRoute();
const memory = ref<PublicMemory | null>(null);
const loading = ref(true);
const error = ref('');

const color = computed(() => (memory.value ? moodColor(memory.value.mood) : '#ffd479'));

async function fetchShared(token: string) {
  loading.value = true;
  error.value = '';
  memory.value = null;
  try {
    memory.value = await api.shared(token);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '这颗星暂时看不见';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  const token = typeof route.params.token === 'string' ? route.params.token : '';
  if (!token) {
    error.value = '分享链接不完整';
    loading.value = false;
    return;
  }
  void fetchShared(token);
});

watch(
  () => route.params.token,
  (token) => {
    if (typeof token === 'string' && token) void fetchShared(token);
  }
);
</script>

<template>
  <section class="shared">
    <div class="shared__glow" :style="{ '--tone': color }" aria-hidden="true" />

    <p v-if="loading" class="state">正在接收这颗星的光…</p>

    <div v-else-if="error" class="state state--empty">
      <p class="eyebrow">LOST IN THE SKY</p>
      <p class="shared__title">这颗星已经不在原来的位置</p>
      <p class="shared__desc">{{ error }}。也可能是分享者收回了链接。</p>
      <RouterLink to="/" class="btn btn--primary btn--small">去星屿看看</RouterLink>
    </div>

    <article v-else-if="memory" class="shared__card panel">
      <div class="shared__star" :style="{ '--tone': color }" aria-hidden="true">
        <span class="shared__halo" />
        <span class="shared__core" />
        <span class="shared__orbit" />
      </div>

      <p class="eyebrow">A STAR FROM {{ memory.displayName.toUpperCase() }}</p>
      <p class="shared__mood" :style="{ color }">
        <i :style="{ background: color, boxShadow: `0 0 12px ${color}` }" />
        {{ moodLabel(memory.mood) }} · {{ formatDateCn(memory.happenedAt) }}
      </p>

      <h1 class="shared__title">{{ memory.title }}</h1>
      <p class="shared__body">{{ memory.body }}</p>

      <footer class="shared__foot">
        <span>—— {{ memory.displayName }} 留在星屿上的一颗星</span>
        <RouterLink to="/register" class="btn btn--primary btn--small">也写一颗自己的星</RouterLink>
      </footer>
    </article>
  </section>
</template>

<style scoped>
.shared {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(2rem, 6vw, 4.5rem) clamp(1.1rem, 4vw, 2.4rem);
  overflow: hidden;
}

.shared__glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 42% 36% at 50% 18%, color-mix(in srgb, var(--tone) 22%, transparent), transparent 70%),
    radial-gradient(ellipse 70% 50% at 50% 100%, rgba(104, 76, 214, 0.14), transparent 70%);
  transition: background 0.8s ease;
}

.shared__card {
  position: relative;
  z-index: 1;
  width: min(42rem, 100%);
  padding: clamp(1.8rem, 4vw, 3rem);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
}

.shared__star {
  position: relative;
  width: 84px;
  height: 84px;
  display: grid;
  place-items: center;
  margin-bottom: 0.4rem;
}

.shared__core {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--tone);
  box-shadow:
    0 0 14px var(--tone),
    0 0 42px var(--tone),
    0 0 90px color-mix(in srgb, var(--tone) 60%, transparent);
}

.shared__halo {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--tone) 34%, transparent), transparent 68%);
  animation: breathe 4.5s ease-in-out infinite alternate;
}

.shared__orbit {
  position: absolute;
  inset: 12px;
  border-radius: 50%;
  border: 1px dashed color-mix(in srgb, var(--tone) 38%, transparent);
  animation: spin 26s linear infinite;
}

.shared__mood {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.78rem;
  letter-spacing: 0.12em;
}

.shared__mood i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}

.shared__title {
  font-family: var(--serif);
  font-size: clamp(1.6rem, 3.4vw, 2.2rem);
  font-weight: 500;
  line-height: 1.35;
  margin-top: 0.2rem;
}

.shared__desc {
  max-width: 24rem;
  font-size: 0.86rem;
  color: var(--muted);
}

.shared__body {
  width: 100%;
  padding: 1.2rem 0 1.4rem;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  font-size: 0.95rem;
  line-height: 2.05;
  color: var(--muted);
  text-align: left;
  white-space: pre-wrap;
  word-break: break-word;
}

.shared__foot {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  font-size: 0.78rem;
  color: var(--faint);
}

@keyframes breathe {
  from {
    opacity: 0.55;
    transform: scale(0.9);
  }
  to {
    opacity: 1;
    transform: scale(1.1);
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
