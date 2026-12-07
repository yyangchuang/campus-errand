<template>
  <nav class="tabbar">
    <router-link
      v-for="item in tabs"
      :key="item.path"
      :to="item.path"
      class="tab-item"
      :class="{ active: isActive(item.path) }"
    >
      <img class="tab-ic" :src="isActive(item.path) ? ICONS[item.icActive] : ICONS[item.ic]" />
      <span class="tab-label">{{ item.label }}</span>
    </router-link>
  </nav>
</template>

<script setup>
import { useRoute } from 'vue-router'
import { ICONS } from '../utils/icons.js'

const route = useRoute()

const tabs = [
  { path: '/publish', label: '发单', ic: 'home_gray', icActive: 'home_orange' },
  { path: '/pending', label: '接单', ic: 'bike_gray', icActive: 'bike_orange' },
  { path: '/my-orders', label: '订单', ic: 'bell_gray', icActive: 'bell_orange' },
  { path: '/profile', label: '我的', ic: 'gear_gray', icActive: 'gear_orange' }
]

function isActive(p) {
  return route.path === p
}
</script>

<style scoped>
.tabbar {
  position: fixed; left: 0; right: 0; bottom: 0;
  height: 58px; background: #fff;
  border-top: 1px solid #e5e7eb;
  display: flex; z-index: 30;
  padding-bottom: env(safe-area-inset-bottom);
}
.tab-item {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 2px; color: #9aa0a6;
  font-size: 11px; text-decoration: none;
  transition: color 0.15s;
}
.tab-item.active { color: #ff6b35; }
.tab-ic { width: 24px; height: 24px; }
.tab-label { font-size: 11px; }
</style>
