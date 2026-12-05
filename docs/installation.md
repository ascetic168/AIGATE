# Installation

**English** · [繁體中文](zh-TW/installation.md) · [简体中文](zh-CN/installation.md)

This guide takes you from download to a running gateway. For configuration (vendor keys, routes, policies, client onboarding) see [configuration.md](configuration.md); for service registration, backups and upgrades see [maintenance.md](maintenance.md).

## Requirements

| Platform | Archive | Notes |
|---|---|---|
| Windows x64 | `aigate-<ver>-x86_64-pc-windows-msvc.zip` | Windows 10 / Server 2016 or newer |
| Windows x64 (installer) | `aigate-<ver>-x86_64-windows.msi` | MSI, GPO/Intune-ready silent install |
| Linux x64 | `aigate-<ver>-x86_64-unknown-linux-musl.tar.gz` | Static musl build, no runtime dependencies |
| Linux ARM64 | `aigate-<ver>-aarch64-unknown-linux-musl.tar.gz` | Static musl build |
| macOS Intel | `aigate-<ver>-x86_64-apple-darwin.tar.gz` | Unsigned binary |
| macOS Apple Silicon | `aigate-<ver>-aarch64-apple-darwin.tar.gz` | Unsigned binary |

Every package contains the four executables (`aigate`, `aigate-scan`, `aigate-mark`, `aigate-watch`), the admin console assets (`web/dist/`), a build provenance file, and is listed in the release's `SHA256SUMS.txt`.

No runtime prerequisites: Linux builds are fully static; the SQLite database and the web console are handled by the binary itself.

## 1. Download and verify

Download the package for your platform from [Releases](https://github.com/ascetic168/AIGATE/releases), then verify the checksum:

```powershell
# Windows (PowerShell)
Get-FileHash aigate-<ver>-x86_64-pc-windows-msvc.zip -Algorithm SHA256
# Compare against SHA256SUMS.txt from the release page
```

```bash
# Linux / macOS
sha256sum -c --ignore-missing SHA256SUMS.txt   # run inside the download folder
```

## 2. Install

### Option A — archive (all platforms)

Extract the archive; you get a self-contained folder:

```
aigate-<ver>-<target>/
├── aigate            (aigate.exe on Windows)
├── aigate-scan
├── aigate-mark
├── aigate-watch
├── web/dist/         admin console assets — served by `aigate`
└── internal-commit.txt
```

Run `aigate` from inside this folder: the admin console is served from `web/dist` **relative to the working directory**. If you place the binaries elsewhere (e.g. `/usr/local/bin`), keep a copy of `web/dist` at `<working directory>/web/dist` or start the process with its working directory set to the package folder.

### Option B — MSI installer (Windows)

Double-click the MSI, or deploy silently:

```powershell
msiexec /i aigate-<ver>-x86_64-windows.msi /qn
```

The MSI installs `aigate.exe`, `aigate-scan.exe`, `aigate-mark.exe` and `aigate-watch.exe` plus the console assets into `C:\Program Files\AIGATE\bin\web\dist`. It is machine-wide and supports major upgrades; a silent install makes it suitable for GPO / Intune rollout. The MSI does not register a Windows service — see [maintenance.md](maintenance.md#service-registration).

### macOS

Binaries are unsigned. On first launch, right-click → Open, or clear the quarantine attribute:

```bash
xattr -d com.apple.quarantine aigate
```

## 3. Initialize

From the package folder (or `C:\Program Files\AIGATE\bin`):

```bash
# Linux / macOS
./aigate init
# Windows
.\aigate.exe init
```

`init` creates the `data/` directory with:

- `data/aigate.db` — the SQLite database (users, keys, routes, policies, audit and confidential-event logs)
- `data/master.key` — the vault master key (auto-generated; **back this up immediately**, see [maintenance.md](maintenance.md#backup-and-recovery))
- the `admin` account with a **one-time password printed to the console** (shown only this once)
- default routes: `ollama` (internal, confidential `allow`), `openai` / `anthropic` / `azure` (external, confidential `block`)

For a development sandbox with demo data (a test API key and a fake vendor key printed to stdout — never use in production):

```bash
./aigate init --demo
```

## 4. Run

```bash
./aigate serve
```

Two planes start:

| Plane | Default bind | Purpose |
|---|---|---|
| Data plane | `0.0.0.0:8000` | The LLM API proxy your clients connect to |
| Admin plane | `0.0.0.0:8080` | Admin console + admin API (restrict to your admin network via firewall) |

Verify:

- Admin console: <http://localhost:8080> — log in as `admin` with the one-time password from step 3
- Gateway health: <http://localhost:8000/health>

In production, keep the server behind a TLS-terminating reverse proxy (IIS / nginx / Caddy) with a trusted internal CA certificate — see [configuration.md](configuration.md#tls-and-network).

## 5. The watch plane (optional)

`aigate-watch` is the selective TLS-intercepting proxy for consumer AI web (see [introduction.md](introduction.md#the-watch-plane)). It is **optional** and, when deployed, runs on **its own host** — never co-located with the gateway or anything else, because it holds the private interception root CA.

Minimal rollout:

1. **Initialize** on the watch host: `aigate-watch init` (database + default monitored domains) and `aigate-watch init-ca` (generates the interception root CA — ECDSA P-384, valid 10 years; the private key stays on this host with restricted permissions; the command prints the root certificate paths and its SHA-256 fingerprint for rollout verification).
2. **Issue proxy credentials** — one per person: `aigate-watch proxy-user <name> --name "Display Name"` (password shown once). Revoke with `proxy-user-revoke` — effective immediately; wire this into offboarding.
3. **Serve** with a TLS-protected listener: `aigate-watch serve` refuses to start in plaintext mode unless you pass certificates for the proxy listener (`AIGATE_WATCH_TLS_CERT` / `AIGATE_WATCH_TLS_KEY`, signed by your internal CA — never by the interception CA). The proxy listens on `:3128`, an internal API for the gateway's console on `:3129`.
4. **Connect it to the console**: on the gateway host set `AIGATE_WATCH_URL` (e.g. `http://<watch-host>:3129`) and `AIGATE_WATCH_TOKEN` (from `aigate-watch token`) — a **Watch** section appears in the admin console for the domain list, confidential rules, credentials, audit, alerts and evidence.
5. **Roll out to devices**: publish the interception root certificate (`data/ca/root.crt.pem`, or download it from the console) to managed devices via GPO/Intune trusted roots, and distribute a PAC file generated by `aigate-watch pac --proxy watch.company.internal:3128` that routes the monitored domains through the proxy. Back the whole thing up with egress firewall rules that only allow the watch host to reach the monitored domains (and deny UDP/443 to them, so QUIC cannot bypass the proxy).

Client failure modes that are **by design**: a certificate warning on a monitored domain means the device has not received the interception root yet (fix the rollout, don't bypass); a direct-connect timeout means the firewall is doing its job for traffic that skipped the PAC. Desktop/mobile apps that pin certificates cannot connect to monitored domains — direct their users to the managed browser. See [configuration.md](configuration.md#environment-variables) for the environment variables and [maintenance.md](maintenance.md#daily-and-weekly-checks) for retention and daily checks.

## Where next

- [Configuration](configuration.md) — environment variables, vendor keys, routes, connecting your first client
- [Maintenance](maintenance.md) — run as a service, backups, upgrades, daily operations
