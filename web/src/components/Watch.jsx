import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

const SUBTABS = [
  { id: 'domains', label: '監看清單' },
  { id: 'rules', label: '機密規則' },
  { id: 'proxyusers', label: '代理憑證' },
  { id: 'audit', label: '稽核' },
  { id: 'evidence', label: '證據' },
  { id: 'alerts', label: '告警' },
]

const ACTION_BADGES = {
  intercepted: 'log_only', tunneled: 'allow', forwarded: 'allow',
  blocked: 'block', denied: 'block', auth_failed: 'block',
  rejected: 'block', failed: 'strip',
}

export default function Watch({ canEdit }) {
  const [sub, setSub] = useState('domains')
  const [status, setStatus] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    api('/api/watch/status').then(setStatus).catch((e) => setMsg(e.message))
  }, [])

  return (
    <div>
      <h2>監看平面{canEdit ? '' : '（唯讀）'}</h2>
      {status && (
        <div className="panel">
          <b>攔截根 CA 指紋 (SHA-256)</b>
          <div className="code small">{status.ca_sha256}</div>
          <p className="muted small" style={{ margin: '8px 0 0' }}>
            aigate-watch v{status.version}｜清單 {status.domains_enabled}/{status.domains_total} 啟用｜
            監聽 {status.listener_tls ? 'TLS 保護' : '明文（僅限實驗室）'}｜
            告警 webhook {status.notify_webhook ? '已設定' : '未設定'}｜
            浮水印驗簽金鑰 {status.wm_mac_keys} 把
          </p>
        </div>
      )}
      {msg && <div className="error">{msg}（watch 未連上時請確認 AIGATE_WATCH_URL／AIGATE_WATCH_TOKEN）</div>}

      <nav style={{ display: 'flex', gap: 6, margin: '14px 0' }}>
        {SUBTABS.map((t) => (
          <button key={t.id} className={sub === t.id ? 'nav-btn active' : 'nav-btn'} onClick={() => setSub(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      {sub === 'domains' && <Domains canEdit={canEdit} />}
      {sub === 'rules' && <Rules canEdit={canEdit} />}
      {sub === 'proxyusers' && <ProxyUsers canEdit={canEdit} />}
      {sub === 'audit' && <Audit />}
      {sub === 'evidence' && <Evidence />}
      {sub === 'alerts' && <Alerts />}
    </div>
  )
}

function Domains({ canEdit }) {
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ domain: '', label: '' })

  async function load() { setRows((await api('/api/watch/domains')).domains || []) }
  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [])

  async function act(fn, okMsg) {
    setMsg('')
    try { await fn(); await load(); setMsg(okMsg) } catch (e) { setMsg(`錯誤：${e.message}`) }
  }
  const create = (e) => {
    e.preventDefault()
    act(() => api('/api/watch/domains', { method: 'POST', body: JSON.stringify(form) }), `已加入 ${form.domain}`)
  }

  return (
    <div>
      <p className="muted small">清單內網域經本代理時會被 TLS 攔截並掃描請求內容；清單外一律盲轉（不解密）。停用的網域直接拒絕連線（fail-closed）。變動最長 30 秒後生效。</p>
      {canEdit && (
        <form className="row-form" onSubmit={create}>
          <input placeholder="網域（例 chatgpt.com）" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} />
          <input placeholder="說明（選填）" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          <button className="btn primary">新增網域</button>
        </form>
      )}
      {msg && <div className="notice">{msg}</div>}
      <table>
        <thead><tr><th>ID</th><th>網域</th><th>說明</th><th>狀態</th><th>操作</th></tr></thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}>
              <td>{d.id}</td>
              <td><code>{d.domain}</code></td>
              <td>{d.label || '－'}</td>
              <td>
                {canEdit ? (
                  <button className="btn ghost" onClick={() => act(() => api(`/api/watch/domains/${d.id}`, { method: 'PUT', body: JSON.stringify({ enabled: d.enabled === 1 ? 0 : 1 }) }), '已更新')}>
                    {d.enabled === 1 ? '攔截中' : '已停用'}
                  </button>
                ) : d.enabled === 1 ? '攔截中' : '已停用'}
              </td>
              <td className="actions">{canEdit && (
                <button className="btn danger" onClick={() => { if (confirm(`確定從監看清單移除 ${d.domain}？移除後此網域改為盲轉（不再攔截）。`)) act(() => api(`/api/watch/domains/${d.id}`, { method: 'DELETE' }), `已移除 ${d.domain}`) }}>刪除</button>
              )}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Rules({ canEdit }) {
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ name: '', kind: 'keyword', pattern: '' })

  async function load() { setRows((await api('/api/watch/rules')).rules || []) }
  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [])

  async function act(fn, okMsg) {
    setMsg('')
    try { await fn(); await load(); setMsg(okMsg) } catch (e) { setMsg(`錯誤：${e.message}`) }
  }
  const create = (e) => {
    e.preventDefault()
    act(() => api('/api/watch/rules', { method: 'POST', body: JSON.stringify(form) }), `已新增規則 ${form.name}`)
  }

  return (
    <div>
      <p className="muted small">規則命中送至監看網域的請求時：擋下＋留存證據＋告警。keyword 為大小寫不敏感的子字串；regex 採 rust regex-lite 語法。</p>
      {canEdit && (
        <form className="row-form" onSubmit={create}>
          <input placeholder="規則名稱（例：專案代號）" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="keyword">關鍵字</option>
            <option value="regex">Regex</option>
          </select>
          <input placeholder="樣式（例：Project-X）" className="wide" value={form.pattern} onChange={(e) => setForm({ ...form, pattern: e.target.value })} />
          <button className="btn primary">新增規則</button>
        </form>
      )}
      {msg && <div className="notice">{msg}</div>}
      <table>
        <thead><tr><th>ID</th><th>名稱</th><th>類型</th><th>樣式</th><th>狀態</th><th>操作</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td>
              <td>{r.name}</td>
              <td>{r.kind === 'regex' ? 'regex' : '關鍵字'}</td>
              <td className="mono small">{r.pattern}</td>
              <td>
                {canEdit ? (
                  <button className="btn ghost" onClick={() => act(() => api(`/api/watch/rules/${r.id}`, { method: 'PUT', body: JSON.stringify({ enabled: r.enabled === 1 ? 0 : 1 }) }), '已更新')}>
                    {r.enabled === 1 ? '啟用中' : '已停用'}
                  </button>
                ) : r.enabled === 1 ? '啟用中' : '已停用'}
              </td>
              <td className="actions">{canEdit && (
                <button className="btn danger" onClick={() => { if (confirm(`確定刪除規則「${r.name}」？`)) act(() => api(`/api/watch/rules/${r.id}`, { method: 'DELETE' }), '已刪除') }}>刪除</button>
              )}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ProxyUsers({ canEdit }) {
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState('')
  const [issued, setIssued] = useState(null)
  const [form, setForm] = useState({ username: '', display_name: '', department: '' })

  async function load() { setRows((await api('/api/watch/proxy-users')).proxy_users || []) }
  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [])

  async function act(fn, okMsg) {
    setMsg('')
    try { const d = await fn(); await load(); setMsg(okMsg); return d } catch (e) { setMsg(`錯誤：${e.message}`) }
  }
  const create = async (e) => {
    e.preventDefault()
    const d = await act(() => api('/api/watch/proxy-users', { method: 'POST', body: JSON.stringify(form) }), `已建立 ${form.username}`)
    if (d) setIssued(d)
  }

  return (
    <div>
      <p className="muted small">每人一組代理憑證（407 Basic，經 TLS 保護的監聽傳遞）；稽核並記憑證身分與來源 IP。停用即時生效。</p>
      {issued && (
        <div className="panel highlight">
          <b>新憑證（僅顯示此次，請立即交付 {issued.username}）</b>
          <div className="keybox">{issued.username}:{issued.password}</div>
          <button className="btn ghost" onClick={() => setIssued(null)}>已複製</button>
        </div>
      )}
      {canEdit && (
        <form className="row-form" onSubmit={create}>
          <input placeholder="使用者名稱（ASCII）" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          <input placeholder="顯示名稱" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
          <input placeholder="部門（選填）" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          <button className="btn primary">發發憑證</button>
        </form>
      )}
      {msg && <div className="notice">{msg}</div>}
      <table>
        <thead><tr><th>ID</th><th>使用者</th><th>顯示名稱</th><th>部門</th><th>狀態</th><th>最後使用</th><th>操作</th></tr></thead>
        <tbody>
          {rows.map((u) => (
            <tr key={u.id}>
              <td>{u.id}</td>
              <td><code>{u.username}</code></td>
              <td>{u.display_name}</td>
              <td>{u.department || '－'}</td>
              <td>{u.status === 1 ? '有效' : '已停用'}</td>
              <td>{u.last_used_at || '－'}</td>
              <td className="actions">{canEdit && u.status === 1 && (
                <button className="btn danger" onClick={() => { if (confirm(`確定停用 ${u.username} 的代理憑證？即刻失效。`)) act(() => api(`/api/watch/proxy-users/${u.id}`, { method: 'DELETE' }), '已停用') }}>停用</button>
              )}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Audit() {
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState('')

  useEffect(() => {
    api('/api/watch/audit?limit=200').then((d) => setRows(d.audit || [])).catch((e) => setMsg(e.message))
  }, [])
  if (msg) return <div className="error">{msg}</div>

  return (
    <div>
      <p className="muted small">只記元資料（時間、身分、網域、大小）；內容僅在命中時另存於「證據」。監看對象是機密特徵，不是人。</p>
      {rows.length === 0 ? <p className="muted">沒有紀錄。</p> : (
        <table>
          <thead><tr><th>時間</th><th>使用者</th><th>來源 IP</th><th>目標</th><th>清單</th><th>動作</th><th>狀態</th><th>請求</th><th>路徑</th><th>上/下載</th><th>耗時</th><th>掃描</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td>{a.request_time}</td>
                <td>{a.proxy_user || '－'}</td>
                <td className="mono small">{a.source_ip}</td>
                <td className="mono small">{a.connect_host}:{a.connect_port}</td>
                <td>{a.listed ? '✓' : '－'}</td>
                <td><span className={`badge ${ACTION_BADGES[a.action] || 'strip'}`}>{a.action}</span></td>
                <td>{a.status_code ?? '－'}</td>
                <td>{a.method || '－'}</td>
                <td className="mono small">{a.path || '－'}</td>
                <td className="mono small">{a.req_bytes ?? '－'}/{a.resp_bytes ?? '－'}</td>
                <td>{a.duration_ms != null ? `${a.duration_ms} ms` : '－'}</td>
                <td className="mono small">{a.scan_result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function Evidence() {
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api('/api/watch/evidence?limit=100').then((d) => setRows(d.evidence || [])).catch((e) => setMsg(e.message))
  }, [])
  if (msg) return <div className="error">{msg}</div>

  async function openRow(id) {
    setLoading(true)
    try { setOpen(await api(`/api/watch/evidence/${id}`)) } catch (e) { setMsg(e.message) } finally { setLoading(false) }
  }

  return (
    <div>
      <p className="muted small">隱私比例原則：只有浮水印／機密規則命中才留存內容（請求原文＋判定＋身分）。清單不含內容，點開才向 watch 主機拉取。</p>
      {open && (
        <div className="panel">
          <b>證據 #{open.id}｜{open.scan_result}{open.rule_name ? `（${open.rule_name}）` : ''}｜{open.event_time}｜{open.host}{open.path}</b>
          <pre className="code small" style={{ maxHeight: 320, overflow: 'auto', whiteSpace: 'pre-wrap' }}>
            {open.body?.encoding === 'utf8' ? open.body.content : `（非 UTF-8 內容，base64）\n${open.body?.content}`}
          </pre>
          <button className="btn ghost" onClick={() => setOpen(null)}>關閉</button>
        </div>
      )}
      {rows.length === 0 ? <p className="muted">沒有證據（沒有命中）。</p> : (
        <table>
          <thead><tr><th>時間</th><th>使用者</th><th>來源 IP</th><th>網域</th><th>請求</th><th>判定</th><th>規則</th><th>文件</th><th>MAC</th><th>通知</th><th>內容</th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td>{e.event_time}</td>
                <td>{e.proxy_user_id ?? '－'}</td>
                <td className="mono small">{e.source_ip}</td>
                <td><code>{e.host}</code></td>
                <td className="mono small">{e.method} {e.path}</td>
                <td><span className={`badge ${e.scan_result === 'confidential' ? 'block' : 'strip'}`}>{e.scan_result}</span></td>
                <td>{e.rule_name || '－'}</td>
                <td>{e.doc_id ? `D-${e.doc_id}` : '－'}</td>
                <td><span className={`badge ${e.mac_status === 'valid' ? 'allow' : e.mac_status === 'bad' ? 'block' : 'strip'}`}>{e.mac_status}</span></td>
                <td>{e.notified ? '✓' : '－'}</td>
                <td className="actions"><button className="btn" disabled={loading} onClick={() => openRow(e.id)}>檢視</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function Alerts() {
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState('')

  useEffect(() => {
    api('/api/watch/alerts?limit=100').then((d) => setRows(d.alerts || [])).catch((e) => setMsg(e.message))
  }, [])
  if (msg) return <div className="error">{msg}</div>

  return (
    <div>
      <p className="muted small">歸因面異常（不含請求內容）：同一代理憑證同時出現多個來源 IP，通常是憑證外流或共用——請確認持有者與裝置，必要時停用該憑證。</p>
      {rows.length === 0 ? <p className="muted">沒有告警。</p> : (
        <table>
          <thead><tr><th>時間</th><th>類型</th><th>憑證</th><th>來源 IP</th><th>說明</th><th>通知</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td>{a.event_time}</td>
                <td><span className="badge strip">{a.kind}</span></td>
                <td>{a.proxy_user_id ?? '－'}</td>
                <td className="mono small">{a.source_ips}</td>
                <td>{a.detail}</td>
                <td>{a.notified ? '✓' : '－'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
