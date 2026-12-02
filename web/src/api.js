// 管理平面 API 呼叫封裝：JWT 自動帶入、401 自動嘗試 refresh 一次

export function saveTokens(access, refresh) {
  localStorage.setItem('aig_access', access)
  localStorage.setItem('aig_refresh', refresh)
}

export function clearTokens() {
  localStorage.removeItem('aig_access')
  localStorage.removeItem('aig_refresh')
}

export function hasToken() {
  return !!localStorage.getItem('aig_access')
}

async function tryRefresh() {
  const refresh = localStorage.getItem('aig_refresh')
  if (!refresh) return false
  const res = await fetch('/api/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refresh }),
  })
  if (!res.ok) return false
  const body = await res.json()
  saveTokens(body.access_token, body.refresh_token)
  return true
}

export async function api(path, opts = {}) {
  const call = () =>
    fetch(path, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('aig_access')}`,
        ...(opts.headers || {}),
      },
    })
  let res = await call()
  if (res.status === 401) {
    // access 過期 → 嘗試 refresh 一次後重試
    if (await tryRefresh()) {
      res = await call()
    } else {
      clearTokens()
    }
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const msg = body?.error?.message || `HTTP ${res.status}`
    throw new Error(msg)
  }
  return res.json()
}
