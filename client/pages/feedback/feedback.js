const api = require('../../utils/api.js');

Page({
  data: {
    type: 'feedback',
    orderId: '',
    content: '',
    contact: '',
    submitting: false,
    history: []
  },

  onLoad(options) {
    const type = options.type === 'help' ? 'help' : 'feedback';
    const user = wx.getStorageSync('userInfo') || {};
    this.setData({ type, orderId: options.orderId || '', contact: user.phone || '' });
    this.updateTitle();
    this.loadHistory();
  },

  updateTitle() {
    wx.setNavigationBarTitle({ title: this.data.type === 'help' ? '异常求助' : '意见反馈' });
  },

  switchType(e) {
    this.setData({ type: e.currentTarget.dataset.type, orderId: '' });
    this.updateTitle();
  },

  onContentInput(e) {
    this.setData({ content: e.detail.value });
  },

  onContactInput(e) {
    this.setData({ contact: e.detail.value });
  },

  async submit() {
    if (this.data.submitting) return;
    const content = this.data.content.trim();
    if (!content) return wx.showToast({ title: '请填写问题或建议内容', icon: 'none' });
    this.setData({ submitting: true });
    try {
      await api.createFeedback({
        type: this.data.type,
        orderId: this.data.orderId || null,
        content,
        contact: this.data.contact.trim()
      });
      this.setData({ content: '' });
      await this.loadHistory();
      wx.showToast({ title: '已提交，请留意回复', icon: 'success' });
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '提交失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  async loadHistory() {
    try {
      const list = await api.getMyFeedback();
      this.setData({
        history: (list || []).map(item => ({
          ...item,
          typeLabel: item.type === 'help' ? '异常求助' : '意见反馈',
          statusLabel: item.status === 'resolved' ? '已回复' : '待处理',
          timeLabel: (item.createdAt || '').replace('T', ' ').slice(0, 16)
        }))
      });
    } catch (e) {
      console.error(e);
    }
  }
});
