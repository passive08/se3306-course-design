import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    { path: '/', name: 'sky', component: () => import('@/views/SkyView.vue') },
    { path: '/archive', name: 'archive', component: () => import('@/views/ArchiveView.vue'), meta: { requiresAuth: true } },
    { path: '/report', name: 'report', component: () => import('@/views/ReportView.vue'), meta: { requiresAuth: true } },
    { path: '/memory/new', name: 'memory-new', component: () => import('@/views/MemoryFormView.vue'), meta: { requiresAuth: true } },
    { path: '/memory/:id/edit', name: 'memory-edit', component: () => import('@/views/MemoryFormView.vue'), meta: { requiresAuth: true } },
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
    { path: '/register', name: 'register', component: () => import('@/views/RegisterView.vue') },
    { path: '/s/:token', name: 'shared', component: () => import('@/views/SharedView.vue') },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue') }
  ]
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.ready) await auth.restore();
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if ((to.name === 'login' || to.name === 'register') && auth.isLoggedIn) {
    return { name: 'sky' };
  }
  return true;
});

export default router;
