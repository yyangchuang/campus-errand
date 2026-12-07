<template>
  <div class="page">
    <div class="navbar">我的订单</div>

    <div class="tabs">
      <button
        v-for="t in tabs" :key="t.role"
        class="tab" :class="{ active: activeTab === t.role }"
        @click="switchTab(t.role)"
      >{{ t.label }}</button>
    </div>

    <div v-if="loading" class="empty"><span class="empty-text">加载中...</span></div>
    <div v-else-if="list.length === 0" class="empty">
      <span class="empty-text">暂无{{ activeTab === 'customer' ? '发布' : '接到' }}的订单</span>
      <span class="empty-sub">快去{{ activeTab === 'customer' ? '发布' : '接单' }}一单吧</span>
    </div>

    <div v-for="o in list" :key="o.id" class="order-card" @click="$router.push('/detail/' + o.id)">
      <div class="order-header">
        <span class="order-id">{{ o.id }}</span>
        <span class="status-badge" :class="'status-' + o.status">{{ statusLabel(o.status) }}</span>
      </div>
      <div class="order-body">
        <div class="order-meta">
          <span>取：{{ o.stationName }}</span>
          <span>送：{{ o.address }}</span>
        </div>
        <div class="order-pkgs">
          <span v-for="(p, i) in o.packages" :key="i" class="tag tag-gray">{{ p.express }}</span>
        </div>
      </div>
      <div class="order-foot">
        <span class="price" style="font-size:15px">¥{{ o.total }}</span>
        <span class="order-time">{{ fmt(o.createdAt) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api/index.js'
import { formatTime } from '../utils/store.js'

const tabs = [
  { role: 'customer', label: '我发布的' },
  { role: 'runner', label: '我接的单' }
]
const activeTab = ref('customer')
const list = ref([])
const loading = ref(true)

function fmt(ts) { return formatTime(ts) }

function statusLabel(s) {
  return { pending: '待接单', accepted: '已接单', delivering: '配送中', delivered: '已送达', completed: '已完成', cancelled: '已取消' }[s] || s
}

async function load() {
  loading.value = true
  try {
    list.value = await api.getMine(activeTab.value)
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

function switchTab(role) { activeTab.value = role; load() }

onMounted(load)
</script>

<style scoped>
.tabs { display: flex; background: #fff; border-bottom: 1px solid var(--border); padding: 0 12px; }
.tab {
  flex: 1; padding: 12px 0; font-size: 14px; color: var(--text-sub);
  border-bottom: 2px solid transparent;
}
.tab.active { color: var(--primary); border-bottom-color: var(--primary); font-weight: 600; }
.order-id { font-size: 11px; color: var(--text-hint); }
.status-badge { font-size: 11px; font-weight: 600; }
.order-meta { font-size: 13px; display: flex; flex-direction: column; gap: 2px; margin-bottom: 6px; }
.order-time { font-size: 11px; color: var(--text-hint); }
</style>
