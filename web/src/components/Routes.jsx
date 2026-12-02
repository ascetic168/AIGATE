import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function RoutesView({ canEdit }) {
  const [routes, setRoutes] = useState([])
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ name: '', kind: 'external', vendor: 'openai', base_url: '', confidential_policy: 'block', max_body_mb: 20 })

  async function load() {
    const d = await api('/api/routes')
    setRoutes(d.routes || [])
  }
  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [])

  async function act(fn, okMsg) {
    setMsg('')
    try { await fn(); await load(); setMsg(okMsg) } catch (e) { setMsg(`錯誤：${e.message}`) }
  }

  const create = (e) => {
    e.preventDefault()
    act(() => api('/api/routes', { method: 'POST', body: JSON.stringify(form) }), `已新增路由 ${form.name}`)
  }
  const patch = (id, body) => act(() => api(`/api/routes/${id}`, { method: 'PATCH', body: JSON.stringify(body) }), '已更新')
  const remove = (r) => {
    if (!confirm(`確定刪除路由 ${r.name}？`)) return
    act(() => api(`/api/routes/${r.id}`, { method: 'DELETE' }), `已刪除 ${r.name}`)
  }

  return (
    <div>
      <h2>路由管理{canEdit ? '' : '（唯讀）'}</h2>
      {canEdit && (
        <form className="row-form" onSubmit={create}>
          <input placeholder="名稱" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="external">外部</option>
            <option value="internal">內部</option>
          </select>
          <input placeholder="vendor" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
          <input placeholder="基底 URL" className="wide" value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} />
          <select value={form.confidential_policy} onChange={(e) => setForm({ ...form, confidential_policy: e.target.value })}>
            <option value="block">機密阻擋</option>
            <option value="log_only">機密僅記錄</option>
            <option value="allow">機密允許</option>
            <option value="strip">機密剝除後放行</option>
          </select>
          <button className="btn primary">新增路由</button>
        </form>
      )}
      {msg && <div className="notice">{msg}</div>}
      <table>
        <thead>
          <tr><th>ID</th><th>名稱</th><th>類別</th><th>Vendor</th><th>基底 URL</th><th>機密政策</th><th>狀態</th><th>操作</th></tr>
        </thead>
        <tbody>
          {routes.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td>
              <td><code>{r.name}</code></td>
              <td>{r.kind === 'internal' ? '內部' : '外部'}</td>
              <td>{r.vendor}</td>
              <td className="mono small">{r.base_url}</td>
              <td>
                {canEdit ? (
                  <select value={r.confidential_policy}
                          onChange={(e) => patch(r.id, { confidential_policy: e.target.value })}>
                    <option value="block">block</option>
                    <option value="log_only">log_only</option>
                    <option value="allow">allow</option>
                    <option value="strip">strip</option>
                  </select>
                ) : r.confidential_policy}
              </td>
              <td>
                {canEdit ? (
                  <button className="btn ghost" onClick={() => patch(r.id, { enabled: r.enabled === 1 ? 0 : 1 })}>
                    {r.enabled === 1 ? '啟用中' : '已停用'}
                  </button>
                ) : r.enabled === 1 ? '啟用中' : '已停用'}
              </td>
              <td className="actions">{canEdit && <button className="btn danger" onClick={() => remove(r)}>刪除</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
