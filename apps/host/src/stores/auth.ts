import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { UserProfile } from '@aster/shared';
import { api, TOKEN_KEY } from '@/api';

/** 账号状态：token 持久化到 localStorage，刷新后自动恢复登录态。 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY));
  const user = ref<UserProfile | null>(null);
  const ready = ref(false);
  const pending = ref(false);
  const error = ref('');

  const isLoggedIn = computed(() => Boolean(token.value && user.value));
  const displayName = computed(() => user.value?.displayName ?? '观星者');

  function persist(nextToken: string, nextUser: UserProfile) {
    token.value = nextToken;
    user.value = nextUser;
    localStorage.setItem(TOKEN_KEY, nextToken);
  }

  function logout() {
    token.value = null;
    user.value = null;
    localStorage.removeItem(TOKEN_KEY);
  }

  async function restore() {
    if (!token.value) {
      ready.value = true;
      return;
    }
    try {
      user.value = await api.me();
    } catch {
      logout();
    } finally {
      ready.value = true;
    }
  }

  async function login(email: string, password: string) {
    pending.value = true;
    error.value = '';
    try {
      const result = await api.login(email, password);
      persist(result.token, result.user);
    } catch (err) {
      error.value = err instanceof Error ? err.message : '登录失败';
      throw err;
    } finally {
      pending.value = false;
    }
  }

  async function register(email: string, password: string, displayName: string) {
    pending.value = true;
    error.value = '';
    try {
      const result = await api.register(email, password, displayName);
      persist(result.token, result.user);
    } catch (err) {
      error.value = err instanceof Error ? err.message : '注册失败';
      throw err;
    } finally {
      pending.value = false;
    }
  }

  return { token, user, ready, pending, error, isLoggedIn, displayName, restore, login, register, logout };
});
