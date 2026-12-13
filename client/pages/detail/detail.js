const { ICONS } = require('../../utils/icons.js');
const api = require('../../utils/api.js');

const STATUS_FLOW = ['pending', 'accepted', 'delivering', 'delivered', 'completed'];
const STATUS_LABELS = {
  pending: '待派单', accepted: '已派单',
  delivering: '运送中', delivered: '已送达',
  completed: '已完成', cancelled: '已取消'
};
const PACKAGE_TYPES = {
  small: { label: '小包裹', desc: '衣服 / 手机壳等小件' },
  mid: { label: '中包裹', desc: '鞋盒 / 书 / 日用品' },
  big: { label: '大包裹', desc: '行李箱 / 大箱' },
  urgent: { label: '急件', desc: '易碎 / 生鲜 / 文件等特殊物品' }
};

function buildStars(score) {
  return [1, 2, 3, 4, 5].map(value => ({ value, active: value <= score }));
}

function runnerChoiceLabel(runner) {
  const rating = runner.rating == null ? '5.0' : Number(runner.rating).toFixed(1);
  return runner.nickname + ' · ' + rating + '分 · ' + (Number(runner.ratingCount) || 0) + '条评价';
}

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const pad = n => (n < 10 ? '0' + n : '' + n);
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  if (sameDay) return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const yesterday = new Date(now.getTime() - 86400000);
  const isYesterday = d.getFullYear() === yesterday.getFullYear() && d.getMonth() === yesterday.getMonth() && d.getDate() === yesterday.getDate();
  if (isYesterday) return '昨天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function formatHMS(ms) {
  if (ms <= 0) return '0分钟';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (h > 0) return h + '小时' + m + '分钟';
  return m + '分钟';
}

Page({
  data: {
    icons: ICONS,
    order: null,
    user: null,
    role: 'user',
    isMyOrder: false,
    showPkgCode: false,
    pkgExpanded: true,
    flowSteps: [],
    timelineLabels: {},
    returnEvents: [],
    waitText: '',
    isCancelled: false,
    canCancel: false,
    canReturn: false,
    canAssign: false,
    canDeliver: false,
    canArrive: false,
    canConfirm: false,
    assigning: false,
    runner: null,
    showEta: false,
    isUrgent: false,
    etaText: '',
    isDelivered: false,
    rating: null,
    canRate: false,
    showRatingSheet: false,
    ratingScore: 0,
    ratingScoreLabel: '请选择评分',
    ratingStars: buildStars(0),
    ratingContent: '',
    ratingSaving: false
  },

  onLoad(opts) {
    this.orderId = opts.id;
  },

  onShow() {
    this.loadOrder();
  },

  async loadOrder() {
    const app = getApp();
    if (!app.requireLogin()) return;
    try {
      const detail = await api.getOrder(this.orderId);
      if (!detail || !detail.order) {
        wx.showToast({ title: '订单不存在', icon: 'none' });
        setTimeout(() => wx.navigateBack(), 1000);
        return;
      }

      const order = detail.order;
      const packages = detail.packages || [];
      const timeline = (detail.timeline || []).map(t => ({
        status: t.status,
        remark: t.remark || '',
        at: new Date(t.createdAt).getTime()
      }));

      order.packages = packages;
      order.timeline = timeline;
      order.runnerName = detail.runnerName || order.runnerName;
      order.runnerPhone = detail.runnerPhone || order.runnerPhone;
      order.publisherName = detail.publisherName || order.publisherName;
      order.publisherPhone = detail.publisherPhone || order.publisherPhone;
      order.paid = order.paid !== false;
      order.refunded = order.refunded || false;

      const user = wx.getStorageSync('userInfo') || {};
      const runner = order.runnerId ? {
        openid: order.runnerId,
        nickname: order.runnerName || '跑腿员',
        phone: order.runnerPhone || '',
        ratingText: detail.runnerRating == null ? '' : '★' + Number(detail.runnerRating).toFixed(1) + ' · ' + (Number(detail.runnerRatingCount) || 0) + '条评价'
      } : null;
      const rating = detail.rating ? {
        ...detail.rating,
        stars: buildStars(detail.rating.score),
        timeLabel: formatTime(new Date(detail.rating.createdAt).getTime())
      } : null;

      const isCancelled = order.status === 'cancelled';
      const curIdx = STATUS_FLOW.indexOf(order.status);
      let flowSteps = STATUS_FLOW.map((s, i) => ({
        status: s,
        label: STATUS_LABELS[s],
        done: isCancelled ? false : curIdx > i,
        active: isCancelled ? false : curIdx === i
      }));

      if (isCancelled) {
        flowSteps = [{
          status: 'cancelled',
          label: order.refunded ? '已取消·已退款' : '订单已取消',
          done: true,
          active: true
        }, ...flowSteps];
      }

      const timelineLabels = {};
      STATUS_FLOW.forEach(s => {
        for (let i = timeline.length - 1; i >= 0; i--) {
          if (timeline[i].status === s && (isCancelled || STATUS_FLOW.indexOf(s) <= curIdx)) {
            timelineLabels[s] = formatTime(timeline[i].at);
            break;
          }
        }
      });
      if (isCancelled) {
        const cancelEvt = [...timeline].reverse().find(t => t.status === 'cancelled');
        if (cancelEvt) timelineLabels.cancelled = formatTime(cancelEvt.at);
      }

      const returnEvents = timeline
        .filter(t => t.status === 'returned')
        .map(t => ({ remark: t.remark || '跑腿员已退单，订单退回待派单池', timeLabel: formatTime(t.at) }));
      const pendingEvents = timeline.filter(t => t.status === 'pending' || t.status === 'returned');
      const pendingEvt = pendingEvents[pendingEvents.length - 1];
      const pendingSince = pendingEvt ? pendingEvt.at : new Date(order.createdAt).getTime();
      const waitText = order.status === 'pending' ? formatHMS(Date.now() - pendingSince) : '';
      if (order.status === 'pending' && pendingEvt) timelineLabels.pending = formatTime(pendingEvt.at);

      const role = user.role;
      const isAdmin = role === 'admin';
      const isRunner = role === 'runner';
      const isPublisher = String(order.userId) === String(user.id);
      const isMyOrder = String(order.runnerId) === String(user.id);
      const canCancel = (order.status === 'pending' || order.status === 'accepted') && (isPublisher || isAdmin);
      const canAssign = order.status === 'pending' && isAdmin;
      const canReturn = order.status === 'accepted' && isRunner && isMyOrder;
      const canDeliver = canReturn;
      const canArrive = order.status === 'delivering' && isRunner && isMyOrder;
      const canConfirm = order.status === 'delivered' && isPublisher;
      const canRate = order.status === 'completed' && isPublisher && !!order.runnerId && !rating;
      const showPkgCode = isAdmin || (isRunner && isMyOrder);

      let showEta = false;
      let isUrgent = false;
      let etaText = '';
      let isDelivered = false;
      if (order.status !== 'cancelled') {
        if (order.deliveredAt) {
          isDelivered = true;
          etaText = formatTime(new Date(order.deliveredAt).getTime());
          showEta = true;
        } else if (order.estimatedTime) {
          etaText = formatTime(new Date(order.estimatedTime).getTime());
          showEta = true;
        }
        isUrgent = (order.packages || []).some(p => p.ptype === 'urgent');
      }

      this.setData({
        order: this.enrichOrder(order),
        user, role, runner, isMyOrder, showPkgCode,
        flowSteps, timelineLabels, returnEvents, waitText,
        isCancelled,
        canCancel, canReturn, canAssign, canDeliver, canArrive, canConfirm, canRate,
        rating,
        showEta, isUrgent, etaText, isDelivered
      });
    } catch (e) {
      console.error(e);
      wx.showToast({ title: (e && e.msg) || '加载失败', icon: 'none' });
    }
  },

  enrichOrder(o) {
    const packages = (o.packages || []).map(pkg => ({
      ...pkg,
      typeLabel: (PACKAGE_TYPES[pkg.ptype] || {}).label || '包裹',
      typeDesc: (PACKAGE_TYPES[pkg.ptype] || {}).desc || '普通快递'
    }));
    return {
      ...o,
      packages,
      pkgCount: packages.length,
      statusLabel: STATUS_LABELS[o.status] || o.status
    };
  },

  async openAssign() {
    if (this.data.assigning) return;
    try {
      const runners = await api.getRunners();
      if (!runners.length) {
        wx.showToast({ title: '暂无可用跑腿员', icon: 'none' });
        return;
      }
      wx.showActionSheet({
        itemList: runners.map(runnerChoiceLabel),
        success: res => this.confirmAssign(runners[res.tapIndex])
      });
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '跑腿员列表加载失败', icon: 'none' });
    }
  },

  confirmAssign(runner) {
    wx.showModal({
      title: '确认派单给 ' + runner.nickname + '？',
      content: '派单后直接生效，无需跑腿员确认；对方取件前可退单。',
      confirmText: '确认派单',
      confirmColor: '#4f46e5',
      success: async res => {
        if (!res.confirm || this.data.assigning) return;
        this.setData({ assigning: true });
        try {
          await api.assignOrder(this.orderId, runner.id);
          wx.showToast({ title: '派单成功', icon: 'success' });
          this.loadOrder();
        } catch (e) {
          wx.showToast({ title: (e && e.msg) || '派单失败', icon: 'none' });
        } finally {
          this.setData({ assigning: false });
        }
      }
    });
  },

  returnOrder() {
    wx.showModal({
      title: '确认退回这个任务？',
      content: '退单后订单将退回管理员重新分配；仅未取件时可退单，不会取消订单或触发退款。',
      confirmText: '确认退单',
      confirmColor: '#ef4444',
      success: async res => {
        if (!res.confirm) return;
        try {
          await api.returnOrder(this.orderId);
          wx.showToast({ title: '已退回待派单', icon: 'success' });
          setTimeout(() => wx.switchTab({ url: '/pages/pending/pending' }), 700);
        } catch (e) {
          wx.showToast({ title: (e && e.msg) || '退单失败', icon: 'none' });
        }
      }
    });
  },

  async cancel() {
    const order = this.data.order;
    const doCancel = async () => {
      try {
        await api.cancelOrder(this.orderId);
        wx.showToast({ title: '已取消', icon: 'success' });
        this.loadOrder();
      } catch (e) {
        wx.showToast({ title: (e && e.msg) || '取消失败', icon: 'none' });
      }
    };

    if (order.paid && !order.refunded) {
      wx.showModal({
        title: '确认取消并退款 ¥' + order.total,
        content: order.status === 'accepted' ? '订单已派单，取消后将通知跑腿员；已付款金额将自动全额退款。' : '已付款的订单取消后将自动全额退款。',
        confirmText: '确认取消',
        success: r => { if (r.confirm) doCancel(); }
      });
    } else {
      wx.showModal({
        title: '确定取消这个订单吗？',
        content: '取消后无法恢复',
        success: r => { if (r.confirm) doCancel(); }
      });
    }
  },

  async deliver() {
    try {
      await api.pickupOrder(this.orderId);
      wx.showToast({ title: '开始运送', icon: 'success' });
      this.loadOrder();
    } catch (e) {
      console.error(e);
      wx.showToast({ title: (e && e.msg) || '操作失败', icon: 'none' });
    }
  },

  arrive() {
    wx.showModal({
      title: '确认已送达',
      content: '建议拍一张送达凭证（快递放门口/签收照片）',
      confirmText: '拍照凭证',
      cancelText: '直接送达',
      success: r => {
        if (r.confirm) this.takeProof();
        else this.doArrive();
      }
    });
  },

  takeProof() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['camera', 'album'],
      success: res => this.doArrive(res.tempFiles[0].tempFilePath),
      fail: () => wx.showToast({ title: '拍照取消', icon: 'none' })
    });
  },

  async doArrive(proofImg) {
    try {
      await api.deliverOrder(this.orderId, proofImg);
      wx.showToast({ title: '已送达', icon: 'success' });
      this.loadOrder();
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '操作失败', icon: 'none' });
    }
  },

  previewProof(e) {
    wx.previewImage({ urls: [e.currentTarget.dataset.src] });
  },

  togglePkg() {
    this.setData({ pkgExpanded: !this.data.pkgExpanded });
  },

  async confirm() {
    wx.showModal({
      title: '确认签收？',
      content: '签收后订单完成并结算给跑腿员',
      success: async r => {
        if (!r.confirm) return;
        try {
          await api.confirmOrder(this.orderId);
          wx.showToast({ title: '已签收', icon: 'success' });
          this.loadOrder();
        } catch (e) {
          wx.showToast({ title: (e && e.msg) || '签收失败', icon: 'none' });
        }
      }
    });
  },

  openRating() {
    this.setData({
      showRatingSheet: true,
      ratingScore: 0,
      ratingScoreLabel: '请选择评分',
      ratingStars: buildStars(0),
      ratingContent: ''
    });
  },

  closeRating() {
    this.setData({ showRatingSheet: false });
  },

  setRatingScore(e) {
    const ratingScore = Number(e.currentTarget.dataset.score);
    const labels = ['请选择评分', '非常差', '不太满意', '一般', '满意', '非常满意'];
    this.setData({
      ratingScore,
      ratingScoreLabel: labels[ratingScore],
      ratingStars: buildStars(ratingScore)
    });
  },

  onRatingInput(e) {
    this.setData({ ratingContent: e.detail.value });
  },

  async submitRating() {
    const { ratingScore, ratingContent, ratingSaving } = this.data;
    if (ratingSaving) return;
    if (!ratingScore) {
      wx.showToast({ title: '请先选择星级', icon: 'none' });
      return;
    }
    this.setData({ ratingSaving: true });
    try {
      await api.rateOrder(this.orderId, ratingScore, ratingContent.trim());
      this.setData({ showRatingSheet: false });
      wx.showToast({ title: '评价成功', icon: 'success' });
      await this.loadOrder();
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '评价失败', icon: 'none' });
    } finally {
      this.setData({ ratingSaving: false });
    }
  },

  goHelp() {
    wx.navigateTo({ url: '/pages/feedback/feedback?type=help&orderId=' + this.orderId });
  },

  callRunner() {
    const isRunner = this.data.role === 'runner' && this.data.isMyOrder;
    const targetName = isRunner ? (this.data.order.publisherName || '发件人') : (this.data.runner && this.data.runner.nickname || '对方');
    const targetPhone = isRunner ? (this.data.order.publisherPhone || '') : (this.data.runner && this.data.runner.phone || '');
    if (!targetPhone) {
      wx.showToast({ title: '对方信息不存在', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '拨打 ' + targetName,
      content: '手机：' + targetPhone,
      showCancel: false
    });
  }
});
