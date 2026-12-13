const api = require('../../utils/api.js');

const TASK_STATUS = {
  accepted: '待取件',
  delivering: '运送中',
  delivered: '待签收'
};

function runnerChoiceLabel(runner) {
  const rating = runner.rating == null ? '5.0' : Number(runner.rating).toFixed(1);
  return runner.nickname + ' · ' + rating + '分 · ' + (Number(runner.ratingCount) || 0) + '条评价';
}

Page({
  data: {
    loggedIn: false,
    role: 'user',
    assignList: [],
    newTaskList: [],
    activeTaskList: [],
    runners: [],
    feedbackList: [],
    pendingFeedbackCount: 0,
    showFeedbackReply: false,
    currentFeedback: null,
    feedbackReply: '',
    feedbackSaving: false,
    subscribeTemplateId: '',
    loading: false,
    assigning: false
  },

  onShow() {
    const app = getApp();
    const loggedIn = app.isLoggedIn();
    const user = wx.getStorageSync('userInfo') || {};
    const role = user.role || 'user';
    this.setData({ loggedIn, role });
    wx.setNavigationBarTitle({ title: role === 'admin' ? '派单工作台' : '我的任务' });
    this.refreshTabBar();
    if (!loggedIn || (role !== 'admin' && role !== 'runner')) return;
    this.loadList();
    if (role === 'runner') this.loadSubscribeConfig();
  },

  async loadList() {
    if (this.data.loading) return;
    this.setData({ loading: true });
    try {
      if (this.data.role === 'admin') {
        const [list, runners, feedback] = await Promise.all([api.getPending(), api.getRunners(), api.getAdminFeedback()]);
        const feedbackList = (feedback || []).map(item => ({
          ...item,
          typeLabel: item.type === 'help' ? '异常求助' : '意见反馈',
          statusLabel: item.status === 'resolved' ? '已回复' : '待处理',
          timeLabel: (item.createdAt || '').replace('T', ' ').slice(0, 16)
        }));
        this.setData({
          assignList: list.map(o => this.enrichOrder(o)),
          runners,
          feedbackList,
          pendingFeedbackCount: feedbackList.filter(item => item.status === 'pending').length
        });
      } else {
        const list = await api.getMine('runner');
        const newTaskList = list.filter(o => o.status === 'accepted').map(o => this.enrichOrder(o));
        const activeTaskList = list
          .filter(o => o.status === 'delivering' || o.status === 'delivered')
          .map(o => this.enrichOrder(o));
        getApp().globalData.runnerHasNewTasks = newTaskList.length > 0;
        this.setData({ newTaskList, activeTaskList });
        this.refreshTabBar();
      }
    } catch (e) {
      console.error(e);
      if (e && e.code !== 401) wx.showToast({ title: e.msg || '加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  async loadSubscribeConfig() {
    try {
      const config = await api.getSubscribeConfig();
      this.setData({ subscribeTemplateId: config.templateId || '' });
    } catch (e) {
      console.error(e);
    }
  },

  enrichOrder(o) {
    const activityAt = o.status === 'pending' ? (o.updatedAt || o.createdAt) : o.createdAt;
    const activityTime = new Date(activityAt).getTime();
    const diff = Math.max(0, Date.now() - activityTime);
    const minutes = Math.floor(diff / 60000);
    let timeLabel = '刚刚';
    if (minutes >= 60) timeLabel = Math.floor(minutes / 60) + '小时前';
    else if (minutes >= 1) timeLabel = minutes + '分钟前';
    return { ...o, timeLabel, statusLabel: TASK_STATUS[o.status] || '待派单' };
  },

  openRunnerPicker(e) {
    const orderId = e.currentTarget.dataset.id;
    const runners = this.data.runners;
    if (!runners.length) {
      wx.showToast({ title: '暂无可用跑腿员', icon: 'none' });
      return;
    }
    wx.showActionSheet({
      itemList: runners.map(runnerChoiceLabel),
      success: res => this.confirmAssign(orderId, runners[res.tapIndex])
    });
  },

  confirmAssign(orderId, runner) {
    if (this.data.assigning) return;
    wx.showModal({
      title: '确认派单给 ' + runner.nickname + '？',
      content: '派单后直接生效，无需跑腿员确认；对方取件前可退单。',
      confirmText: '确认派单',
      confirmColor: '#4f46e5',
      success: async res => {
        if (!res.confirm) return;
        this.setData({ assigning: true });
        try {
          await api.assignOrder(orderId, runner.id);
          wx.showToast({ title: '派单成功', icon: 'success' });
          this.loadList();
        } catch (err) {
          if (err && err.code !== 401) wx.showToast({ title: err.msg || '派单失败', icon: 'none' });
        } finally {
          this.setData({ assigning: false });
        }
      }
    });
  },

  openFeedbackReply(e) {
    const id = String(e.currentTarget.dataset.id);
    const currentFeedback = this.data.feedbackList.find(item => String(item.id) === id);
    if (!currentFeedback) return;
    this.setData({ showFeedbackReply: true, currentFeedback, feedbackReply: '' });
  },

  closeFeedbackReply() {
    this.setData({ showFeedbackReply: false });
  },

  onFeedbackReplyInput(e) {
    this.setData({ feedbackReply: e.detail.value });
  },

  async submitFeedbackReply() {
    const { currentFeedback, feedbackReply, feedbackSaving } = this.data;
    if (!currentFeedback || feedbackSaving) return;
    if (!feedbackReply.trim()) return wx.showToast({ title: '请填写处理回复', icon: 'none' });
    this.setData({ feedbackSaving: true });
    try {
      await api.replyFeedback(currentFeedback.id, feedbackReply.trim());
      this.setData({ showFeedbackReply: false });
      wx.showToast({ title: '已回复用户', icon: 'success' });
      await this.loadList();
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '回复失败', icon: 'none' });
    } finally {
      this.setData({ feedbackSaving: false });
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
          title: accepted ? '已订阅 1 次派单通知' : '未订阅，将保留站内提醒',
          icon: 'none',
          duration: 2500
        });
      },
      fail: () => wx.showToast({ title: '订阅未完成，可稍后重试', icon: 'none' })
    });
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/detail/detail?id=' + e.currentTarget.dataset.id });
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' });
  },

  refreshTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().refresh();
  }
});
