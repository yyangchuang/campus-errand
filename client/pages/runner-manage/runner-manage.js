const api = require('../../utils/api.js');

Page({
  data: {
    keyword: '',
    results: [],
    runners: [],
    searched: false,
    loading: false
  },

  onShow() {
    this.loadRunners();
  },

  onKeywordInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  async onSearch() {
    const keyword = this.data.keyword.trim();
    if (keyword.length < 2) {
      wx.showToast({ title: '请输入手机号或昵称', icon: 'none' });
      return;
    }
    this.setData({ loading: true });
    try {
      const results = await api.searchUsers(keyword);
      this.setData({ results: results || [], searched: true });
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '搜索失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  async loadRunners() {
    try {
      const runners = await api.getRunners();
      this.setData({ runners: runners || [] });
    } catch (e) {
      this.setData({ runners: [] });
    }
  },

  async changeRole(e) {
    const { id, role } = e.currentTarget.dataset;
    if (!id || this.data.loading) return;
    const target = role === 'runner' ? 'user' : 'runner';
    this.setData({ loading: true });
    try {
      await api.updateUserRole(id, target);
      wx.showToast({ title: target === 'runner' ? '已设为跑腿员' : '已取消跑腿员', icon: 'success' });
      await this.loadRunners();
      if (this.data.searched) {
        const results = this.data.results.map(item =>
          String(item.id) === String(id) ? { ...item, role: target } : item
        );
        this.setData({ results });
      }
    } catch (err) {
      wx.showToast({ title: (err && err.msg) || '操作失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  }
});
