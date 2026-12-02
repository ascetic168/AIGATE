import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function Events() {
  const [events, setEvents] = useState([])
  const [logs, setLogs] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/api/events?limit=100'), api('/api/audit?limit=100')])
      .then(([ed, ld]) => { setEvents(ed.events || []); setLogs(ld.logs || []) })
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <div className="error">{error}</div>

  return (
    <div>
      <h2>機密攔截事件</h2>
      {events.length === 0 ? <p className="muted">沒有事件。</p> : (
        <table>
          <thead>
            <tr><th>時間</th><th>文件</th><th>標題</th><th>擁有者</th><th>取用者</th><th>路由</th><th>封包</th><th>更正</th><th>MAC</th><th>處置</th><th>通知</th></tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id}>
                <td>{e.time}</td>
                <td>D-{e.doc_id}</td>
                <td>{e.title || '（未登錄）'}</td>
                <td>{e.owner_name || '－'}</td>
                <td>A-{e.accessor_id}</td>
                <td>{e.route || '－'}</td>
                <td>{e.packet_count}</td>
                <td>{e.errors_corrected}</td>
                <td>{e.mac_status === 'valid'
                  ? <span className="badge allow">valid</span>
                  : e.mac_status === 'bad'
                    ? <span className="badge block">bad</span>
                    : <span className="badge strip">unverified</span>}</td>
                <td><span className={`badge ${e.disposition}`}>{e.disposition}</span></td>
                <td>{e.notified ? '✓' : '－'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>請求審計（最近 100 筆）</h2>
      {logs.length === 0 ? <p className="muted">沒有紀錄。</p> : (
        <table>
          <thead>
            <tr><th>時間</th><th>使用者</th><th>方法</th><th>路徑</th><th>狀態</th><th>耗時</th><th>掃描</th></tr>
          </thead>
          <tbody>
            {logs.map((l, i) => (
              <tr key={i}>
                <td>{l.time}</td>
                <td>{l.user || '－'}</td>
                <td>{l.method}</td>
                <td className="mono">{l.path}</td>
                <td>{l.status_code ?? '－'}</td>
                <td>{l.duration_ms != null ? `${l.duration_ms} ms` : '－'}</td>
                <td><span className={`badge ${l.scan_result === 'confidential' ? 'block' : 'allow'}`}>{l.scan_result}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
