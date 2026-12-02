import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function Credentials() {
  const [creds, setCreds] = useState([])
  const [routes, setRoutes] = useState([])
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ route_id: '', label: '', vendor_key: '' })

  async function load() {
    const [cd, rd] = await Promise.all([api('/api/credentials'), api('/api/routes')])
    setCreds(cd.credentials || [])
    setRoutes(rd.routes || [])
    if (!form.route_id && rd.routes?.length) setForm((f) => ({ ...f, route_id: String(rd.routes[0].id) }))
  }
  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [])

  const create = (e) => {
    e.preventDefault()
    setMsg('')
    api('/api/credentials', {
      method: 'POST',
      body: JSON.stringify({ route_id: Number(form.route_id), label: form.label, vendor_key: form.vendor_key }),
    })
      .then(() => { setMsg(`金鑰已加密入庫（${form.label || '未命名'}）`); setForm({ ...form, label: '', vendor_key: '' }); return load() })
      .catch((err) => setMsg(`錯誤：${err.message}`))
  }
  const remove = (c) => {
    if (!confirm(`確定刪除金鑰 ${c.key_hint}（${c.label}）？`)) return
    api(`/api/credentials/${c.id}`, { method: 'DELETE' })
      .then(() => load())
      .catch((err) => setMsg(`錯誤：${err.message}`))
  }

  return (
    <div>
      <h2>廠商金鑰保管</h2>
      <p className="muted">金鑰以 AES-256-GCM 加密儲存；清單僅顯示尾四碼，任何介面都不會再顯示完整金鑰。</p>
      <form className="row-form" onSubmit={create}>
        <select value={form.route_id} onChange={(e) => setForm({ ...form, route_id: e.target.value })}>
          {routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <input placeholder="標籤（如：正式金鑰）" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        <input placeholder="貼上廠商 API Key" className="wide" value={form.vendor_key}
               onChange={(e) => setForm({ ...form, vendor_key: e.target.value })} />
        <button className="btn primary">加密入庫</button>
      </form>
      {msg && <div className="notice">{msg}</div>}
      <table>
        <thead>
          <tr><th>ID</th><th>路由</th><th>標籤</th><th>Key</th><th>狀態</th><th>操作</th></tr>
        </thead>
        <tbody>
          {creds.map((c) => (
            <tr key={c.id}>
              <td>{c.id}</td>
              <td>{c.route}</td>
              <td>{c.label}</td>
              <td><code>{c.key_hint}</code></td>
              <td>{c.status === 1 ? <span className="badge allow">啟用</span> : <span className="badge block">停用</span>}</td>
              <td className="actions"><button className="btn danger" onClick={() => remove(c)}>刪除</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
