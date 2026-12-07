import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/', redirect: '/publish' },
  { path: '/login', component: () => import('./views/Login.vue'), meta: { tab: false } },
  { path: '/publish', component: () => import('./views/Publish.vue'), meta: { tab: true, title: '发单' } },
  { path: '/pending', component: () => import('./views/Pending.vue'), meta: { tab: true, title: '接单' } },
  { path: '/my-orders', component: () => import('./views/MyOrders.vue'), meta: { tab: true, title: '订单' } },
  { path: '/profile', component: () => import('./views/Profile.vue'), meta: { tab: true, title: '我的' } },
  { path: '/detail/:id', component: () => import('./views/Detail.vue'), meta: { tab: false } },
  { path: '/legal', component: () => import('./views/Legal.vue'), meta: { tab: false } }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.afterEach((to) => {
  if (to.meta.title) document.title = to.meta.title + ' · 校园跑腿'
})

export default router
