const { ICONS } = require("../../utils/icons.js");
const api = require('../../utils/api.js');

const STATUS_MAP = {
  pending: { label: '待派单', tagType: 'primary', tagPlain: false },
  accepted: { label: '已派单', tagType: 'primary', tagPlain: true },
  delivering: { label: '运送中', tagType: 'primary', tagPlain: true },
  delivered: { label: '已送达', tagType: 'success', tagPlain: false },
  completed: { label: '已完成', tagType: 'success', tagPlain: false },
  cancelled: { label: '已取消', tagType: 'default', tagPlain: true }
};

Page({
  data: {
    icons: ICONS,
    role: 'user',
    roleLabel: '我发的',
    orderList: [],
    filteredList: [],
    processingCount: 0,
    filterTabs: [
      { key: 'all', label: '全部' },
      { key: 'processing', label: '进行中' },
      { key: 'delivered', label: '待签收' },
      { key: 'completed', label: '已完成' }
    ],
    filterStatus: 'all',
    filterActive: 0,
    loggedIn: false
  },
  onLoad(options) {
    const status = options.status || 'all';
    this._statusFromOptions = !!options.status;
    const idx = this.data.filterTabs.findIndex(t => t.key === status);
    if (idx >= 0) {
      this.setData({ filterStatus: status, filterActive: idx });
    }
  },
  onShow() {
    const app = getApp();
    const loggedIn = app.isLoggedIn();
    this.setData({ loggedIn });
    if (!loggedIn) {
      if (typeof this.getTabBar === 'function' && this.getTabBar()) {
        this.getTabBar().refresh();
      }
      return;
    }
    const user = wx.getStorageSync('userInfo');
    const roleLabel = user.role === 'runner' ? '任务记录' : user.role === 'admin' ? '订单管理' : '我发的';
    this.setData({ role: user.role, roleLabel });
    const requestedFilter = wx.getStorageSync('myOrdersFilter');
    if (requestedFilter) {
      wx.removeStorageSync('myOrdersFilter');
      const idx = this.data.filterTabs.findIndex(t => t.key === requestedFilter);
      if (idx >= 0) this.setData({ filterStatus: requestedFilter, filterActive: idx });
    } else if (user.role === 'runner' && !this._statusFromOptions && !this._runnerFilterInit) {
      this._runnerFilterInit = true;
      const idx = this.data.filterTabs.findIndex(t => t.key === 'completed');
      this.setData({ filterStatus: 'completed', filterActive: idx });
    }
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().refresh();
    }
    this.loadList();
  },
  async loadList() {
    try {
      const user = wx.getStorageSync('userInfo');
      const list = await api.getMine(user.role);
      const now = Date.now();
      const processingCount = list.filter(o => o.status !== 'completed' && o.status !== 'cancelled').length;
      this.setData({
        processingCount,
        orderList: list.map(o => {
          const st = STATUS_MAP[o.status] || { label: o.status, tagType: 'default', tagPlain: true };
          const d = new Date(o.createdAt);
          const pad = n => n < 10 ? '0' + n : n;
          const timeLabel = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
          const packages = o.packages || [];
          return {
            ...o,
            pkgCount: packages.length,
            pkgTags: packages.map(p => ({
              text: p.ptype === 'small' ? '小' : p.ptype === 'mid' ? '中' : p.ptype === 'big' ? '大' : '急',
              cls: 'ptype-' + p.ptype
            })),
            statusLabel: st.label,
            statusTagType: st.tagType,
            statusTagPlain: st.tagPlain,
            timeLabel
          };
        })
        });
        if (user.role === 'runner') {
          getApp().globalData.runnerHasNewTasks = list.some(o => o.status === 'accepted');
          if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().refresh();
        }
        this.applyFilter();
      } catch (e) {
      console.error(e);
    }
  },
  applyFilter() {
    const { orderList, filterStatus } = this.data;
    let filtered = orderList;
    if (filterStatus === 'processing') {
      filtered = orderList.filter(o => ['pending', 'accepted', 'delivering'].includes(o.status));
    } else if (filterStatus !== 'all') {
      filtered = orderList.filter(o => o.status === filterStatus);
    }
    this.setData({ filteredList: filtered });
  },
  onTabChange(e) {
    const key = e.detail.name !== undefined ? e.detail.name : e.detail;
    const idx = this.data.filterTabs.findIndex(t => t.key === key);
    this.setData({ filterStatus: key, filterActive: idx >= 0 ? idx : 0 });
    this.applyFilter();
  },
  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id });
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' });
  }
});
