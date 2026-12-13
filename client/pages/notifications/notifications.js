const api = require('../../utils/api.js');

Page({
  data: {
    notifications: [],
    unreadCount: 0,
    subscribeTemplateId: ''
  },

  onShow() {
    this.load();
  },

  async load() {
    try {
      const [list, config] = await Promise.all([api.getNotifications(), api.getUserSubscribeConfig()]);
      const notifications = (list || []).map(item => ({
        ...item,
        timeLabel: (item.createdAt || '').replace('T', ' ').slice(0, 16)
      }));
      const unreadCount = notifications.filter(item => !item.isRead).length;
      getApp().globalData.userUnreadCount = unreadCount;
      this.setData({ notifications, unreadCount, subscribeTemplateId: config.templateId || '' });
    } catch (e) {
      console.error(e);
    }
  },

  async openNotification(e) {
    const id = String(e.currentTarget.dataset.id);
    const item = this.data.notifications.find(n => String(n.id) === id);
    if (!item) return;
    if (!item.isRead) {
      try {
        await api.markNotificationRead(item.id);
      } catch (err) {
        wx.showToast({ title: (err && err.msg) || '操作失败', icon: 'none' });
        return;
      }
    }
    if (item.orderId) wx.navigateTo({ url: '/pages/detail/detail?id=' + item.orderId });
    else this.load();
  },

  async readAll() {
    if (!this.data.unreadCount) return;
    try {
      await api.markAllNotificationsRead();
      await this.load();
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '操作失败', icon: 'none' });
    }
  },

  enableSubscribe() {
    const templateId = this.data.subscribeTemplateId;
    if (!templateId || !wx.requestSubscribeMessage) return;
    wx.requestSubscribeMessage({
      tmplIds: [templateId],
      success: res => {
        const accepted = res[templateId] === 'accept';
        wx.showToast({
          title: accepted ? '已订阅 1 次订单状态通知' : '未订阅，将保留站内提醒',
          icon: 'none',
          duration: 2500
        });
      },
      fail: () => wx.showToast({ title: '订阅未完成，可稍后重试', icon: 'none' })
    });
  }
});
