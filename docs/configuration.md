# Configuration

**English** · [繁體中文](zh-TW/configuration.md) · [简体中文](zh-CN/configuration.md)

AIGATE has no configuration file to edit: static settings come from environment variables (a `.env` file in the working directory is loaded automatically), and everything that changes over time — vendor keys, routes, policies, users, API keys, watermark keys — is managed as data through the admin console.

## Environment variables

Set them in the service environment or in a `.env` file in the working directory.

| Variable | Default | Description |
|---|---|---|
| `AIGATE_DB_URL` | `sqlite://data/aigate.db?mode=rwc` | Database connection. External MariaDB/PostgreSQL can be used with a rebuilt binary (sqlx feature). |
| `AIGATE_DATA_BIND` | `0.0.0.0:8000` | Data plane (LLM proxy) bind address |
| `AIGATE_ADMIN_BIND` | `0.0.0.0:8080` | Admin plane (console + API) bind address |
| `AIGATE_MASTER_KEY` | reads `data/master.key` | Vault master key (64 hex chars). Set via env for scheduled/service startup; see [maintenance.md](maintenance.md#key-lifecycle). |
| `AIGATE_NOTIFY_WEBHOOK_URL` | — | Confidential-event notification webhook (Teams incoming webhook). Events are deduplicated per 5 minutes. |
| `AIGATE_PUBLIC_BASE` | `http://localhost:8000` | Base URL clients should use; appears in the API-key onboarding instructions shown in the console. Set to `https://aigate.company.internal` in production. |
| `AIGATE_WM_MAC_KEYS` | — | Watermark authentication keys as an environment fallback for the admin console's Watermark Keys page; comma-separated 64-hex values. Keys from both sources are checked together. |
| `AIGATE_WATCH_URL` | — | Watch-plane internal API base (e.g. `http://watch-host:3129`). Set together with `AIGATE_WATCH_TOKEN` to make the console's **Watch** section appear; leave both unset if you do not deploy the watch plane. |
| `AIGATE_WATCH_TOKEN` | — | Watch service token (`agw_…`, shown once by `aigate-watch token`). The gateway presents it to the watch internal API; revocation on the watch host takes effect immediately. |
| `RUST_LOG` | `info` | Log filter (tracing `EnvFilter`), e.g. `debug` or `aigate=debug` |

The watch host's own `aigate-watch` process has its own `AIGATE_WATCH_*` set (database, binds, listener certificates, interception CA directory, watermark verification keys, alert webhook, scan size limit) — see [installation.md](installation.md#5-the-watch-plane-optional).

## First-time setup

Log in to the admin console (`http://localhost:8080`, or your production URL) as `admin` with the one-time password printed by `aigate init`, then walk through the tabs in order. Tab visibility follows the signed-in user's role.

### 1. Credentials — store vendor API keys

Add the real provider keys (OpenAI, Anthropic, Azure …) under **Credentials**. Keys are encrypted with AES-256-GCM under the vault master key before they touch the database; the console only ever shows a short hint. Users never see these keys — the gateway injects them into upstream requests server-side.

### 2. Routes — endpoints and policies

Four routes are seeded by default:

| Route | Kind | Upstream | Confidential policy |
|---|---|---|---|
| `ollama` | internal | `http://localhost:11434` | `allow` |
| `openai` | external | `https://api.openai.com` | `block` |
| `anthropic` | external | `https://api.anthropic.com` | `block` |
| `azure` | external | placeholder — **edit to your resource URL** | `block` |

Adjust base URLs to your reality (Azure in particular) and set each route's confidentiality policy:

| Policy | Behavior on watermark hit |
|---|---|
| `allow` | Forward (intended for internal LLMs) |
| `strip` | Forward with the watermarked content removed/neutralized |
| `block` | Reject the request with `403 confidential_blocked`, raise a security event |
| `log_only` | Forward, but record the event |

External routes stay `block`; internal routes `allow`. Events always land in the audit log and (if configured) trigger a Teams notification.

### 3. Users — your people

Create user accounts (department users, security staff). Roles control console capabilities: `admin` (full), `security_admin` (vault, policy, audit, confidential-event override), and regular users (self-service API keys).

### 4. API Keys — client credentials

Issue `aig_` keys per user or service account: set `allowed_routes` (e.g. `["*"]` for admins, `["openai"]` for a specific team), an expiry date, and a client type. The console shows a ready-to-paste onboarding snippet built from `AIGATE_PUBLIC_BASE`.

### 5. Watermark Keys — marking authentication

Issue watermark authentication keys on the **Watermark Keys** page. Keys take effect immediately — no restart. The newest key is the one `aigate-mark` applies to new markings; older keys stay listed so previously marked documents keep verifying during rotation. If you distribute `aigate-mark` to the marking team, hand over the key value once (it is shown a single time at creation). With no keys configured anywhere, gateway events are recorded as `unverified` — interception still works, the evidentiary value of an event is just weaker.

### 6. Watch — consumer AI web monitoring

Visible once the gateway is connected to a watch host (`AIGATE_WATCH_URL` + `AIGATE_WATCH_TOKEN`). The section shows the interception root CA fingerprint and listener status, and manages:

- **Monitored domains** — the list of consumer AI web domains the proxy intercepts (seeded with ChatGPT, Claude and Gemini web). Adding, disabling (a disabled domain refuses connections rather than silently becoming an unmonitored tunnel) or removing a domain takes effect within 30 seconds; remember to keep the egress firewall in sync with the list.
- **Confidential rules** — keyword and regex rules evaluated on request content to monitored domains. A hit blocks the request, stores evidence and alerts, exactly like a gateway watermark hit.
- **Proxy credentials** — issue one per person (the password is shown once); disabling is immediate and belongs in your offboarding checklist. The watch host raises an alert when one credential is used from several machines at once.
- **Audit / Evidence / Alerts** — the watch audit table records metadata only (time, credential, source IP, domain, sizes); the evidence list holds just the hits, and the request content behind a row is fetched from the watch host only when you open it.

Permissions follow the console roles: reading the section needs `watch:read`, changing anything needs `watch:manage` (admins have both).

## Connecting clients

The data plane is a transparent authenticated proxy: the route name is the first path segment, everything after it is forwarded to the route's upstream.

```text
https://<gateway>/<route>/<upstream-path>
```

**OpenAI-compatible programs and SDKs** — change one URL:

```python
client = OpenAI(
    base_url="https://aigate.company.internal/openai/v1",
    api_key="aig_...",        # issued by the admin console, not the vendor
)
```

**Coding agents (Claude Code, etc.)**:

```powershell
setx ANTHROPIC_BASE_URL "https://aigate.company.internal/anthropic"
setx ANTHROPIC_AUTH_TOKEN "aig_..."
```

**Web chat for everyone else** — point an internally hosted Open-WebUI-style chat frontend at the gateway with a service-account key. End users never touch an API key; every message still passes the gateway scan.

### Verifying the chain

```bash
curl https://aigate.company.internal/openai/v1/chat/completions \
  -H "Authorization: Bearer aig_..." \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o","messages":[{"role":"user","content":"ping"}]}'
```

Every failure mode has a distinct, meaningful response:

| Response | Meaning |
|---|---|
| `401 invalid_key` | Key missing or invalid |
| `403 key_expired` / `key_disabled` | Key expired or revoked |
| `403 route_forbidden` | Key's `allowed_routes` does not include this route |
| `403 confidential_blocked` | Confidential watermark hit — request blocked, security notified |
| `413` | Request body over the route's `max_body_mb` limit |
| `502 upstream_unreachable` | Upstream provider unreachable (check firewall / vendor key) |

## TLS and network

- **TLS**: terminate at a reverse proxy (IIS / nginx / Caddy) in front of `127.0.0.1:8000`/`:8080`, with a server certificate from your internal CA and the CA root distributed to domain machines via GPO. The gateway itself serves plain HTTP.
- **Admin plane ACL**: firewall `:8080` to the admin network segment only.
- **Egress allowlist**: restrict outbound HTTPS from the gateway server to the LLM provider domains your routes actually use — this closes the bypass route of clients going straight to providers. Keep the gateway server's outbound IP fixed so the allowlist stays tight.
