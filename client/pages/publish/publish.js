const store = require('../../utils/store.js');
const api = require('../../utils/api.js');
const { ICONS } = require('../../utils/icons.js');

function maskPhone(phone) {
  const value = String(phone || '');
  if (/^1\d{10}$/.test(value)) return value.slice(0, 3) + '****' + value.slice(7);
  return value;
}

Page({
  data: {
    icons: ICONS,
    stations: [
      { id: 'S001', name: '顺丰驿站', addr: '1号宿舍楼北' },
      { id: 'S002', name: '京东自提柜', addr: '2号宿舍楼南' },
      { id: 'S003', name: '菜鸟驿站', addr: '食堂旁边' }
    ],
    expressList: [],
    pricing: {},
    ptypeOptions: [
      { key: 'small', label: '小包裹', desc: '衣服/手机壳', iconKey: 'package_gray' },
      { key: 'mid', label: '中包裹', desc: '鞋盒/书/日用品', iconKey: 'package_orange' },
      { key: 'big', label: '大包裹', desc: '行李箱/大箱', iconKey: 'package_red' },
      { key: 'urgent', label: '急件/特殊', desc: '易碎/生鲜/文件', iconKey: 'flame_orange' }
    ],
    stationIdx: 0,
    selectedAddressId: null,
    contactName: '',
    contactPhone: '',
    addressLabel: '宿舍',
    maskedPhone: '',
    showAddressSheet: false,
    addressBook: [],
    addrFormVisible: false,
    addrEditingId: null,
    addrSaving: false,
    addrLabels: ['宿舍', '教学楼', '图书馆', '其他'],
    addrForm: { contactName: '', phone: '', label: '宿舍', address: '', isDefault: false },
    address: '',
    note: '',
    packages: [],
    showSheet: false,
    sheetStep: 1,
    tempExpressIdx: 0,
    tempCode: '',
    tempTail: '',
    tempPtype: 'small',
    tempName: '',
    totalPrice: 0,
    pkgCount: 0,
    defaultTail: '',
    etaDate: '',
    etaTime: '',
    etaDateMin: '',
    etaPreview: '',
    etaDisplay: '',
    showEtaSheet: false,
    etaQuick: null,
    etaGroups: [],
    etaChosenVal: '',
    bannerDismissed: false,

    // 驿站选择弹层
    showStationSheet: false,
    stationLoading: false,
    stationKeyword: '',
    stationList: [],      // 当前显示（过滤后）
    stationAll: []        // 全量原始数据
  },

  onLoad() {
    const app = getApp();
    const currentUser = app.globalData.currentUser || {};
    const phone = currentUser.phone || '';
    const tail = phone ? phone.replace(/.*(\d{4})$/, '$1') : '';
    const lastAddr = store.get('lastAddress', '');

    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

    const makeSlot = (hour, minute, offsetDays) => {
      const start = new Date(now.getTime() + offsetDays * 86400000);
      start.setHours(hour, minute, 0, 0);
      if (start.getTime() <= now.getTime() + 30 * 60000) return null;

      const end = new Date(start.getTime() + 120 * 60000);
      const dateStr = start.getFullYear() + '-' + pad(start.getMonth() + 1) + '-' + pad(start.getDate());
      const startStr = pad(hour) + ':' + pad(minute);
      const endStr = pad(end.getHours()) + ':' + pad(end.getMinutes());

      let dateLabel;
      const m = start.getMonth() + 1;
      const d = start.getDate();
      if (offsetDays === 0) dateLabel = '今天 · ' + m + '月' + d + '日';
      else if (offsetDays === 1) dateLabel = '明天 · ' + m + '月' + d + '日';
      else dateLabel = weekday[start.getDay()] + ' · ' + m + '月' + d + '日';

      return {
        dateLabel,
        timeLabel: startStr + ' - ' + endStr,
        value: dateStr + 'T' + startStr,
        dateStr,
        timeStr: startStr
      };
    };

    const slots = [];
    const hourRanges = [10, 22];
    for (let day = 0; day < 3; day++) {
      for (let h = hourRanges[0]; h < hourRanges[1]; h += 2) {
        const s = makeSlot(h, 0, day);
        if (s) slots.push(s);
      }
    }

    const etaDateMin = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());

    const groups = [];
    let currentGroup = null;
    slots.forEach(s => {
      if (!currentGroup || currentGroup.label !== s.dateLabel) {
        currentGroup = { label: s.dateLabel, slots: [] };
        groups.push(currentGroup);
      }
      currentGroup.slots.push(s);
    });

    const quickDate = new Date(now.getTime() + 60 * 60000);
    const quickMd = (quickDate.getMonth() + 1) + '月' + quickDate.getDate() + '日';
    const quickSub = '最快 ' + quickMd + ' ' + pad(quickDate.getHours()) + ':' + pad(quickDate.getMinutes()) + ' 左右送达';
    const quickDisplay = quickMd + ' ' + pad(quickDate.getHours()) + ':' + pad(quickDate.getMinutes()) + ' 左右';

    const quick = {
      label: '立即送达',
      sub: quickSub,
      value: quickDate.getFullYear() + '-' + pad(quickDate.getMonth() + 1) + '-' + pad(quickDate.getDate()) + 'T' + pad(quickDate.getHours()) + ':' + pad(quickDate.getMinutes()),
      etaDate: quickDate.getFullYear() + '-' + pad(quickDate.getMonth() + 1) + '-' + pad(quickDate.getDate()),
      etaTime: pad(quickDate.getHours()) + ':' + pad(quickDate.getMinutes()),
      display: quickDisplay,
      isQuick: true
    };

    let defaultDate = quick.etaDate;
    let defaultTime = quick.etaTime;
    let defaultDisplay = quick.display;
    let defaultValue = quick.value;

    this.setData({
      expressList: app.globalData.expressList,
      pricing: app.globalData.pricing,
      defaultTail: tail,
      contactName: currentUser.nickname || '',
      contactPhone: phone,
      address: lastAddr,
      etaDate: defaultDate,
      etaTime: defaultTime,
      etaDateMin,
      etaDisplay: defaultDisplay,
      etaQuick: quick,
      etaGroups: groups,
      etaChosenVal: defaultValue
    });

    api.getStations().then(stations => {
      const list = (stations || []).map((s, i) => ({
        ...s,
        _idx: i
      }));
      this.setData({
        stationAll: list,
        stationList: list
      });
    }).catch(e => {
      console.error('get stations failed', e);
      const fallback = [
        { id: 'S001', name: '顺丰驿站', addr: '1号宿舍楼北', _idx: 0 },
        { id: 'S002', name: '京东自提柜', addr: '2号宿舍楼南', _idx: 1 },
        { id: 'S003', name: '菜鸟驿站', addr: '食堂旁边', _idx: 2 }
      ];
      this.setData({
        stationAll: fallback,
        stationList: fallback
      });
    });
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().refresh();
    }
    const selected = wx.getStorageSync('publishSelectedAddress');
    if (selected && !selected.manual) {
      wx.removeStorageSync('publishSelectedAddress');
      this.applyAddress(selected);
    } else if (!this.data.selectedAddressId && getApp().isLoggedIn()) {
      this.loadDefaultAddress();
    }
  },

  async loadDefaultAddress() {
    try {
      const addresses = await api.getAddresses();
      if (!addresses || !addresses.length) {
        if (!this.data.selectedAddressId) {
          store.remove('lastAddress');
          this.setData({ address: '', maskedPhone: '' });
        }
        return;
      }
      if (this.data.selectedAddressId) return;
      const address = addresses.find(item => item.isDefault) || addresses[0];
      this.applyAddress(address);
    } catch (e) {
      console.error(e);
    }
  },

  applyAddress(address) {
    this.setData({
      selectedAddressId: address.id,
      contactName: address.contactName,
      contactPhone: address.phone,
      maskedPhone: maskPhone(address.phone),
      addressLabel: address.label || '其他',
      address: address.address
    });
  },

  async loadAddressBook() {
    try {
      const addresses = await api.getAddresses();
      const addressBook = (addresses || []).map(item => ({
        ...item,
        maskedPhone: maskPhone(item.phone)
      }));
      this.setData({ addressBook });
      return addressBook;
    } catch (e) {
      console.error(e);
      return [];
    }
  },

  openAddressSheet() {
    if (!getApp().requireLogin()) return;
    this.setData({ showAddressSheet: true, addressBook: [], addrFormVisible: false, addrEditingId: null });
    this.loadAddressBook();
  },

  openAddrForm() {
    this.setData({
      addrFormVisible: true,
      addrEditingId: null,
      addrForm: {
        contactName: '',
        phone: this.data.contactPhone || '',
        label: '宿舍',
        address: '',
        isDefault: this.data.addressBook.length === 0
      }
    });
  },

  editAddrForm(e) {
    const id = String(e.currentTarget.dataset.id);
    const addr = this.data.addressBook.find(item => String(item.id) === id);
    if (!addr) return;
    this.setData({
      addrFormVisible: true,
      addrEditingId: addr.id,
      addrForm: {
        contactName: addr.contactName || '',
        phone: addr.phone || '',
        label: addr.label || '其他',
        address: addr.address || '',
        isDefault: !!addr.isDefault
      }
    });
  },

  closeAddrForm() {
    this.setData({ addrFormVisible: false, addrEditingId: null });
  },

  onAddrFieldInput(e) {
    this.setData({ ['addrForm.' + e.currentTarget.dataset.field]: e.detail.value });
  },

  chooseAddrLabel(e) {
    this.setData({ 'addrForm.label': e.currentTarget.dataset.label });
  },

  onAddrDefaultChange(e) {
    this.setData({ 'addrForm.isDefault': e.detail.value });
  },

  async saveAddrForm() {
    if (this.data.addrSaving) return;
    const form = this.data.addrForm;
    if (!form.contactName.trim()) return wx.showToast({ title: '请填写联系人', icon: 'none' });
    if (!/^1\d{10}$/.test(form.phone.trim())) return wx.showToast({ title: '请填写正确的手机号', icon: 'none' });
    if (!form.address.trim()) return wx.showToast({ title: '请填写校园详细地址', icon: 'none' });

    this.setData({ addrSaving: true });
    try {
      const editingId = this.data.addrEditingId;
      const saved = editingId
        ? await api.updateAddress(editingId, { ...form })
        : await api.createAddress({ ...form });

      if (editingId && String(editingId) === String(this.data.selectedAddressId)) {
        this.applyAddress(saved);
      }

      await this.loadAddressBook();
      this.setData({ addrFormVisible: false, addrEditingId: null });
      wx.showToast({ title: editingId ? '已更新' : '已保存', icon: 'success' });
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '保存失败', icon: 'none' });
    } finally {
      this.setData({ addrSaving: false });
    }
  },

  async setDefaultFromSheet(e) {
    const id = e.currentTarget.dataset.id;
    try {
      await api.setDefaultAddress(id);
      await this.loadAddressBook();
      wx.showToast({ title: '已设为默认', icon: 'success' });
    } catch (err) {
      wx.showToast({ title: (err && err.msg) || '设置失败', icon: 'none' });
    }
  },

  closeAddressSheet() {
    if (this.data.addrFormVisible) {
      this.setData({ addrFormVisible: false, addrEditingId: null });
      return;
    }
    this.setData({ showAddressSheet: false });
  },

  pickAddressFromSheet(e) {
    const id = String(e.currentTarget.dataset.id);
    const address = this.data.addressBook.find(item => String(item.id) === id);
    if (!address) return;
    this.applyAddress(address);
    this.setData({ showAddressSheet: false });
  },
  dismissBanner() {
    this.setData({ bannerDismissed: true });
  },

  onStationChange(e) {
    this.setData({ stationIdx: Number(e.detail.value) });
  },

  /* ---------- 驿站弹层 ---------- */
  openStationSheet() {
    this.setData({
      showStationSheet: true,
      stationKeyword: '',
      stationList: this.data.stationAll
    });
  },
  closeStationSheet() {
    this.setData({ showStationSheet: false });
  },
  onStationKeyword(e) {
    const kw = typeof e.currentTarget !== 'undefined'
      ? ((e.currentTarget.dataset && e.currentTarget.dataset.value) || '')
      : ((e.detail && e.detail.value) || '').trim();
    const all = this.data.stationAll;
    const list = kw
      ? all.filter(s =>
          (s.name || '').indexOf(kw) > -1 ||
          (s.addr || '').indexOf(kw) > -1
        )
      : all;
    this.setData({ stationKeyword: kw, stationList: list });
  },
  pickStation(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    const station = this.data.stationAll[idx];
    if (!station) return;
    this.setData({
      stationIdx: idx,
      showStationSheet: false
    });
    wx.vibrateShort({ type: 'light' });
  },

  onEtaDateChange(e) {},
  onEtaTimeChange(e) {},

  showEtaSheet() {
    this.setData({ showEtaSheet: true });
  },
  closeEtaSheet() {
    this.setData({ showEtaSheet: false });
  },
  pickEta(e) {
    const v = e.currentTarget.dataset.value;
    let target = null;
    if (v === this.data.etaQuick.value) {
      target = this.data.etaQuick;
    } else {
      for (const g of this.data.etaGroups) {
        target = g.slots.find(s => s.value === v);
        if (target) break;
      }
    }
    if (!target) return;
    wx.vibrateShort({ type: 'light' });

    const isQuick = target.isQuick;
    let display;
    if (isQuick) {
      display = target.display;
    } else {
      display = target.dateLabel + ' ' + target.timeLabel;
    }

    this.setData({
      etaDate: target.etaDate || target.dateStr,
      etaTime: target.etaTime || target.timeStr,
      etaDisplay: display,
      etaPreview: (target.etaDate || target.dateStr) + ' ' + (target.etaTime || target.timeStr),
      etaChosenVal: v,
      showEtaSheet: false
    });
  },

  onNoteInput(e) { this.setData({ note: e.detail.value }); },

  showAddSheet() {
    this.setData({
      showSheet: true,
      sheetStep: 1,
      tempExpressIdx: 0,
      tempCode: '',
      tempTail: this.data.defaultTail,
      tempPtype: 'small',
      tempName: ''
    });
  },

  closeSheet() {
    this.setData({ showSheet: false });
  },

  chooseScan() {
    const that = this;
    wx.showModal({
      title: '模拟扫码识别',
      content: 'MVP 暂未接入 OCR，将模拟识别一个示例快递',
      confirmText: '模拟扫码',
      success: (r) => {
        if (r.confirm) {
          that.setData({
            sheetStep: 2,
            tempExpressIdx: 0,
            tempCode: 'SF-' + (3000 + Math.floor(Math.random() * 999)),
            tempTail: that.data.defaultTail || '8888',
            tempPtype: 'mid',
            tempName: '运动鞋鞋盒'
          });
        }
      }
    });
  },

  switchToManual() {
    this.setData({ sheetStep: 1 });
  },

  onQuickExpress(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    this.setData({ tempExpressIdx: idx });
  },
  onTempCode(e) { this.setData({ tempCode: e.detail.value }); },
  onTempTail(e) { this.setData({ tempTail: e.detail.value }); },
  onTempName(e) { this.setData({ tempName: e.detail.value }); },
  pickPtype(e) {
    const ptype = e.currentTarget.dataset.ptype;
    this.setData({ tempPtype: ptype });
  },

  confirmAddPackage() {
    const { tempExpressIdx, tempCode, tempTail, tempPtype, tempName, expressList, pricing } = this.data;
    if (!tempCode) { wx.showToast({ title: '请填写取件码', icon: 'none' }); return; }
    if (!tempTail) { wx.showToast({ title: '请填写手机尾号', icon: 'none' }); return; }
    const newPkg = {
      express: expressList[tempExpressIdx],
      code: tempCode,
      tail: tempTail,
      ptype: tempPtype,
      price: pricing[tempPtype] || 3,
      name: tempName || ''
    };
    const pkgs = [...this.data.packages, newPkg];
    this.setData({
      packages: pkgs,
      showSheet: false
    });
    this.recalcTotal();
    wx.showToast({ title: '已添加', icon: 'success' });
  },

  removePackage(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    const pkgs = this.data.packages.filter((_, i) => i !== idx);
    this.setData({ packages: pkgs });
    this.recalcTotal();
  },

  recalcTotal() {
    const total = this.data.packages.reduce((s, p) => s + p.price, 0);
    this.setData({
      totalPrice: total,
      pkgCount: this.data.packages.length
    });
  },

  submitOrder() {
    const app = getApp();
    if (!app.requireLogin()) return;

    const { packages, contactName, contactPhone, address } = this.data;
    if (packages.length === 0) { wx.showToast({ title: '请至少添加一个快递', icon: 'none' }); return; }
    if (!address.trim()) { wx.showToast({ title: '请选择送达地址', icon: 'none' }); return; }
    if (!contactName.trim()) { wx.showToast({ title: '地址缺少联系人', icon: 'none' }); return; }
    if (!/^1\d{10}$/.test(contactPhone.trim())) { wx.showToast({ title: '地址缺少有效手机号', icon: 'none' }); return; }

    const that = this;
    wx.showModal({
      title: '确认支付 ¥' + totalPrice,
      content: '发单需先付款，管理员派单后由跑腿员取件',
      confirmText: '确认支付',
      success: (r) => {
        if (!r.confirm) return;
        that.doCreateOrder();
      }
    });
  },

  async doCreateOrder() {
    const { stationIdx, stations, packages, address, note, totalPrice, contactName, contactPhone, addressLabel } = this.data;
    store.set('lastAddress', address);
    const station = stations[stationIdx];

    const req = {
      stationId: station.id,
      stationName: station.name,
      stationAddr: station.addr || '',
      addressId: this.data.selectedAddressId,
      contactName,
      contactPhone,
      addressLabel,
      address,
      note: note || '',
      total: totalPrice,
      estimatedTime: this.data.etaDate && this.data.etaTime
        ? this.data.etaDate + 'T' + this.data.etaTime
        : '',
      packages: packages.map(p => ({
        express: p.express,
        code: p.code,
        tail: p.tail,
        ptype: p.ptype,
        price: p.price,
        name: p.name || ''
      }))
    };

    try {
      wx.showLoading({ title: '发布中...' });
      await api.createOrder(req);
      wx.hideLoading();
      wx.showToast({ title: '发布成功！', icon: 'success' });
      setTimeout(() => {
        this.setData({
          packages: [],
          address: '',
          addressLabel: '宿舍',
          selectedAddressId: null,
          maskedPhone: '',
          note: '',
          totalPrice: 0,
          pkgCount: 0
        });
        wx.switchTab({ url: '/pages/my-orders/my-orders' });
      }, 800);
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: (e && e.msg) || '发布失败', icon: 'none' });
    }
  }
});
