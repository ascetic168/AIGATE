# Maintenance

**English** · [繁體中文](zh-TW/maintenance.md) · [简体中文](zh-CN/maintenance.md)

Running AIGATE as a long-lived service: process supervision, backups, upgrades, key lifecycle, and the daily/weekly checks that keep the security posture honest.

## Service registration

The gateway is a plain foreground process (`aigate serve`); register it with your platform's service manager. **Set the working directory to the folder that contains `web/dist`** — the admin console is served from that relative path.

**Windows (NSSM):**

```powershell
nssm install AIGATE "C:\Program Files\AIGATE\bin\aigate.exe" "serve"
nssm set AIGATE AppDirectory "C:\Program Files\AIGATE\bin"
nssm set AIGATE AppEnvironmentExtra AIGATE_NOTIFY_WEBHOOK_URL=https://... AIGATE_PUBLIC_BASE=https://aigate.company.internal
nssm start AIGATE
```

(Windows Task Scheduler works too — set "Start in" to the bin folder.)

**Linux (systemd) `/etc/systemd/system/aigate.service`:**

```ini
[Unit]
Description=AIGATE LLM gateway
After=network.target

[Service]
WorkingDirectory=/opt/aigate
ExecStart=/opt/aigate/aigate serve
Restart=always
Environment=AIGATE_PUBLIC_BASE=https://aigate.company.internal
# Prefer injecting the master key via EnvironmentFile= rather than data/master.key
# EnvironmentFile=/etc/aigate/aigate.env

[Install]
WantedBy=multi-user.target
```

The watch plane registers the same way on its own host (`aigate-watch serve`, working directory = its data folder). Never co-locate it with the gateway or any other service — it holds the private interception root CA.

## Backup and recovery

| Object | Frequency | Method |
|---|---|---|
| `data/aigate.db` | Daily | SQLite backup API or a filesystem snapshot while stopped; contains users, keys, routes, audit and confidential events. Since internal build 0.1.5 the database runs in WAL mode — while the service is running, copy `aigate.db`, `aigate.db-wal` **and** `aigate.db-shm` together (or prefer the SQLite backup API / `VACUUM INTO`, which produce a consistent single file) |
| `data/master.key` | Once, and on any change | **Off-site, restricted access.** Losing it means every vendor key in the vault is unrecoverable |
| `aigate` binary + `web/dist` | With each release | Re-download from Releases; no local state |
| watch host: `data/watch.db`, `data/ca/` | Daily (DB) / never copy the CA key off-host | The watch database holds the audit, evidence and alert tables; back it up like the gateway DB (SQLite backup API preferred). The interception root CA **private key must not leave the watch host or enter ordinary backups** — losing it is recoverable only by regenerating the CA and re-publishing the new root to all devices, which is exactly why access to the host is restricted |

Recovery drill: restore `data/` on a scratch machine, set `AIGATE_MASTER_KEY` (or `data/master.key`), run `aigate serve`, log in, confirm a vendor credential still resolves (first upstream call injects it). Do this once after initial production setup — a backup you have never restored is a hope, not a backup.

## Upgrades and rollback

1. Back up `data/aigate.db` and `data/master.key`.
2. Download the new package; replace the binaries and `web/dist` (keep the same working directory).
3. Restart the service. Database schema migrations run automatically at startup and are additive-only (new tables/columns, no destructive changes).
4. Rollback: stop the service, restore the previous binary and `web/dist`, restart. The newer schema does not break the older version.

## Key lifecycle

| Key | Where it lives | Rotation |
|---|---|---|
| Vault master key | `data/master.key` or `AIGATE_MASTER_KEY` | Phased rollout: start with the auto-generated file; move to env injection by the service manager; KMS/DPAPI integration is on the roadmap. Rotating it requires re-encrypting vendor credentials — plan with the maintainer. |
| Vendor API keys | Vault (AES-256-GCM at rest) | Replace in **Credentials** — the change is immediate, no restart |
| Watermark authentication keys | Console (database), `AIGATE_WM_MAC_KEYS` env fallback | Rotate in **Watermark Keys**: issue the new key, keep the old one listed until outstanding documents are re-marked, then retire it. No restart, effective immediately |
| API keys (`aig_`) | Hashed in the DB | Set expiry at creation; revoke from **API Keys**. Users see only their own keys |
| Watch proxy credentials | Hashed on the watch host | Issue from the console's Watch section or `aigate-watch proxy-user` (password shown once); disable from the console or `proxy-user-revoke` — effective immediately. Include in the offboarding checklist |
| Watch interception root CA | Private key on the watch host only (`data/ca/root.key.pem`) | `init-ca` refuses to overwrite an existing CA. Rotation = a new CA directory, re-publishing the new root via GPO/Intune, then retiring the old one; leaf certificates are valid 24h, so clients converge on their own |

## Daily and weekly checks

- **Reconcile interceptions with notifications**: audit page (`Audit & Events`) hits should match Teams notifications; dedup windows explain small gaps.
- **Watch `decode_failure`**: a rising share of `audit_logs.scan_result = decode_failure` usually means requests are reaching the gateway in a form the scan cannot evaluate — trace the upstream system that produces such content and correct it, or the monitored path develops blind spots.
- **Watch notification health**: confidential events with `notified = 0` piling up means the webhook is stale — update `AIGATE_NOTIFY_WEBHOOK_URL` and re-test.
- **Disk**: the database grows with every audited request; archive or prune on a schedule that matches your retention policy.
- **Key expiry hygiene**: review API keys approaching expiry ahead of time so teams aren't surprised.

## Monitoring

- `GET /health` on the data plane — liveness probe for your load balancer / uptime monitor.
- Console **Overview** tab — request volume, token usage per user/route, confidential-event counts.
- The admin API (`/api/stats`, JWT-authenticated) can be polled by an internal monitoring job if you prefer metrics collection.

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Admin console returns API errors only (`web/dist not found` in the log) | The process is running from a directory without `web/dist` — set the service working directory to the package/bin folder |
| `401 invalid_key` with a fresh key | Key created for the wrong environment/DB, or key disabled — check **API Keys** |
| `502 upstream_unreachable` | Egress firewall blocking the vendor domain, or the vendor credential missing/expired on that route |
| `403 confidential_blocked` in error, nothing in Teams | Notification webhook not configured (`AIGATE_NOTIFY_WEBHOOK_URL`) or stale |
| One-time admin password lost | The password is generated once at `init` and never stored in recoverable form — contact the maintainer for an admin reset procedure |
| Events recorded as `unverified` | No watermark authentication key configured anywhere (console list empty and `AIGATE_WM_MAC_KEYS` unset) — interception is unaffected; add a key to restore authenticity verification |
| Logs show `AIGATE_WM_MAC_KEYS` startup error | A value in the list is not 64 hex chars — the whole list is rejected by design (fail-fast); fix or remove the variable |
| Certificate warning on a consumer AI site (managed device) | The device has not received the interception root via GPO/Intune yet — complete the rollout; do not bypass the warning |
| Consumer AI site times out from a managed device | The request bypassed the PAC and the firewall blocked it — that denial is the safety net working; fix the PAC delivery |
| Browser keeps asking for proxy credentials (407) | Proxy credential missing, revoked or cleared — reissue from the console's Watch section |
| Voice/realtime features on monitored sites fail | WebSocket upgrades are refused by the watch proxy in this release (they cannot be scanned) — known limitation |
| File/image upload to a monitored site is refused | Uploads to monitored domains are blocked by default — use the approved internal channel |

## Security posture recap

Confidentiality marking intercepts the copy-paste exfiltration path and provides post-hoc attribution. The watch plane (when deployed) extends the same posture to consumer AI web: monitored domains are intercepted and inspected with content retained only on hits, everything else is blind-tunneled without decryption. Both complement — not replace — document encryption, egress firewalling, and BYOD controls; those layers remain yours. Say "interception + attribution + defense in depth", never "100% protection".
