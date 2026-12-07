<template>
  <div class="page">
    <div class="navbar">我的</div>

    <div class="profile-card">
      <img class="avatar" :src="user?.avatar || ICONS.runner_orange" />
      <div class="user-info">
        <div class="nickname">{{ user?.nickname || '未登录' }}</div>
        <div class="role-tag" :class="roleClass">{{ roleLabel }}</div>
      </div>
    </div>

    <div v-if="isRunner" class="stats">
      <div class="stat-item">
        <div class="stat-num price">¥{{ income.total || 0 }}</div>
        <div class="stat-label">累计收入</div>
      </div>
      <div class="stat-item">
        <div class="stat-num">{{ income.count || 0 }}</div>
        <div class="stat-label">完成订单</div>
      </div>
      <div class="stat-item">
        <div class="stat-num price">¥{{ income.today || 0 }}</div>
        <div class="stat-label">今日收入</div>
      </div>
    </div>

    <div class="card menu-card">
      <div class="menu-item" @click="switchRole('customer_demo')">
        <img :src="ICONS.home_orange" class="mi-ic" />
        <span>切换到顾客身份</span>
        <span class="arrow">›</span>
      </div>
      <div class="menu-item" @click="switchRole('runner_demo')">
        <img :src="ICONS.bike_orange" class="mi-ic" />
        <span>切换到跑腿员身份</span>
        <span class="arrow">›</span>
      </div>
    </div>

    <div class="card menu-card">
      <div class="menu-item" @click="$router.push('/legal')">
        <img :src="ICONS.gear_gray" class="mi-ic" />
        <span>服务协议与隐私政策</span>
        <span class="arrow">›</span>
      </div>
      <div class="menu-item" @click="logout">
        <img :src="ICONS.x_gray" class="mi-ic" />
        <span style="color:#dc2626">退出登录</span>
        <span class="arrow">›</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ICONS } from '../utils/icons.js'
import { api } from '../api/index.js'
import { getCurrentUser, clearCurrentUser } from '../utils/store.js'

const router = useRouter()
const user = ref(getCurrentUser())
const income = ref({ total: 0, count: 0, today: 0 })

const isRunner = computed(() => user.value?.role === 'runner')
const roleLabel = computed(() => user.value?.role === 'runner' ? '跑腿员' : '顾客')
const roleClass = computed(() => user.value?.role === 'runner' ? 'role-runner' : 'role-customer')

async function switchRole(openid) {
  try {
    const resp = await api.devLogin(openid)
    api.saveToken(resp.token)
    clearCurrentUser()
    localStorage.setItem('currentUser', JSON.stringify(resp.userInfo))
    user.value = resp.userInfo
    alert('已切换身份')
    router.replace('/publish')
  } catch (e) { alert(e?.msg || '切换失败') }
}

function logout() {
  if (!window.confirm('确认退出登录？')) return
  api.clearToken()
  clearCurrentUser()
  router.replace('/login')
}

onMounted(async () => {
  user.value = getCurrentUser()
  if (isRunner.value) {
    try { income.value = await api.getIncome('week') } catch (e) { console.error(e) }
  }
})
</script>

<style scoped>
.profile-card {
  display: flex; align-items: center; gap: 12px;
  padding: 20px 16px; background: linear-gradient(135deg, #ff6b35, #ff8f5e);
  color: #fff; border-radius: 0; margin: 0;
}
.avatar { width: 56px; height: 56px; border-radius: 50%; border: 2px solid #fff; background: #fff; }
.user-info .nickname { font-size: 17px; font-weight: 600; }
.role-tag {
  display: inline-block; padding: 2px 8px; font-size: 11px; margin-top: 4px;
  border-radius: 10px; background: rgba(255,255,255,0.25);
}

.stats { display: flex; background: #fff; margin: 0 12px; border-radius: 12px; padding: 16px 0; border: 1px solid var(--border); }
.stat-item { flex: 1; text-align: center; }
.stat-num { font-size: 20px; font-weight: 700; }
.stat-label { font-size: 11px; color: var(--text-hint); margin-top: 2px; }

.menu-card { padding: 0; }
.menu-item {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 16px; border-bottom: 1px solid #f3f4f6;
  font-size: 14px; cursor: pointer;
}
.menu-item:last-child { border-bottom: none; }
.mi-ic { width: 20px; height: 20px; }
.arrow { margin-left: auto; color: var(--text-hint); font-size: 18px; }
</style>
