<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AuthLayout from '@/components/AuthLayout.vue';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const form = reactive({ displayName: '', email: '', password: '', confirm: '' });
const localError = ref('');

function redirectTarget(): string {
  const raw = route.query.redirect;
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/';
}

function validate(): string {
  const name = form.displayName.trim();
  if (name.length < 1 || name.length > 20) return '昵称需为 1-20 个字符';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return '邮箱格式不正确';
  if (form.password.length < 6) return '密码至少 6 位';
  if (form.password !== form.confirm) return '两次输入的密码不一致';
  return '';
}

async function submit() {
  localError.value = validate();
  if (localError.value) return;
  try {
    await auth.register(form.email.trim(), form.password, form.displayName.trim());
    await router.push(redirectTarget());
  } catch {
    /* 错误信息由 store 写入 auth.error */
  }
}
</script>

<template>
  <AuthLayout
    kicker="NEW STARGAZER"
    title="创建你的星屿"
    subtitle="只需要一个昵称和邮箱，不需要手机号与其他信息。"
  >
    <form class="form" novalidate @submit.prevent="submit">
      <label class="field">
        <span class="field__label">昵称</span>
        <input
          v-model="form.displayName"
          type="text"
          name="displayName"
          maxlength="20"
          autocomplete="nickname"
          placeholder="你希望星空里怎么称呼你"
          :disabled="auth.pending"
        />
      </label>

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

      <div class="form__row">
        <label class="field">
          <span class="field__label">密码</span>
          <input
            v-model="form.password"
            type="password"
            name="password"
            autocomplete="new-password"
            placeholder="至少 6 位"
            :disabled="auth.pending"
          />
        </label>
        <label class="field">
          <span class="field__label">确认密码</span>
          <input
            v-model="form.confirm"
            type="password"
            name="confirm"
            autocomplete="new-password"
            placeholder="再输入一次"
            :disabled="auth.pending"
          />
        </label>
      </div>

      <p v-if="localError || auth.error" class="form__error" role="alert">{{ localError || auth.error }}</p>

      <button type="submit" class="btn btn--primary form__submit" :disabled="auth.pending">
        {{ auth.pending ? '正在点亮星空…' : '创建账号' }}
      </button>
    </form>

    <template #foot>
      已经有账号了？
      <RouterLink to="/login" class="form__link">直接登录</RouterLink>
    </template>
  </AuthLayout>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.form__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.8rem;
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
@media (max-width: 480px) {
  .form__row {
    grid-template-columns: 1fr;
  }
}
</style>
