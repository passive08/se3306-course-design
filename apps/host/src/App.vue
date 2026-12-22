<script setup lang="ts">
import { onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import AppNav from '@/components/AppNav.vue';

const auth = useAuthStore();
const ui = useUiStore();
const route = useRoute();

onMounted(() => {
  void auth.restore();
});
</script>

<template>
  <div class="app">
    <AppNav />
    <main class="app__body">
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </main>
    <Transition name="toast">
      <div v-if="ui.message" class="toast" :class="`toast--${ui.tone}`" role="status">{{ ui.message }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.app__body {
  flex: 1;
  display: flex;
  flex-direction: column;
}
</style>
