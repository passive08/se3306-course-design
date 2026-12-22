<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MAX_BODY, MAX_TITLE, type Mood } from '@aster/shared';
import MoodPicker from '@/components/MoodPicker.vue';
import { useMemoriesStore } from '@/stores/memories';
import { useUiStore } from '@/stores/ui';

const memories = useMemoriesStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();

const editingId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const isEdit = computed(() => Boolean(editingId.value));

const form = reactive({
  title: '',
  body: '',
  mood: 2 as Mood,
  happenedAt: ''
});
const loading = ref(false);
const missing = ref(false);
const pending = ref(false);
const error = ref('');

const titleLeft = computed(() => MAX_TITLE - form.title.length);
const bodyLeft = computed(() => MAX_BODY - form.body.length);

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Date → <input type="datetime-local"> 需要的本地时间字符串 */
function toLocalInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

onMounted(async () => {
  if (!isEdit.value) {
    form.happenedAt = toLocalInput(new Date());
    return;
  }
  loading.value = true;
  try {
    await memories.load();
    let target = memories.byId(editingId.value);
    if (!target) {
      await memories.load(true);
      target = memories.byId(editingId.value);
    }
    if (!target) {
      missing.value = true;
      return;
    }
    form.title = target.title;
    form.body = target.body;
    form.mood = target.mood;
    form.happenedAt = toLocalInput(new Date(target.happenedAt));
  } finally {
    loading.value = false;
  }
});

function validate(): string {
  const title = form.title.trim();
  const body = form.body.trim();
  if (!title) return '请给这颗星起一个名字';
  if (title.length > MAX_TITLE) return `标题不能超过 ${MAX_TITLE} 个字符`;
  if (!body) return '记忆内容不能为空';
  if (body.length > MAX_BODY) return `内容不能超过 ${MAX_BODY} 个字符`;
  if (!form.happenedAt) return '请选择这件事发生的时间';
  const when = new Date(form.happenedAt);
  if (Number.isNaN(when.getTime())) return '时间格式不正确';
  return '';
}

async function submit() {
  error.value = validate();
  if (error.value) return;
  pending.value = true;
  const input = {
    title: form.title.trim(),
    body: form.body.trim(),
    mood: form.mood,
    happenedAt: new Date(form.happenedAt).toISOString()
  };
  try {
    const saved = isEdit.value
      ? await memories.update(editingId.value, input)
      : await memories.create(input);
    ui.notify(isEdit.value ? '这颗星已经更新' : '一颗新的星在星图上亮起了');
    await router.push({ path: '/', query: { star: saved.id } });
  } catch (err) {
    error.value = err instanceof Error ? err.message : '保存失败，请稍后再试';
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <section class="page compose">
    <header class="page__head">
      <p class="eyebrow">{{ isEdit ? 'EDIT A STAR' : 'NEW STAR' }} · {{ isEdit ? '修改这颗星' : '写下一颗星' }}</p>
      <h1 class="page__title">{{ isEdit ? '让这颗星更接近那一天' : '此刻，你想记住什么？' }}</h1>
      <p class="page__desc">
        标题和内容是这颗星的光，情绪决定它的颜色与亮度，时间决定它在星图上的位置。
      </p>
    </header>

    <p v-if="loading" class="state">正在寻找这颗星…</p>

    <div v-else-if="missing" class="state state--empty">
      <p>没有找到这颗星，它可能已经被删除。</p>
      <RouterLink to="/archive" class="btn btn--ghost btn--small">回到记忆档案</RouterLink>
    </div>

    <form v-else class="panel form" novalidate @submit.prevent="submit">
      <label class="field">
        <span class="field__head">
          <span class="field__label">标题</span>
          <span class="field__count" :class="{ 'is-over': titleLeft < 0 }">还可输入 {{ titleLeft }} 字</span>
        </span>
        <input
          v-model="form.title"
          type="text"
          name="title"
          placeholder="例如：雨停在窗外"
          autocomplete="off"
          :disabled="pending"
        />
      </label>

      <label class="field">
        <span class="field__head">
          <span class="field__label">那天的故事</span>
          <span class="field__count" :class="{ 'is-over': bodyLeft < 0 }">还可输入 {{ bodyLeft }} 字</span>
        </span>
        <textarea
          v-model="form.body"
          name="body"
          rows="8"
          placeholder="写下当时看见的、听见的、想到的……细节越多，这颗星就越亮。"
          :disabled="pending"
        />
      </label>

      <div class="field">
        <span class="field__head">
          <span class="field__label">情绪色温</span>
          <span class="field__count">决定星光的颜色与亮度</span>
        </span>
        <MoodPicker v-model="form.mood" />
      </div>

      <label class="field field--narrow">
        <span class="field__head">
          <span class="field__label">发生时间</span>
          <span class="field__count">默认是现在</span>
        </span>
        <input v-model="form.happenedAt" type="datetime-local" name="happenedAt" :disabled="pending" />
      </label>

      <p v-if="error" class="form__error" role="alert">{{ error }}</p>

      <div class="form__actions">
        <button type="submit" class="btn btn--primary" :disabled="pending">
          {{ pending ? '正在写进星空…' : isEdit ? '保存修改' : '点亮这颗星' }}
        </button>
        <RouterLink to="/" class="btn btn--ghost">取消</RouterLink>
      </div>
    </form>
  </section>
</template>

<style scoped>
.compose {
  max-width: 820px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  margin-top: 1.8rem;
  padding: clamp(1.3rem, 3vw, 2.2rem);
}
.field {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.field--narrow {
  max-width: 18rem;
}
.field__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
}
.field__label {
  font-size: 0.8rem;
  letter-spacing: 0.14em;
  color: var(--muted);
}
.field__count {
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--faint);
}
.field__count.is-over {
  color: var(--rose);
}
.field input,
.field textarea {
  width: 100%;
  padding: 0.8rem 0.95rem;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text);
  outline: none;
  line-height: 1.8;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.field textarea {
  resize: vertical;
  min-height: 11rem;
}
.field input::placeholder,
.field textarea::placeholder {
  color: rgba(169, 176, 201, 0.36);
}
.field input:focus,
.field textarea:focus {
  border-color: rgba(255, 212, 121, 0.55);
  background: rgba(255, 255, 255, 0.05);
}
.field input[type='datetime-local'] {
  color-scheme: dark;
}
.form__error {
  padding: 0.65rem 0.9rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 107, 157, 0.35);
  background: rgba(255, 107, 157, 0.08);
  color: #ffd0de;
  font-size: 0.82rem;
}
.form__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  padding-top: 0.4rem;
}
</style>
