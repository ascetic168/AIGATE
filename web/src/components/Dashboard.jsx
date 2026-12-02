import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [events, setEvents] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    api('/api/stats').then(setStats).catch((e) => setError(e.message))
    api('/api/events?limit=8')
      .then((d) => setEvents(d.events || []))
      .catch(() => {})
  }, [])

  if (error) return <div className="error">{error}</div>
  if (!stats) return <div className="loading">載入中…</div>

  const cards = [
    ['使用者總數', stats.users],
    ['啟用中 Key', stats.keys_active],
    ['啟用中路由', stats.routes],
    ['今日請求', stats.audit_today],
    ['今日機密事件', stats.events_today],
    ['機密攔截累計', stats.events_blocked_total],
  ]

  return (
    <div>
      <div className="cards">
        {cards.map(([label, value]) => (
          <div className="card" key={label}>
            <div className="card-value">{value}</div>
            <div className="card-label">{label}</div>
          </div>
        ))}
      </div>
      <h2>最近機密事件</h2>
      {events.length === 0 ? (
        <p className="muted">目前沒有機密攔截事件——這是好事。</p>
      ) : (
        <table>
          <thead>
            <tr><th>時間</th><th>文件</th><th>標題</th><th>路由</th><th>處置</th><th>已通知</th></tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id}>
                <td>{e.time}</td>
                <td>D-{e.doc_id}</td>
                <td>{e.title || '（未登錄）'}</td>
                <td>{e.route || '-'}</td>
                <td><span className={`badge ${e.disposition}`}>{e.disposition}</span></td>
                <td>{e.notified ? '✓' : '－'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
