<template>
  <div class="app-root">
    <router-view />
    <TabBar v-if="showTab" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import TabBar from './components/TabBar.vue'

const route = useRoute()
const showTab = computed(() => route.meta.tab !== false)
</script>

<style>
html, body, #app { margin: 0; padding: 0; height: 100%; }
body { background: #f8f9fa; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; -webkit-font-smoothing: antialiased; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.app-root { min-height: 100%; padding-bottom: env(safe-area-inset-bottom); }
</style>
