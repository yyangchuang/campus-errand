import axios from 'axios'
import { getCurrentUser, clearCurrentUser } from '../utils/store.js'

const BASE_URL = import.meta.env.VITE_API_BASE || ''

const http = axios.create({
  baseURL: BASE_URL,
  timeout: 15000
})

http.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token')
  if (token) cfg.headers.Authorization = 'Bearer ' + token
  return cfg
})

http.interceptors.response.use(
  res => {
    const body = res.data
    if (body && body.code === 200) return body.data
    if (body && (body.code === 401 || body.code === 403)) {
      localStorage.removeItem('token')
      clearCurrentUser()
      if (!location.hash.startsWith('#/login')) {
        alert('登录已过期，请重新登录')
        location.hash = '#/login'
      }
      return Promise.reject({ code: body.code, msg: body.msg })
    }
    return Promise.reject(body || { code: res.status, msg: '请求失败' })
  },
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      clearCurrentUser()
      location.hash = '#/login'
    }
    return Promise.reject(err.response?.data || { code: -1, msg: '网络错误' })
  }
)

function saveToken(token) { localStorage.setItem('token', token) }
function clearToken() { localStorage.removeItem('token') }
function getToken() { return localStorage.getItem('token') || '' }

export const api = {
  BASE_URL, getToken, saveToken, clearToken,

  devLogin(openid) {
    return http.get('/auth/dev-login', { params: { openid } })
  },

  wechatLogin(loginCode, nickname, avatar) {
    const body = { loginCode }
    if (nickname) body.nickname = nickname
    if (avatar) body.avatar = avatar
    return http.post('/auth/wechat-login', body)
  },

  getStations() {
    return http.get('/stations')
  },

  createOrder(order) {
    return http.post('/orders', order)
  },

  getPending() {
    return http.get('/orders/pending')
  },

  getMine(role) {
    return http.get('/orders/mine', { params: { role } })
  },

  getOrder(id) {
    return http.get('/orders/' + id)
  },

  acceptOrder(id) {
    return http.post('/orders/' + id + '/accept')
  },

  pickupOrder(id) {
    return http.post('/orders/' + id + '/pickup')
  },

  deliverOrder(id, proof) {
    return http.post('/orders/' + id + '/deliver', proof ? { proof } : {})
  },

  confirmOrder(id) {
    return http.post('/orders/' + id + '/confirm')
  },

  cancelOrder(id) {
    return http.post('/orders/' + id + '/cancel')
  },

  getIncome(period) {
    return http.get('/runner/income', { params: { period: period || 'week' } })
  }
}

export default api
