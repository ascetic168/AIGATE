# Installation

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

Every package contains the three executables (`aigate`, `aigate-scan`, `aigate-mark`), the admin console assets (`web/dist/`), a build provenance file, and is listed in the release's `SHA256SUMS.txt`.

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
├── web/dist/         admin console assets — served by `aigate`
└── internal-commit.txt
```

Run `aigate` from inside this folder: the admin console is served from `web/dist` **relative to the working directory**. If you place the binaries elsewhere (e.g. `/usr/local/bin`), keep a copy of `web/dist` at `<working directory>/web/dist` or start the process with its working directory set to the package folder.

### Option B — MSI installer (Windows)

Double-click the MSI, or deploy silently:

```powershell
msiexec /i aigate-<ver>-x86_64-windows.msi /qn
```

The MSI installs `aigate.exe`, `aigate-scan.exe` and `aigate-mark.exe` plus the console assets into `C:\Program Files\AIGATE\bin\web\dist`. It is machine-wide and supports major upgrades; a silent install makes it suitable for GPO / Intune rollout. The MSI does not register a Windows service — see [maintenance.md](maintenance.md#service-registration).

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

## Where next

- [Configuration](configuration.md) — environment variables, vendor keys, routes, connecting your first client
- [Maintenance](maintenance.md) — run as a service, backups, upgrades, daily operations
