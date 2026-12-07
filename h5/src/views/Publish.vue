<template>
  <div class="page">
    <div class="navbar">发单</div>

    <div class="notice-bar">温馨提示：易碎品/生鲜请选「急件」，不同地址建议分开发布</div>

    <div class="card">
      <div class="card-title">
        <img :src="ICONS.map_pin_orange" class="ci" />
        <span>快递驿站</span>
      </div>
      <select class="sel" v-model="stationIdx">
        <option v-for="(s, i) in stations" :key="i" :value="i">{{ s.name }}</option>
      </select>
      <div class="addr-hint">
        <img :src="ICONS.map_pin_gray" class="hint-ic" />
        <span>{{ stations[stationIdx]?.addr }}</span>
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <img :src="ICONS.package_orange" class="ci" />
        <span>要取的快递（{{ packages.length }}）</span>
      </div>

      <div v-for="(pkg, idx) in packages" :key="idx" class="expr-card">
        <img class="expr-del" :src="ICONS.x_gray" @click="removePackage(idx)" />
        <div class="expr-head">
          <span class="tag" :class="ptypeTagClass(pkg.ptype)">{{ ptypeLabel(pkg.ptype) }} ¥{{ pkg.price }}</span>
          <span v-if="pkg.name" class="expr-name">{{ pkg.name }}</span>
        </div>
        <div class="expr-info">
          <span class="hl">取件码 {{ pkg.code }}</span> · <span class="hl">尾号 {{ pkg.tail }}</span>
        </div>
        <div class="expr-foot">
          <span class="tag tag-gray">{{ pkg.express }}</span>
          <span>尾号 {{ pkg.tail }}</span>
        </div>
      </div>

      <div class="add-btn" @click="showSheet = true">
        <img :src="ICONS.plus_box_orange" class="add-plus" />
        <span>添加快递</span>
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <img :src="ICONS.home_orange" class="ci" />
        <span>送达信息</span>
      </div>
      <div class="row-input">
        <span class="lb">送达地址</span>
        <div class="vl"><input placeholder="如：3号宿舍楼 512室" v-model="address" /></div>
      </div>
      <div class="row-input">
        <span class="lb">希望送达</span>
        <div class="vl" @click="showEtaSheet = true">
          <span>{{ etaDisplay }}</span>
          <img :src="ICONS.chevron_gray" class="arr" />
        </div>
      </div>
      <div class="row-input">
        <span class="lb">备注（可选）</span>
      </div>
      <textarea class="ta" placeholder="如：到了打电话，大件帮忙抬一下" v-model="note"></textarea>
    </div>

    <div v-if="packages.length > 0" class="card price-card">
      <div class="price-head">
        <span class="ph-lbl">自动算出的跑腿费</span>
        <span class="price" style="font-size:20px">¥{{ totalPrice }}</span>
      </div>
      <div class="price-hint">共 {{ pkgCount }} 个快递 · 小¥3 / 中¥5 / 大¥10 / 急¥15</div>
    </div>

    <div v-if="packages.length > 0" class="sticky-action">
      <div class="sticky-info">
        <span class="total">¥{{ totalPrice }}</span>
        <span class="sticky-sub">{{ pkgCount }} 个快递</span>
      </div>
      <button class="btn-primary" style="width:auto;padding:10px 30px" @click="submitOrder">立即发布</button>
    </div>

    <div v-if="showSheet" class="sheet-mask" @click="showSheet = false"></div>
    <div v-if="showSheet" class="sheet-wrap">
      <div class="sheet-title">
        <span>手动填写快递信息</span>
        <img :src="ICONS.x_orange" class="sheet-close" @click="showSheet = false" />
      </div>
      <div class="sheet-scroll">
        <div class="input-sim">
          <span class="lb">快递公司</span>
          <div class="quick-express">
            <span v-for="(e, i) in expressList" :key="i" class="qe" :class="{ active: tempExpressIdx === i }" @click="tempExpressIdx = i">{{ e }}</span>
          </div>
        </div>
        <div class="input-sim">
          <span class="lb">取件码 <span class="req">*</span></span>
          <input class="tf" placeholder="如：SF-3382" v-model="tempCode" />
        </div>
        <div class="input-sim">
          <span class="lb">手机尾号 <span class="req">*</span></span>
          <input class="tf" placeholder="如：8888" maxlength="4" v-model="tempTail" />
        </div>
        <div class="input-sim">
          <span class="lb">备注名（可选）</span>
          <input class="tf" placeholder="如：运动鞋鞋盒、衣服" v-model="tempName" />
        </div>
        <div class="ptype-label">选包裹类型（用于定价）</div>
        <div class="ptype-pick-inline">
          <div v-for="pt in ptypeOptions" :key="pt.key" class="ptype-chip" :class="{ active: tempPtype === pt.key }" @click="tempPtype = pt.key">
            <img class="chip-icon" :src="ICONS[pt.iconKey]" />
            <span class="chip-name">{{ pt.label }}</span>
            <span class="chip-price">¥{{ pricing[pt.key] }}</span>
          </div>
        </div>
      </div>
      <button class="btn-primary confirm-btn" @click="confirmAdd">确认添加</button>
    </div>

    <div v-if="showToast" class="toast">{{ showToast }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ICONS } from '../utils/icons.js'
import { api } from '../api/index.js'
import { pricing, expressList, getCurrentUser } from '../utils/store.js'

const router = useRouter()
const stations = ref([{ id: 'S001', name: '顺丰驿站', addr: '1号宿舍楼北' }])
const stationIdx = ref(0)
const packages = ref([])
const address = ref('')
const note = ref('')
const etaDisplay = ref('立即送达')
const showSheet = ref(false)
const showToast = ref('')

const tempExpressIdx = ref(0)
const tempCode = ref('')
const tempTail = ref('')
const tempName = ref('')
const tempPtype = ref('mid')

const ptypeOptions = [
  { key: 'small', label: '小包裹', iconKey: 'package_gray' },
  { key: 'mid', label: '中包裹', iconKey: 'package_orange' },
  { key: 'big', label: '大包裹', iconKey: 'package_red' },
  { key: 'urgent', label: '急件', iconKey: 'bolt_orange' }
]

const totalPrice = computed(() => packages.value.reduce((s, p) => s + p.price, 0))
const pkgCount = computed(() => packages.value.length)

function ptypeLabel(k) { return ptypeOptions.find(o => o.key === k)?.label || k }
function ptypeTagClass(k) {
  if (k === 'small') return 'tag-gray'
  if (k === 'mid') return 'tag-orange'
  if (k === 'big') return 'tag-red'
  return 'tag-orange'
}

function toast(msg) { showToast.value = msg; setTimeout(() => showToast.value = '', 1500) }

function removePackage(idx) { packages.value.splice(idx, 1) }

function confirmAdd() {
  if (!tempCode.value) { toast('请填写取件码'); return }
  if (!tempTail.value) { toast('请填写手机尾号'); return }
  packages.value.push({
    express: expressList[tempExpressIdx.value],
    code: tempCode.value,
    tail: tempTail.value,
    ptype: tempPtype.value,
    price: pricing[tempPtype.value] || 3,
    name: tempName.value
  })
  showSheet.value = false
  tempCode.value = ''; tempTail.value = ''; tempName.value = ''; tempPtype.value = 'mid'
  toast('已添加')
}

async function submitOrder() {
  if (!getCurrentUser()) { toast('请先登录'); router.push('/login'); return }
  if (packages.value.length === 0) { toast('请至少添加一个快递'); return }
  if (!address.value) { toast('请填写送达地址'); return }

  const confirm = window.confirm(`确认支付 ¥${totalPrice.value}？发单需先付款，跑腿员接单后开始取件`)
  if (!confirm) return

  const station = stations.value[stationIdx.value]
  const req = {
    stationId: station.id,
    stationName: station.name,
    stationAddr: station.addr || '',
    address: address.value,
    note: note.value || '',
    total: totalPrice.value,
    estimatedTime: '',
    packages: packages.value.map(p => ({ ...p }))
  }

  try {
    await api.createOrder(req)
    toast('发布成功！')
    setTimeout(() => {
      packages.value = []; address.value = ''; note.value = ''
      router.replace('/my-orders')
    }, 800)
  } catch (e) {
    toast(e?.msg || '发布失败')
  }
}

const showEtaSheet = ref(false)

onMounted(async () => {
  try {
    stations.value = await api.getStations()
  } catch (e) {
    console.error(e)
  }
})
</script>

<style scoped>
.ci { width: 18px; height: 18px; margin-right: 6px; }
.sel { width: 100%; padding: 8px; border: 1px solid #e5e7eb; border-radius: 8px; font-size: 14px; background: #fff; margin-bottom: 6px; }
.add-plus { width: 20px; height: 20px; }
.hint-ic { width: 12px; height: 12px; margin-right: 4px; opacity: 0.6; }
.arr { width: 14px; height: 14px; opacity: 0.5; }
.sheet-close { width: 20px; height: 20px; cursor: pointer; }
.chip-icon { width: 16px; height: 16px; }
.notice-bar { padding: 8px 16px; font-size: 11px; color: #ff6b35; background: #fff7f3; margin: 0 12px; border-radius: 8px; margin-top: 8px; }
.ptype-label { font-size: 13px; color: var(--text-sub); margin: 10px 0 8px; }
</style>
