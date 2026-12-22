import { createRouter, createMemoryHistory, type Router } from 'vue-router';
import { defineComponent } from 'vue';

export const Blank = defineComponent({
  name: 'Blank',
  render: () => null
});

/** 与真实路由表同构的内存路由，供组件/页面测试挂载使用（不包含登录守卫）。 */
export function makeRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'sky', component: Blank },
      { path: '/archive', name: 'archive', component: Blank },
      { path: '/report', name: 'report', component: Blank },
      { path: '/memory/new', name: 'memory-new', component: Blank },
      { path: '/memory/:id/edit', name: 'memory-edit', component: Blank },
      { path: '/login', name: 'login', component: Blank },
      { path: '/register', name: 'register', component: Blank },
      { path: '/s/:token', name: 'shared', component: Blank },
      { path: '/:pathMatch(.*)*', name: 'not-found', component: Blank }
    ]
  });
}

export async function atRouter(path: string): Promise<Router> {
  const router = makeRouter();
  await router.push(path);
  await router.isReady();
  return router;
}
