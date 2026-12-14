const { ICONS } = require("../../utils/icons.js");
const api = require('../../utils/api.js');

Page({
  data: {
    icons: ICONS,
    user: null,
    pricing: {},
    stats: {
      publishCount: 0,
      processingCount: 0,
      deliveredCount: 0,
      completeCount: 0
    },
    showPricing: false,
    unreadCount: 0,
    incomePeriod: 'week',
    incomeAmount: 0,
    incomeCount: 0,
    incomeWeek: null,
    incomeMonth: null,
    incomeTotal: null,
    loggedIn: false,
    isDev: false
  },

  onShow() {
    const app = getApp();
    const loggedIn = app.isLoggedIn();
    let isDev = false;
    try {
      isDev = wx.getAccountInfoSync().miniProgram.envVersion !== 'release';
    } catch (e) {
      isDev = false;
    }
    this.setData({ loggedIn, isDev });
    if (!loggedIn) {
      if (typeof this.getTabBar === 'function' && this.getTabBar()) {
        this.getTabBar().refresh();
      }
      return;
    }
    const raw = wx.getStorageSync('userInfo') || {};
    const rawStats = raw.stats || {};
    const stats = {
      publishCount: rawStats.publishCount || 0,
      processingCount: rawStats.processingCount || 0,
      deliveredCount: rawStats.deliveredCount || 0,
      completeCount: rawStats.completeCount || 0
    };
    const user = {
      ...raw,
      nickname: raw.nickname || '微信用户',
      avatar: '',
      phone: raw.phone || '未绑定手机',
      school: raw.school || '未设置学校'
    };

    this.setData({
      user,
      pricing: app.globalData.pricing || {},
      stats
    });

    this.loadOrderStats();
    this.loadUnreadCount();

    if (user.role === 'runner') {
      this.loadIncome();
    }

    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().refresh();
    }
  },

  async loadUnreadCount() {
    try {
      const result = await api.getUnreadNotificationCount();
      const unreadCount = result.count || 0;
      getApp().globalData.userUnreadCount = unreadCount;
      this.setData({ unreadCount });
      if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().refresh();
    } catch (e) {
      console.error(e);
    }
  },

  goNotifications() {
    wx.navigateTo({ url: '/pages/notifications/notifications' });
  },

  async loadOrderStats() {
    try {
      const list = await api.getMine(this.data.user.role);
      this.setData({
        stats: {
          publishCount: list.length,
          processingCount: list.filter(o => ['pending', 'accepted', 'delivering'].includes(o.status)).length,
          deliveredCount: list.filter(o => o.status === 'delivered').length,
          completeCount: list.filter(o => o.status === 'completed').length
        }
      });
    } catch (e) {
      console.error(e);
    }
  },

  goOrders(e) {
    const status = e.currentTarget.dataset.status || 'all';
    wx.setStorageSync('myOrdersFilter', status);
    wx.switchTab({ url: '/pages/my-orders/my-orders' });
  },

  goAddresses() {
    wx.navigateTo({ url: '/pages/addresses/addresses' });
  },

  goFeedback(e) {
    const type = e.currentTarget.dataset.type || 'feedback';
    wx.navigateTo({ url: '/pages/feedback/feedback?type=' + type });
  },

  togglePricing() {
    this.setData({ showPricing: !this.data.showPricing });
  },

  async loadIncome() {
    try {
      const week = await api.getIncome('week');
      const month = await api.getIncome('month');
      const total = await api.getIncome('total');
      this.setData({
        incomeWeek: week,
        incomeMonth: month,
        incomeTotal: total
      });
      this.switchPeriod('week');
    } catch (e) {
      console.error(e);
    }
  },

  changePeriod(e) {
    const period = e.currentTarget.dataset.period;
    this.switchPeriod(period);
  },

  switchPeriod(p) {
    const map = { week: this.data.incomeWeek, month: this.data.incomeMonth, total: this.data.incomeTotal };
    const data = map[p] || { amount: 0, count: 0 };
    this.setData({
      incomePeriod: p,
      incomeAmount: data.amount || 0,
      incomeCount: data.count || 0
    });
  },

  switchRole(e) {
    const role = e.currentTarget.dataset.role;
    const app = getApp();
    const openid = role === 'runner' ? 'runner_001' : role === 'admin' ? 'admin_001' : 'user_001';
    app.switchRole(openid);
    wx.showToast({ title: role === 'runner' ? '已切换为跑腿员' : '已切换为发单用户', icon: 'none' });
    wx.switchTab({ url: role === 'runner' ? '/pages/pending/pending' : '/pages/publish/publish' });
  },

  logout() {
    wx.showModal({
      title: '确定退出登录吗？',
      success: (r) => {
        if (r.confirm) {
          getApp().logout();
          if (typeof this.getTabBar === 'function' && this.getTabBar()) {
            this.getTabBar().refresh();
          }
          this.setData({ loggedIn: false });
          wx.showToast({ title: '已退出', icon: 'none' });
        }
      }
    });
  },

  editProfile() {
    wx.showToast({ title: '编辑资料开发中', icon: 'none' });
  },

  goRunnerManage() {
    wx.navigateTo({ url: '/pages/runner-manage/runner-manage' });
  },

  goLegal(e) {
    const type = e.currentTarget.dataset.type || 'agreement';
    wx.navigateTo({ url: '/pages/legal/legal?type=' + type });
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' });
  }
});
