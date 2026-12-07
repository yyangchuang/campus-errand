<template>
  <div class="login-page">
    <div class="brand-top">
      <img class="brand-logo" :src="ICONS.runner_orange" />
      <span class="brand-name">校园跑腿</span>
    </div>

    <div class="hero">
      <img class="hero-img" src="@/assets/login_bg.jpg" />
    </div>

    <div class="promo">
      <span class="promo-title">新人首单立减</span>
      <div class="promo-price">
        <span class="promo-num">5</span>
        <span class="promo-unit">元</span>
      </div>
      <span class="promo-sub">代取快递 · 30 分钟达</span>
    </div>

    <div class="btns">
      <button class="btn-primary" :class="{ disabled: !agreed || loading }" @click="onDevLogin('customer')">
        <img class="btn-ic" :src="ICONS.wechat_white" />
        <span>一键登录（顾客）</span>
      </button>
      <button class="btn-secondary" :class="{ disabled: !agreed || loading }" @click="onDevLogin('runner')">
        <img class="btn-ic" :src="ICONS.bike_orange" />
        <span>一键登录（跑腿员）</span>
      </button>
    </div>

    <div class="agree-row" @click="agreed = !agreed">
      <div class="agree-box" :class="{ on: agreed }">
        <img v-if="agreed" :src="ICONS.check_white" />
      </div>
      <span class="agree-txt">我已阅读并同意<a href="#/legal" target="_blank">《服务协议》</a>和<a href="#/legal" target="_blank">《隐私政策》</a></span>
    </div>

    <div v-if="env !== 'production'" class="dev-entry" @click="showPhonePanel = true">
      测试账号
    </div>

    <div v-if="showToast" class="toast">{{ showToast }}</div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ICONS } from '../utils/icons.js'
import { api } from '../api/index.js'
import { setCurrentUser } from '../utils/store.js'

const router = useRouter()
const agreed = ref(true)
const loading = ref(false)
const showToast = ref('')
const showPhonePanel = ref(false)
const env = ref(import.meta.env.MODE)

function toast(msg) {
  showToast.value = msg
  setTimeout(() => showToast.value = '', 1500)
}

async function onDevLogin(role) {
  if (!agreed.value) { toast('请先同意协议'); return }
  if (loading.value) return
  loading.value = true
  try {
    const resp = await api.devLogin(role + '_demo')
    api.saveToken(resp.token)
    setCurrentUser(resp.userInfo)
    toast('登录成功')
    setTimeout(() => { router.replace('/publish') }, 500)
  } catch (e) {
    toast(e?.msg || '登录失败')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page { min-height: 100vh; background: #fff; display: flex; flex-direction: column; align-items: center; padding: 40px 24px 24px; }
.brand-top { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
.brand-logo { width: 32px; height: 32px; }
.brand-name { font-size: 20px; font-weight: 700; color: #ff6b35; }
.hero { margin: 20px 0; }
.hero-img { width: 240px; height: 240px; object-fit: contain; }
.promo { text-align: center; margin-bottom: 28px; }
.promo-title { font-size: 22px; font-weight: 700; color: #1f2937; display: block; }
.promo-price { display: flex; align-items: baseline; justify-content: center; gap: 2px; margin: 6px 0; }
.promo-num { font-size: 52px; font-weight: 900; color: #ff6b35; line-height: 1; }
.promo-unit { font-size: 20px; font-weight: 700; color: #ff6b35; }
.promo-sub { font-size: 12px; color: #9ca3af; }
.btns { width: 100%; display: flex; flex-direction: column; gap: 12px; }
.btn-ic { width: 18px; height: 18px; margin-right: 6px; }
.btns button { display: flex; align-items: center; justify-content: center; gap: 6px; }
.btn-secondary {
  width: 100%; background: #fff; color: #ff6b35;
  border: 1.5px solid #ff6b35; border-radius: 26px;
  padding: 12px 0; font-size: 14px; font-weight: 600;
}
.agree-row { display: flex; align-items: flex-start; gap: 8px; margin-top: 20px; font-size: 11px; color: #9ca3af; line-height: 1.5; cursor: pointer; }
.agree-box { width: 16px; height: 16px; border-radius: 50%; border: 1px solid #d1d5db; flex-shrink: 0; display: flex; align-items: center; justify-content: center; margin-top: 1px; }
.agree-box.on { background: #ff6b35; border-color: #ff6b35; }
.agree-box.on img { width: 10px; height: 10px; }
.agree-txt a { color: #ff6b35; }
.dev-entry { margin-top: 20px; font-size: 12px; color: #ff6b35; }
</style>
