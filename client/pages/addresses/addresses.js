const api = require('../../utils/api.js');

const EMPTY_FORM = {
  id: null,
  contactName: '',
  phone: '',
  label: '宿舍',
  address: '',
  isDefault: false
};

Page({
  data: {
    addresses: [],
    selectMode: false,
    showForm: false,
    saving: false,
    form: { ...EMPTY_FORM },
    labels: ['宿舍', '教学楼', '图书馆', '其他']
  },

  onLoad(options) {
    const selectMode = options.select === '1';
    this.setData({ selectMode });
    wx.setNavigationBarTitle({ title: selectMode ? '选择送达地址' : '常用地址' });
  },

  onShow() {
    this.loadAddresses();
  },

  async loadAddresses() {
    try {
      const addresses = await api.getAddresses();
      this.setData({ addresses: addresses || [] });
      return this.data.addresses;
    } catch (e) {
      console.error(e);
      return [];
    }
  },

  openAdd() {
    this.setData({
      showForm: true,
      form: { ...EMPTY_FORM, isDefault: this.data.addresses.length === 0 }
    });
  },

  openEdit(e) {
    const id = String(e.currentTarget.dataset.id);
    const address = this.data.addresses.find(item => String(item.id) === id);
    if (!address) return;
    this.setData({
      showForm: true,
      form: {
        id: address.id,
        contactName: address.contactName,
        phone: address.phone,
        label: address.label || '其他',
        address: address.address,
        isDefault: !!address.isDefault
      }
    });
  },

  closeForm() {
    this.setData({ showForm: false });
  },

  onFieldInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ ['form.' + field]: e.detail.value });
  },

  onDefaultChange(e) {
    this.setData({ 'form.isDefault': e.detail.value });
  },

  chooseLabel(e) {
    this.setData({ 'form.label': e.currentTarget.dataset.label });
  },

  async saveAddress() {
    if (this.data.saving) return;
    const form = this.data.form;
    if (!form.contactName.trim()) return wx.showToast({ title: '请填写联系人', icon: 'none' });
    if (!/^1\d{10}$/.test(form.phone.trim())) return wx.showToast({ title: '请填写正确的手机号', icon: 'none' });
    if (!form.address.trim()) return wx.showToast({ title: '请填写校园详细地址', icon: 'none' });

    this.setData({ saving: true });
    try {
      const body = { ...form };
      delete body.id;
      const saved = form.id
        ? await api.updateAddress(form.id, body)
        : await api.createAddress(body);
      this.setData({ showForm: false });
      const list = await this.loadAddresses();

      if (this.data.selectMode) {
        const savedId = (saved && saved.id) || form.id;
        const target = list.find(item => String(item.id) === String(savedId)) || list[0];
        if (target) {
          wx.setStorageSync('publishSelectedAddress', target);
          wx.showToast({ title: '已保存', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 400);
          return;
        }
      }

      wx.showToast({ title: '已保存', icon: 'success' });
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '保存失败', icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  },

  async setDefault(e) {
    const id = e.currentTarget.dataset.id;
    try {
      await api.setDefaultAddress(id);
      await this.loadAddresses();
      wx.showToast({ title: '已设为默认', icon: 'success' });
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '设置失败', icon: 'none' });
    }
  },

  deleteAddress(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除地址',
      content: '删除不会影响已发布订单中的地址记录',
      success: async r => {
        if (!r.confirm) return;
        try {
          await api.deleteAddress(id);
          await this.loadAddresses();
          wx.showToast({ title: '已删除', icon: 'success' });
        } catch (err) {
          wx.showToast({ title: (err && err.msg) || '删除失败', icon: 'none' });
        }
      }
    });
  },

  chooseAddress(e) {
    if (!this.data.selectMode) return;
    const id = String(e.currentTarget.dataset.id);
    const address = this.data.addresses.find(item => String(item.id) === id);
    if (!address) return;
    wx.setStorageSync('publishSelectedAddress', address);
    wx.navigateBack();
  }
});
