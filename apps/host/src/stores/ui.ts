import { ref } from 'vue';
import { defineStore } from 'pinia';

/** 轻量全局提示：不引入第三方组件库，保持视觉与体积可控。 */
export const useUiStore = defineStore('ui', () => {
  const message = ref('');
  const tone = ref<'info' | 'error'>('info');
  let timer: ReturnType<typeof setTimeout> | null = null;

  function notify(text: string, nextTone: 'info' | 'error' = 'info') {
    message.value = text;
    tone.value = nextTone;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      message.value = '';
    }, 3200);
  }

  function clear() {
    message.value = '';
    if (timer) clearTimeout(timer);
  }

  return { message, tone, notify, clear };
});
