export function get(k, d) {
  try {
    const v = localStorage.getItem(k)
    return v === null || v === '' ? d : JSON.parse(v)
  } catch (e) { return d }
}
export function set(k, v) { localStorage.setItem(k, JSON.stringify(v)) }
export function remove(k) { localStorage.removeItem(k) }

export function getCurrentUser() { return get('currentUser', null) }
export function setCurrentUser(u) { set('currentUser', u) }
export function clearCurrentUser() { remove('currentUser') }

export function timeAgo(ts) {
  const diff = Date.now() - ts
  const m = Math.floor(diff / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return m + '分钟前'
  const h = Math.floor(m / 60)
  if (h < 24) return h + '小时前'
  const d = Math.floor(h / 24)
  return d + '天前'
}

export function formatTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const pricing = { small: 3, mid: 5, big: 10, urgent: 15 }
export const expressList = ['顺丰', '京东', '圆通', '中通', '申通', '韵达', '百世', '极兔', '邮政EMS']
