<template>
  <div class="page">
    <div class="navbar">
      <span class="back" @click="$router.back()">←</span>
      服务协议与隐私政策
    </div>
    <div class="legal-content">
      <h3>校园跑腿服务协议</h3>
      <p>欢迎使用校园跑腿平台！本协议是您与校园跑腿之间关于使用本平台服务所订立的协议。</p>
      <p>1. 校园跑腿为用户提供代取快递等校园跑腿服务的撮合平台。</p>
      <p>2. 用户发布跑腿需求需填写真实有效的信息，并按约定价格支付费用。</p>
      <p>3. 跑腿员接单后应尽快完成服务，不得无故取消。</p>
      <p>4. 如遇物品损坏、丢失等情况，双方可协商解决，平台协助调解。</p>
      <p>5. 严禁利用本平台从事任何违法违规活动，违者平台有权冻结账号。</p>

      <h3>隐私政策</h3>
      <p>我们非常重视您的个人信息保护。</p>
      <p>1. 我们收集您的微信昵称、头像、取件地址等必要信息用于提供服务。</p>
      <p>2. 我们不会将您的个人信息出售或共享给第三方（法律法规要求除外）。</p>
      <p>3. 您可以随时在"我的"页面退出登录，清除本地数据。</p>
      <p>4. 平台采用加密传输保护您的数据安全。</p>

      <p class="update-time">更新日期：2026年12月</p>
    </div>
  </div>
</template>

<script setup>
</script>

<style scoped>
.back { font-size: 18px; padding: 0 12px; }
.legal-content { padding: 16px; font-size: 13px; line-height: 1.8; color: var(--text); }
.legal-content h3 { font-size: 15px; font-weight: 600; margin: 16px 0 8px; color: var(--primary); }
.legal-content p { margin-bottom: 8px; }
.update-time { color: var(--text-hint); font-size: 11px; margin-top: 20px; text-align: right; }
</style>
