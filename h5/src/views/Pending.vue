<template>
  <div class="page">
    <div class="navbar">接单大厅</div>
    <div class="tip-bar">以下是附近 3 公里内的跑腿单，点击接单开始赚钱</div>

    <div v-if="loading" class="empty"><span class="empty-text">加载中...</span></div>
    <div v-else-if="list.length === 0" class="empty">
      <span class="empty-text">暂无待接订单</span>
      <span class="empty-sub">下拉刷新或稍后再来看看</span>
    </div>

    <div v-for="o in list" :key="o.id" class="order-card" @click="$router.push('/detail/' + o.id)">
      <div class="order-header">
        <span class="order-id">{{ o.id }}</span>
        <span class="price">¥{{ o.total }}</span>
      </div>
      <div class="order-body">
        <div class="order-meta">
          <span>取：{{ o.stationName }}</span>
          <span>送：{{ o.address }}</span>
        </div>
        <div class="order-pkgs">
          <span v-for="(p, i) in o.packages" :key="i" class="tag tag-gray">{{ p.express }} {{ p.code }}</span>
        </div>
      </div>
      <div class="order-foot">
        <span class="order-time">{{ fmt(o.createdAt) }}</span>
        <button class="btn-accept" @click.stop="accept(o)">立即接单</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api/index.js'
import { formatTime } from '../utils/store.js'

const list = ref([])
const loading = ref(true)

function fmt(ts) { return formatTime(ts) }

async function load() {
  loading.value = true
  try {
    list.value = await api.getPending()
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

async function accept(o) {
  if (!window.confirm('确认接下这单？')) return
  try {
    await api.acceptOrder(o.id)
    alert('接单成功！去详情页跟进')
    load()
  } catch (e) {
    alert(e?.msg || '接单失败')
  }
}

onMounted(load)
</script>

<style scoped>
.tip-bar { padding: 10px 16px; font-size: 12px; color: var(--text-sub); }
.order-id { font-size: 11px; color: var(--text-hint); }
.order-meta { font-size: 13px; display: flex; flex-direction: column; gap: 2px; margin-bottom: 6px; }
.order-time { font-size: 11px; color: var(--text-hint); }
.btn-accept { background: var(--primary); color: #fff; padding: 6px 14px; border-radius: 14px; font-size: 12px; font-weight: 600; }
</style>
