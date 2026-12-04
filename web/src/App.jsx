import React, { useState } from 'react'
import { saveTokens, clearTokens, hasToken, api } from './api.js'
import Login from './components/Login.jsx'
import Dashboard from './components/Dashboard.jsx'
import Users from './components/Users.jsx'
import Keys from './components/Keys.jsx'
import RoutesView from './components/Routes.jsx'
import Credentials from './components/Credentials.jsx'
import WmKeys from './components/WmKeys.jsx'
import Events from './components/Events.jsx'
import Watch from './components/Watch.jsx'

const TABS = [
  { id: 'dashboard', label: '總覽', perm: 'audit:read' },
  { id: 'keys', label: 'API Key', perm: 'keys:manage:own' },
  { id: 'users', label: '使用者', perm: 'admin:users' },
  { id: 'routes', label: '路由', perm: 'route:view' },
  { id: 'credentials', label: '金鑰保管', perm: 'admin:vault' },
  { id: 'wmkeys', label: '浮水印金鑰', perm: 'admin:vault' },
  { id: 'events', label: '審計與機密事件', perm: 'audit:read' },
  { id: 'watch', label: '監看', perm: 'watch:read' },
]

export default function App() {
  const [me, setMe] = useState(null)
  const [tab, setTab] = useState('dashboard')
  const [booting, setBooting] = useState(hasToken())

  // 既有 token → 驗一次 /api/me
  React.useEffect(() => {
    if (!hasToken()) return
    api('/api/me')
      .then(setMe)
      .catch(() => clearTokens())
      .finally(() => setBooting(false))
  }, [])

  async function handleLogin(username, password) {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
    const body = await res.json()
    if (!res.ok) throw new Error(body?.error?.message || '登入失敗')
    saveTokens(body.access_token, body.refresh_token)
    const info = await api('/api/me')
    setMe(info)
  }

  function handleLogout() {
    const refresh = localStorage.getItem('aig_refresh')
    if (refresh) {
      fetch('/api/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refresh }),
      }).catch(() => {})
    }
    clearTokens()
    setMe(null)
  }

  if (booting) return <div className="loading">載入中…</div>
  if (!me) return <Login onLogin={handleLogin} />

  const perms = me.permissions || []
  const visible = TABS.filter((t) => t.id === 'routes' || perms.includes('*') || perms.includes(t.perm))

  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">AIGATE 管理介面</span>
        <nav>
          {visible.map((t) => (
            <button key={t.id} className={tab === t.id ? 'nav-btn active' : 'nav-btn'} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
        <span className="userbox">
          {me.user.username}（{me.user.role}）
          <button className="btn ghost" onClick={handleLogout}>登出</button>
        </span>
      </header>
      <main className="content">
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'keys' && <Keys routes={null} />}
        {tab === 'users' && <Users meId={me.user.id} />}
        {tab === 'routes' && <RoutesView canEdit={perms.includes('*') || perms.includes('admin:routes')} />}
        {tab === 'credentials' && <Credentials />}
        {tab === 'wmkeys' && <WmKeys />}
        {tab === 'events' && <Events />}
        {tab === 'watch' && <Watch canEdit={perms.includes('*') || perms.includes('watch:manage')} />}
      </main>
    </div>
  )
}
