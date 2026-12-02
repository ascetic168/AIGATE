import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function Users({ meId }) {
  const [users, setUsers] = useState([])
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ username: '', password: '', email: '', department: '', role: 'user', user_type: 'employee' })

  async function load() {
    const d = await api('/api/users')
    setUsers(d.users || [])
  }
  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [])

  async function act(fn, okMsg) {
    setMsg('')
    try { await fn(); await load(); setMsg(okMsg) } catch (e) { setMsg(`錯誤：${e.message}`) }
  }

  const create = (e) => {
    e.preventDefault()
    act(() => api('/api/users', { method: 'POST', body: JSON.stringify(form) }), `已建立 ${form.username}`)
  }
  const toggle = (u) =>
    act(() => api(`/api/users/${u.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: u.status === 1 ? 0 : 1 }) }),
      `已${u.status === 1 ? '停用' : '啟用'} ${u.username}`)
  const remove = (u) => {
    if (!confirm(`確定刪除 ${u.username}？其 API Key 將一併移除。`)) return
    act(() => api(`/api/users/${u.id}`, { method: 'DELETE' }), `已刪除 ${u.username}`)
  }

  return (
    <div>
      <h2>使用者管理</h2>
      <form className="row-form" onSubmit={create}>
        <input placeholder="帳號" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        <input placeholder="密碼" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input placeholder="部門" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          <option value="user">user</option>
          <option value="admin">admin</option>
          <option value="security_admin">security_admin</option>
          <option value="auditor">auditor</option>
        </select>
        <select value={form.user_type} onChange={(e) => setForm({ ...form, user_type: e.target.value })}>
          <option value="employee">員工</option>
          <option value="vendor">廠商</option>
        </select>
        <button className="btn primary">新增使用者</button>
      </form>
      {msg && <div className="notice">{msg}</div>}
      <table>
        <thead>
          <tr><th>ID</th><th>帳號</th><th>Email</th><th>部門</th><th>角色</th><th>類型</th><th>狀態</th><th>最後登入</th><th>操作</th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.id}</td>
              <td>{u.username}</td>
              <td>{u.email || '－'}</td>
              <td>{u.department || '－'}</td>
              <td>{u.role}</td>
              <td>{u.user_type === 'vendor' ? '廠商' : '員工'}</td>
              <td>{u.status === 1 ? <span className="badge allow">啟用</span> : <span className="badge block">停用</span>}</td>
              <td>{u.last_login || '－'}</td>
              <td className="actions">
                {u.id !== meId && (
                  <>
                    <button className="btn ghost" onClick={() => toggle(u)}>{u.status === 1 ? '停用' : '啟用'}</button>
                    <button className="btn danger" onClick={() => remove(u)}>刪除</button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
