<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const overlay = computed(() => route.name === 'sky');

function logout() {
  auth.logout();
  router.push('/');
}
</script>

<template>
  <header class="nav" :class="{ 'nav--overlay': overlay }">
    <RouterLink to="/" class="nav__brand" aria-label="星屿首页">
      <span class="nav__mark" aria-hidden="true">
        <i />
      </span>
      <span class="nav__name">星屿</span>
      <span class="nav__latin">ASTER ISLE</span>
    </RouterLink>

    <nav class="nav__links" aria-label="主导航">
      <RouterLink to="/">星空</RouterLink>
      <RouterLink to="/archive">档案</RouterLink>
      <RouterLink to="/report">星象</RouterLink>
      <a href="/s/about" v-if="false">关于</a>
    </nav>

    <div class="nav__account">
      <template v-if="auth.isLoggedIn">
        <span class="nav__user">{{ auth.displayName }}</span>
        <button type="button" class="nav__logout" @click="logout">退出</button>
      </template>
      <template v-else>
        <RouterLink to="/login" class="nav__login">登录</RouterLink>
        <RouterLink to="/register" class="btn btn--small btn--primary">开始观星</RouterLink>
      </template>
    </div>
  </header>
</template>

<style scoped>
.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  padding: 1.15rem clamp(1.2rem, 4vw, 3.2rem);
  border-bottom: 1px solid var(--line);
  background: rgba(5, 6, 12, 0.72);
  backdrop-filter: blur(16px);
  position: sticky;
  top: 0;
  z-index: 40;
}
.nav--overlay {
  position: absolute;
  inset: 0 0 auto 0;
  border-bottom-color: transparent;
  background: linear-gradient(180deg, rgba(5, 6, 12, 0.72), transparent);
}
.nav__brand {
  display: inline-flex;
  align-items: baseline;
  gap: 0.55rem;
  text-decoration: none;
  color: var(--text);
}
.nav__mark {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1px solid rgba(255, 212, 121, 0.45);
  display: grid;
  place-items: center;
  align-self: center;
}
.nav__mark i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 0 0 10px var(--gold);
}
.nav__name {
  font-family: var(--serif);
  font-size: 1.2rem;
  letter-spacing: 0.16em;
}
.nav__latin {
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.34em;
  color: var(--faint);
}
.nav__links {
  display: flex;
  gap: clamp(1rem, 2.6vw, 2.2rem);
  font-size: 0.84rem;
  letter-spacing: 0.12em;
}
.nav__links a {
  color: var(--muted);
  text-decoration: none;
  padding: 0.3rem 0;
  border-bottom: 1px solid transparent;
  transition: color 0.25s ease, border-color 0.25s ease;
}
.nav__links a:hover {
  color: var(--text);
}
.nav__links a.router-link-active {
  color: var(--gold);
  border-bottom-color: rgba(255, 212, 121, 0.5);
}
.nav__account {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  font-size: 0.82rem;
}
.nav__user {
  color: var(--muted);
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.12em;
}
.nav__logout {
  background: none;
  border: none;
  color: var(--faint);
  font: inherit;
  cursor: pointer;
  padding: 0;
}
.nav__logout:hover {
  color: var(--rose);
}
.nav__login {
  color: var(--muted);
  text-decoration: none;
}
.nav__login:hover {
  color: var(--text);
}
@media (max-width: 720px) {
  .nav__links {
    display: none;
  }
  .nav__latin {
    display: none;
  }
}
</style>
