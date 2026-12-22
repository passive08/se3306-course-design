<script setup lang="ts">
import { useRoute } from 'vue-router';

const route = useRoute();
</script>

<template>
  <section class="missing">
    <p class="eyebrow">404 · LOST IN THE SKY</p>
    <h1 class="missing__code">404</h1>
    <h2 class="missing__title">这一页漂到了星图之外</h2>
    <p class="missing__desc">
      没有找到 <code>{{ route.fullPath }}</code>。也许链接写错了，也许它已经被收起。
    </p>
    <div class="missing__actions">
      <RouterLink to="/" class="btn btn--primary">回到星空</RouterLink>
      <RouterLink to="/archive" class="btn btn--ghost">打开记忆档案</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.missing {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  padding: 4rem 1.4rem;
  text-align: center;
}
.missing__code {
  font-family: var(--serif);
  font-size: clamp(4.5rem, 14vw, 8.5rem);
  font-weight: 500;
  line-height: 1;
  background: linear-gradient(160deg, var(--gold), var(--rose) 55%, var(--violet));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  letter-spacing: 0.04em;
}
.missing__title {
  font-family: var(--serif);
  font-size: 1.4rem;
  font-weight: 500;
}
.missing__desc {
  max-width: 26rem;
  font-size: 0.86rem;
  color: var(--muted);
  line-height: 1.9;
}
.missing__desc code {
  font-family: var(--mono);
  font-size: 0.78rem;
  color: var(--gold);
  word-break: break-all;
}
.missing__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.8rem;
  margin-top: 1.2rem;
}
</style>
