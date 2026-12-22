<script setup lang="ts">
import { computed, ref } from 'vue';
import { MOODS, type Memory } from '@aster/shared';
import { formatDateCn, moodColor, moodLabel } from '@/lib/format';

const props = defineProps<{ memory: Memory; owned?: boolean }>();
const emit = defineEmits<{ close: []; edit: [id: string]; delete: [id: string]; share: [id: string] }>();
const expanded = ref(false);

const color = computed(() => moodColor(props.memory.mood));
const story = computed(() => MOODS[props.memory.mood]?.story ?? '');
const longBody = computed(() => props.memory.body.length > 220);
</script>

<template>
  <article class="panel card">
    <header class="card__head">
      <div class="card__mood">
        <span class="card__dot" :style="{ background: color, boxShadow: `0 0 18px ${color}` }" />
        <span :style="{ color }">{{ moodLabel(memory.mood) }}</span>
        <span class="card__story">{{ story }}</span>
      </div>
      <button type="button" class="card__close" aria-label="关闭" @click="emit('close')">×</button>
    </header>

    <p class="card__date">{{ formatDateCn(memory.happenedAt) }}</p>
    <h2 class="card__title">{{ memory.title }}</h2>
    <p class="card__body" :class="{ 'is-clamped': longBody && !expanded }">{{ memory.body }}</p>
    <button v-if="longBody" type="button" class="card__more" @click="expanded = !expanded">
      {{ expanded ? '收起' : '展开全文' }}
    </button>

    <footer v-if="owned" class="card__actions">
      <button type="button" class="link" @click="emit('share', memory.id)">生成分享链接</button>
      <button type="button" class="link" @click="emit('edit', memory.id)">编辑</button>
      <button type="button" class="link link--danger" @click="emit('delete', memory.id)">删除</button>
    </footer>
    <p v-else class="card__hint">这是一颗来自公开分享的星。</p>
  </article>
</template>

<style scoped>
.card {
  padding: 1.5rem 1.4rem 1.2rem;
  animation: card-in 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}
.card__mood {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.78rem;
  letter-spacing: 0.1em;
}
.card__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.card__story {
  color: var(--faint);
  font-size: 0.72rem;
  letter-spacing: 0.04em;
}
.card__close {
  background: none;
  border: none;
  color: var(--faint);
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
  padding: 0 0.2rem;
}
.card__close:hover {
  color: var(--text);
}
.card__date {
  margin-top: 1rem;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.24em;
  color: var(--faint);
}
.card__title {
  font-family: var(--serif);
  font-size: 1.45rem;
  font-weight: 500;
  line-height: 1.35;
  margin: 0.45rem 0 0.85rem;
  color: var(--text);
}
.card__body {
  font-size: 0.9rem;
  line-height: 1.95;
  color: var(--muted);
  white-space: pre-wrap;
}
.card__body.is-clamped {
  display: -webkit-box;
  -webkit-line-clamp: 8;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card__more {
  margin-top: 0.4rem;
  background: none;
  border: none;
  color: var(--gold);
  font-size: 0.78rem;
  cursor: pointer;
  padding: 0;
}
.card__actions {
  margin-top: 1.35rem;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
  display: flex;
  gap: 1.1rem;
  font-size: 0.78rem;
}
.link {
  background: none;
  border: none;
  color: var(--muted);
  cursor: pointer;
  padding: 0;
  font: inherit;
}
.link:hover {
  color: var(--gold);
}
.link--danger:hover {
  color: var(--rose);
}
.card__hint {
  margin-top: 1.2rem;
  font-size: 0.76rem;
  color: var(--faint);
}
@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
