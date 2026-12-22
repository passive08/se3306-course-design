<script setup lang="ts">
withDefaults(
  defineProps<{
    kicker: string;
    title: string;
    subtitle: string;
  }>(),
  {}
);
</script>

<template>
  <section class="auth">
    <div class="auth__aside">
      <div class="auth__sky" aria-hidden="true">
        <span
          v-for="n in 46"
          :key="n"
          class="auth__star"
          :style="{
            left: `${(n * 37) % 100}%`,
            top: `${(n * 61) % 100}%`,
            animationDelay: `${(n % 9) * 0.4}s`,
            opacity: 0.18 + (n % 7) * 0.09
          }"
        />
      </div>
      <div class="auth__aside-inner">
        <RouterLink to="/" class="auth__brand">
          <span class="auth__mark"><i /></span>
          星屿 <em>ASTER ISLE</em>
        </RouterLink>
        <p class="eyebrow">{{ kicker }}</p>
        <h1 class="auth__title">
          把记忆<br />
          <em>写成星空</em>
        </h1>
        <p class="auth__lede">
          情绪决定星光的色温，时间决定它的轨迹。每一次写下，都会在这片只属于你的天空里，再亮起一颗。
        </p>
        <ul class="auth__points">
          <li><span>01</span>可旋转、可缩放的三维星图，从任何角度看自己的记忆。</li>
          <li><span>02</span>五档情绪色温，让「那天的心情」一眼可见。</li>
          <li><span>03</span>单颗星可生成公开分享链接，把某一天递给别人。</li>
        </ul>
      </div>
    </div>

    <div class="auth__main">
      <div class="auth__card panel">
        <p class="eyebrow">{{ kicker }}</p>
        <h2 class="auth__card-title">{{ title }}</h2>
        <p class="auth__card-sub">{{ subtitle }}</p>
        <slot />
        <div class="auth__foot">
          <slot name="foot" />
        </div>
      </div>
      <p class="auth__note">数据保存在你自己的服务器上 · 不接入任何第三方统计</p>
    </div>
  </section>
</template>

<style scoped>
.auth {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  min-height: 100vh;
}

.auth__aside {
  position: relative;
  display: flex;
  align-items: center;
  overflow: hidden;
  padding: clamp(2rem, 5vw, 4.5rem);
  border-right: 1px solid var(--line);
  background:
    radial-gradient(ellipse 60% 45% at 30% 30%, rgba(104, 76, 214, 0.28), transparent 65%),
    radial-gradient(ellipse 40% 35% at 80% 80%, rgba(46, 160, 150, 0.16), transparent 70%),
    #04050a;
}

.auth__sky {
  position: absolute;
  inset: 0;
}

.auth__star {
  position: absolute;
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: rgba(238, 240, 248, 0.75);
  box-shadow: 0 0 6px rgba(238, 240, 248, 0.6);
  animation: twinkle 5.5s ease-in-out infinite alternate;
}

.auth__aside-inner {
  position: relative;
  z-index: 1;
  max-width: 30rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.auth__brand {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-family: var(--serif);
  font-size: 1.15rem;
  letter-spacing: 0.16em;
  text-decoration: none;
  color: var(--text);
  margin-bottom: 1.6rem;
}

.auth__brand em {
  font-family: var(--mono);
  font-style: normal;
  font-size: 9px;
  letter-spacing: 0.32em;
  color: var(--faint);
}

.auth__mark {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1px solid rgba(255, 212, 121, 0.45);
  display: grid;
  place-items: center;
}

.auth__mark i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 0 0 10px var(--gold);
}

.auth__title {
  font-family: var(--serif);
  font-size: clamp(2.2rem, 3.6vw, 3.2rem);
  font-weight: 500;
  line-height: 1.12;
}

.auth__title em {
  font-style: normal;
  background: linear-gradient(105deg, var(--gold), var(--rose) 60%, var(--violet));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.auth__lede {
  max-width: 26rem;
  font-size: 0.92rem;
  line-height: 1.95;
  color: var(--muted);
}

.auth__points {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin-top: 0.9rem;
  padding: 1.3rem 0 0;
  border-top: 1px solid var(--line);
  font-size: 0.84rem;
  line-height: 1.8;
  color: var(--muted);
}

.auth__points span {
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.14em;
  color: var(--gold);
  margin-right: 0.55rem;
}

.auth__main {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 1.2rem;
  padding: clamp(1.6rem, 4vw, 3.4rem);
}

.auth__card {
  width: min(26rem, 100%);
  padding: 2.2rem 1.9rem 1.8rem;
}

.auth__card-title {
  font-family: var(--serif);
  font-size: 1.55rem;
  font-weight: 500;
  margin: 0.55rem 0 0.35rem;
}

.auth__card-sub {
  font-size: 0.82rem;
  line-height: 1.8;
  color: var(--muted);
  margin-bottom: 1.5rem;
}

.auth__foot {
  margin-top: 1.35rem;
  padding-top: 1.1rem;
  border-top: 1px solid var(--line);
  font-size: 0.8rem;
  color: var(--faint);
}

.auth__note {
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.16em;
  color: rgba(169, 176, 201, 0.35);
  text-align: center;
}

@keyframes twinkle {
  from {
    opacity: 0.12;
  }
  to {
    opacity: 0.75;
  }
}

@media (max-width: 900px) {
  .auth {
    grid-template-columns: minmax(0, 1fr);
  }
  .auth__aside {
    display: none;
  }
  .auth__main {
    min-height: 100vh;
  }
}
</style>
