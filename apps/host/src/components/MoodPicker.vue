<script setup lang="ts">
import { MOODS } from '@aster/shared';

defineProps<{ modelValue: number }>();
const emit = defineEmits<{ 'update:modelValue': [value: number] }>();
</script>

<template>
  <div class="moods" role="radiogroup" aria-label="选择这段记忆的情绪">
    <button
      v-for="mood in MOODS"
      :key="mood.mood"
      type="button"
      role="radio"
      :aria-checked="modelValue === mood.mood"
      class="mood"
      :class="{ 'is-active': modelValue === mood.mood }"
      :style="{ '--tone': mood.color }"
      @click="emit('update:modelValue', mood.mood)"
    >
      <span class="mood__dot" />
      <span class="mood__label">{{ mood.label }}</span>
      <span class="mood__story">{{ mood.story }}</span>
    </button>
  </div>
</template>

<style scoped>
.moods {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.55rem;
}
.mood {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.3rem;
  padding: 0.75rem 0.7rem;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.02);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.25s ease, background 0.25s ease, transform 0.25s ease;
  font: inherit;
}
.mood:hover {
  border-color: color-mix(in srgb, var(--tone) 45%, transparent);
  transform: translateY(-2px);
}
.mood.is-active {
  border-color: var(--tone);
  background: color-mix(in srgb, var(--tone) 12%, transparent);
}
.mood__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--tone);
  box-shadow: 0 0 12px var(--tone);
}
.mood__label {
  font-size: 0.82rem;
  color: var(--text);
}
.mood__story {
  font-size: 0.64rem;
  color: var(--faint);
  line-height: 1.5;
}
@media (max-width: 640px) {
  .moods {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
