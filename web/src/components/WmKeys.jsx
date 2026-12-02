import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function WmKeys() {
  const [keys, setKeys] = useState([])
  const [msg, setMsg] = useState('')
  const [label, setLabel] = useState('')
  const [keyHex, setKeyHex] = useState('')
  const [created, setCreated] = useState(null)

  async function load() {
    const d = await api('/api/wm-keys')
    setKeys(d.keys || [])
  }
  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [])

  async function create(e) {
    e.preventDefault()
    setMsg('')
    try {
      const body = { label }
      if (keyHex.trim()) body.key_hex = keyHex.trim()
      const res = await api('/api/wm-keys', { method: 'POST', body: JSON.stringify(body) })
      setCreated(res)
      setLabel(''); setKeyHex('')
      await load()
    } catch (err) { setMsg(`錯誤：${err.message}`) }
  }

  async function retire(k) {
    if (!confirm(`退役金鑰 ${k.key_hint}（${k.label}）？\n退役後僅供驗證舊文件，新封包不再以它簽署。`)) return
    setMsg('')
    try { await api(`/api/wm-keys/${k.id}`, { method: 'PATCH' }); await load(); setMsg('已退役（保留供驗證，契約 §6.6.2）') }
    catch (e) { setMsg(`錯誤：${e.message}`) }
  }

  async function remove(k) {
    if (!confirm(`刪除金鑰 ${k.key_hint}（${k.label}）？\n⚠ 僅供金鑰外洩等例外：刪除後該金鑰簽署的封包將失去防偽保證（mac_status 可能轉為 bad）。`)) return
    setMsg('')
    try { await api(`/api/wm-keys/${k.id}`, { method: 'DELETE' }); await load(); setMsg('已刪除') }
    catch (e) { setMsg(`錯誤：${e.message}`) }
  }

  const activeCount = keys.filter((k) => k.state === 'active').length

  return (
    <div>
      <h2>浮水印 mac24 金鑰（契約 §6.6）</h2>
      <p className="muted">
        金鑰以 AES-256-GCM 加密入庫，閘道驗證即時生效（<b>輪替免重啟</b>）。
        產生時<strong>僅此一次</strong>顯示明文，供複製到標記端 <code>aigate-mark</code> 的
        <code>AIGATE_WM_MAC_KEY</code> 環境變數；本清單之後僅顯示尾四碼。
        目前生效鍵鏈：DB <b>{activeCount}</b> 把 active（另與 env <code>AIGATE_WM_MAC_KEYS</code> 聯集）。
      </p>
      <form className="row-form" onSubmit={create}>
        <input placeholder="標籤（如：2026-Q1 正式金鑰）" className="wide" value={label}
               onChange={(e) => setLabel(e.target.value)} />
        <input placeholder="留空＝伺服端產生；或貼上 64 字元 hex 匯入" className="wide" value={keyHex}
               onChange={(e) => setKeyHex(e.target.value)} />
        <button className="btn primary">產生／匯入金鑰</button>
      </form>
      {msg && <div className="notice">{msg}</div>}

      {created && (
        <div className="panel highlight">
          <h3>金鑰已入庫——明文僅此一次顯示，請立即複製！</h3>
          <div className="keybox">{created.raw_key_hex}</div>
          <p>尾四碼 <code>{created.key_hint}</code>。閘道端已生效；以下片段供標記端（aigate-mark）設定：</p>
          <h4>PowerShell（Windows）</h4>
          <pre className="code">{created.onboarding.powershell.join('\n')}</pre>
          <h4>bash（Linux）</h4>
          <pre className="code">{created.onboarding.bash.join('\n')}</pre>
          <p className="muted">{created.onboarding.note}</p>
          <button className="btn ghost" onClick={() => setCreated(null)}>我已保存，關閉</button>
        </div>
      )}

      <table>
        <thead>
          <tr><th>ID</th><th>標籤</th><th>Key</th><th>狀態</th><th>建立者</th><th>建立時間</th><th>退役時間</th><th>操作</th></tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr key={k.id}>
              <td>{k.id}</td>
              <td>{k.label}</td>
              <td><code>{k.key_hint}</code></td>
              <td>{k.state === 'active'
                ? <span className="badge allow">active</span>
                : <span className="badge strip">retired</span>}</td>
              <td>{k.created_by || '－'}</td>
              <td>{k.created_at || '－'}</td>
              <td>{k.retired_at || '－'}</td>
              <td className="actions">
                {k.state === 'active' && <button className="btn" onClick={() => retire(k)}>退役</button>}
                <button className="btn danger" onClick={() => remove(k)}>刪除</button>
              </td>
            </tr>
          ))}
          {keys.length === 0 && (
            <tr><td colSpan={8} className="muted">尚無金鑰——未配置時閘道對命中事件記 mac_status=unverified（處置不受影響）。</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
