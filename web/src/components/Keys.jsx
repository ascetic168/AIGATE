import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function Keys() {
  const [keys, setKeys] = useState([])
  const [routes, setRoutes] = useState([])
  const [scope, setScope] = useState('own')
  const [created, setCreated] = useState(null)
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ client_type: 'agent', label: '', expiry_days: 180, routes: {} })

  async function load() {
    const [kd, rd] = await Promise.all([api('/api/keys'), api('/api/routes')])
    setKeys(kd.keys || [])
    setScope(kd.scope)
    setRoutes((rd.routes || []).filter((r) => r.enabled === 1))
    setForm((f) => ({ ...f, routes: {} }))
  }
  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [])

  function toggleRoute(name) {
    setForm((f) => ({ ...f, routes: { ...f.routes, [name]: !f.routes[name] } }))
  }

  async function create(e) {
    e.preventDefault()
    setMsg('')
    const chosen = Object.entries(form.routes).filter(([, v]) => v).map(([k]) => k)
    try {
      const res = await api('/api/keys', {
        method: 'POST',
        body: JSON.stringify({
          client_type: form.client_type,
          label: form.label,
          expiry_days: Number(form.expiry_days) || 180,
          allowed_routes: chosen.length ? chosen : ['*'],
        }),
      })
      setCreated(res)
      await load()
    } catch (err) { setMsg(`錯誤：${err.message}`) }
  }

  async function revoke(k) {
    if (!confirm(`確定撤銷「${k.label || k.key_prefix}…」？使用該 Key 的程式將立即失效。`)) return
    setMsg('')
    try { await api(`/api/keys/${k.id}`, { method: 'DELETE' }); await load(); setMsg('已撤銷') }
    catch (e) { setMsg(`錯誤：${e.message}`) }
  }

  return (
    <div>
      <h2>API Key 管理（範圍：{scope === 'any' ? '全部' : '僅自己的'}）</h2>
      <form className="row-form" onSubmit={create}>
        <select value={form.client_type} onChange={(e) => setForm({ ...form, client_type: e.target.value })}>
          <option value="agent">Agent</option>
          <option value="program">程式</option>
          <option value="web">網頁</option>
        </select>
        <input placeholder="用途標籤（如：charlie 的 claude-code）" className="wide"
               value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        <input type="number" min="1" title="效期（天）" value={form.expiry_days}
               onChange={(e) => setForm({ ...form, expiry_days: e.target.value })} />
        <span className="muted">可用路由：</span>
        {routes.map((r) => (
          <label key={r.id} className="chk">
            <input type="checkbox" checked={!!form.routes[r.name]} onChange={() => toggleRoute(r.name)} />
            {r.name}
          </label>
        ))}
        <button className="btn primary">產生新 Key</button>
      </form>
      {msg && <div className="notice">{msg}</div>}

      {created && (
        <div className="panel highlight">
          <h3>Key 已產生——僅此一次顯示，請立即複製！</h3>
          <div className="keybox">{created.raw_key}</div>
          <p>效期至 {created.expiry_date}；可用路由：{created.allowed_routes.join(', ')}</p>
          <h4>接入設定（複製即用）</h4>
          <pre className="code">{created.onboarding.claude_code_ps.join('\n')}</pre>
          <p className="muted">OpenAI SDK：base_url = <code>{created.onboarding.openai_base_url}</code>，api_key 同上</p>
          <button className="btn ghost" onClick={() => setCreated(null)}>我已保存，關閉</button>
        </div>
      )}

      <table>
        <thead>
          <tr><th>ID</th><th>擁有者</th><th>類型</th><th>標籤</th><th>Key 前綴</th><th>可用路由</th><th>到期日</th><th>狀態</th><th>最後使用</th><th>操作</th></tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr key={k.id}>
              <td>{k.id}</td>
              <td>{k.owner}</td>
              <td>{k.client_type}</td>
              <td>{k.label || '－'}</td>
              <td><code>{k.key_prefix}…</code></td>
              <td>{k.allowed_routes.join(', ')}</td>
              <td>{k.expiry_date || '－'}</td>
              <td>{k.status === 1 ? <span className="badge allow">啟用</span> : <span className="badge block">已撤銷</span>}</td>
              <td>{k.last_used_at || '－'}</td>
              <td className="actions">
                {k.status === 1 && <button className="btn danger" onClick={() => revoke(k)}>撤銷</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
