<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AuthLayout from '@/components/AuthLayout.vue';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const form = reactive({ email: '', password: '' });
const localError = ref('');

function redirectTarget(): string {
  const raw = route.query.redirect;
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/';
}

async function submit() {
  localError.value = '';
  if (!form.email.trim()) {
    localError.value = '请输入邮箱';
    return;
  }
  if (!form.password) {
    localError.value = '请输入密码';
    return;
  }
  try {
    await auth.login(form.email.trim(), form.password);
    await router.push(redirectTarget());
  } catch {
    /* 错误信息由 store 写入 auth.error */
  }
}
</script>

<template>
  <AuthLayout
    kicker="WELCOME BACK"
    title="欢迎回到你的星空"
    subtitle="登录后继续在星图上留下新的记忆。"
  >
    <form class="form" novalidate @submit.prevent="submit">
      <label class="field">
        <span class="field__label">邮箱</span>
        <input
          v-model="form.email"
          type="email"
          name="email"
          autocomplete="email"
          placeholder="you@example.com"
          :disabled="auth.pending"
        />
      </label>

      <label class="field">
        <span class="field__label">密码</span>
        <input
          v-model="form.password"
          type="password"
          name="password"
          autocomplete="current-password"
          placeholder="至少 6 位"
          :disabled="auth.pending"
        />
      </label>

      <p v-if="localError || auth.error" class="form__error" role="alert">{{ localError || auth.error }}</p>

      <button type="submit" class="btn btn--primary form__submit" :disabled="auth.pending">
        {{ auth.pending ? '正在确认星图…' : '登录' }}
      </button>
    </form>

    <template #foot>
      第一次来到这里？
      <RouterLink to="/register" class="form__link">创建账号，点亮第一颗星</RouterLink>
    </template>
  </AuthLayout>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.field__label {
  font-size: 0.74rem;
  letter-spacing: 0.14em;
  color: var(--faint);
}
.field input {
  width: 100%;
  padding: 0.72rem 0.9rem;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text);
  outline: none;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.field input::placeholder {
  color: rgba(169, 176, 201, 0.38);
}
.field input:focus {
  border-color: rgba(255, 212, 121, 0.55);
  background: rgba(255, 255, 255, 0.05);
}
.form__error {
  padding: 0.6rem 0.8rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 107, 157, 0.35);
  background: rgba(255, 107, 157, 0.08);
  color: #ffd0de;
  font-size: 0.8rem;
  line-height: 1.6;
}
.form__submit {
  width: 100%;
  margin-top: 0.3rem;
}
.form__link {
  color: var(--gold);
  text-decoration: none;
  margin-left: 0.25rem;
}
.form__link:hover {
  text-decoration: underline;
}
</style>
