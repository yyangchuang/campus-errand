<template>
  <div class="page">
    <div class="navbar">
      <span class="back" @click="$router.back()">←</span>
      订单详情
    </div>

    <div v-if="!order" class="empty"><span class="empty-text">加载中...</span></div>

    <template v-else>
      <div class="card">
        <div class="row-input">
          <span class="lb">订单号</span><span>{{ order.id }}</span>
        </div>
        <div class="row-input">
          <span class="lb">状态</span>
          <span class="status-badge" :class="'status-' + order.status">{{ statusLabel(order.status) }}</span>
        </div>
        <div class="row-input">
          <span class="lb">金额</span><span class="price" style="font-size:16px">¥{{ order.total }}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title">取件信息</div>
        <div class="info-row"><span class="lb">驿站</span><span>{{ order.stationName }}</span></div>
        <div class="info-row"><span class="lb">地址</span><span>{{ order.stationAddr || '-' }}</span></div>
      </div>

      <div class="card">
        <div class="card-title">送达信息</div>
        <div class="info-row"><span class="lb">送达地址</span><span>{{ order.address }}</span></div>
        <div class="info-row" v-if="order.note"><span class="lb">备注</span><span>{{ order.note }}</span></div>
      </div>

      <div class="card">
        <div class="card-title">快递（{{ order.packages?.length || 0 }}）</div>
        <div v-for="(p, i) in order.packages" :key="i" class="pkg-row">
          <div class="pkg-head">
            <span class="tag tag-gray">{{ p.express }}</span>
            <span class="tag" :class="ptypeTagClass(p.ptype)">{{ ptypeLabel(p.ptype) }}</span>
            <span class="price" style="font-size:13px">¥{{ p.price }}</span>
          </div>
          <div class="pkg-detail">取件码 {{ p.code }} · 尾号 {{ p.tail }}</div>
          <div v-if="p.name" class="pkg-name">{{ p.name }}</div>
        </div>
      </div>

      <div v-if="showActions" class="actions">
        <button v-if="order.status === 'pending' && isCustomer" class="btn-ghost" @click="cancel">取消订单</button>
        <button v-if="order.status === 'accepted' && isRunner" class="btn-primary" @click="pickup">确认取件</button>
        <button v-if="order.status === 'delivering' && isRunner" class="btn-primary" @click="deliver">标记送达</button>
        <button v-if="order.status === 'delivered' && isCustomer" class="btn-primary" @click="confirm">确认送达</button>
      </div>
    </template>

    <div v-if="showToast" class="toast">{{ showToast }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api/index.js'
import { getCurrentUser } from '../utils/store.js'

const route = useRoute()
const order = ref(null)
const showToast = ref('')

const user = computed(() => getCurrentUser())
const isCustomer = computed(() => user.value?.role === 'customer')
const isRunner = computed(() => user.value?.role === 'runner')
const showActions = computed(() => order.value && isCustomer.value || isRunner.value)

function toast(msg) { showToast.value = msg; setTimeout(() => showToast.value = '', 1500) }

function statusLabel(s) {
  return { pending: '待接单', accepted: '已接单', delivering: '配送中', delivered: '已送达', completed: '已完成', cancelled: '已取消' }[s] || s
}
function ptypeLabel(k) { return { small: '小包裹', mid: '中包裹', big: '大包裹', urgent: '急件' }[k] || k }
function ptypeTagClass(k) {
  if (k === 'small') return 'tag-gray'
  if (k === 'mid') return 'tag-orange'
  if (k === 'big') return 'tag-red'
  return 'tag-orange'
}

async function load() {
  try { order.value = await api.getOrder(route.params.id) } catch (e) { console.error(e) }
}

async function cancel() {
  if (!window.confirm('确认取消订单？')) return
  await api.cancelOrder(order.value.id); toast('已取消'); setTimeout(load, 500)
}
async function pickup() { await api.pickupOrder(order.value.id); toast('已取件'); setTimeout(load, 500) }
async function deliver() {
  const proof = window.prompt('请输入送达凭证（照片链接或备注）', '')
  await api.deliverOrder(order.value.id, proof); toast('已标记送达'); setTimeout(load, 500)
}
async function confirm() {
  if (!window.confirm('确认订单已送达？')) return
  await api.confirmOrder(order.value.id); toast('已确认'); setTimeout(load, 500)
}

onMounted(load)
</script>

<style scoped>
.back { font-size: 18px; padding: 0 12px; }
.status-badge { font-size: 12px; font-weight: 600; }
.info-row { display: flex; gap: 10px; padding: 6px 0; font-size: 13px; }
.info-row .lb { color: var(--text-sub); width: 70px; flex-shrink: 0; }
.pkg-row { padding: 8px 0; border-bottom: 1px solid #f3f4f6; }
.pkg-row:last-child { border-bottom: none; }
.pkg-head { display: flex; gap: 6px; align-items: center; }
.pkg-detail { font-size: 13px; margin-top: 4px; }
.pkg-name { font-size: 12px; color: var(--text-hint); }
.actions { padding: 12px 24px; display: flex; gap: 10px; }
.actions button { flex: 1; }
</style>
