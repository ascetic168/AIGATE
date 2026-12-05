# AIGATE

![Release](https://img.shields.io/github/v/release/ascetic168/AIGATE)

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md)

**The security checkpoint for enterprise AI traffic — every request authenticated, every confidential document invisibly watermarked, every leak traceable.**

## Why AIGATE

Your team talks to LLM providers all day — through chat UIs, coding agents, and in-house programs. Every one of those conversations can carry confidential documents out of your company, one paste at a time.

AIGATE is the single mandatory gateway between your people (and their AI agents) and every LLM provider, built around two commitments:

1. **Confidential content does not leave through the gateway.** Every outbound request is inspected; content marked as confidential is blocked from reaching external providers. A simple copy-paste of confidential material cannot be uploaded to an external cloud through AIGATE — the attempt stops at the checkpoint, and your security team is notified.
2. **Confidential documents carry invisible evidence.** Marked documents hold a hidden signature that links each copy to its document and its intended recipient. If material leaks through some other channel, that evidence identifies the source document, traces the leak channel and the person, and supports your claim of ownership over the material.

## What you get

- 🔒 **Invisible watermarking for text, documents and images** — watermarked content is undetectable in use: text keeps reading exactly the same, Office documents keep opening exactly the same, images keep looking exactly the same. Yet if a document ever leaks — pasted into a public chatbot, forwarded to a competitor — the watermark identifies the document and the person it was issued to.
- 🛡️ **Leak interception at the gateway** — every outbound request is inspected. Confidential material routed to an external provider is blocked before it leaves; your security team is notified automatically.
- 🔑 **Keys stay with the company** — users never see vendor API keys. AIGATE holds and injects them centrally, and attributes every token of usage to a person.
- 🧭 **One policy, every route** — internal LLMs and external providers coexist behind one endpoint: confidential work flows freely to internal models, while external routes stay clean by policy.
- 🖥️ **Drop-in integration** — existing OpenAI-compatible SDKs, coding agents, and chat frontends connect by changing one URL. No code changes, no new accounts, no client keys.
- 👁️ **Consumer AI web under monitoring (watch plane)** — consumer AI chat sites (ChatGPT, Claude, Gemini web) become a monitored narrow path instead of a blanket block: requests through the watch proxy are inspected with the same confidential-marking detection, hits are blocked with evidence and an alert, non-hit requests leave metadata only, and everything outside the monitored list is blind-tunneled — never decrypted, never stored.
- ⚙️ **Single-package deployment** — one executable ships the full service, with the web admin console assets in the same package (the optional watch-plane proxy ships alongside it). Prebuilt binaries for Windows, Linux (x64 & ARM64), and macOS (Intel & Apple Silicon).

## How it fits together

```mermaid
graph LR
    UI[Web chat] --> AUTH
    AG[Coding agents] --> AUTH
    APP[In-house programs] --> AUTH
    subgraph SG["AIGATE gateway"]
        AUTH[Authenticate] --> INSPECT[Inspect for confidential content]
        INSPECT --> ROUTE[Route by policy]
    end
    ROUTE --> INT[Internal LLM<br/>confidential work flows]
    ROUTE --> EXT[External providers<br/>confidential content blocked]
    SG -. Audit trail & alerts .-> SEC[Security team]
```

## Getting started

1. **Download** the binary for your platform from [Releases](https://github.com/ascetic168/AIGATE/releases).
2. **Initialize** — `aigate init` creates the database, the administrator account, and default routing policies.
3. **Run** — `aigate serve` starts the gateway and the admin console.
4. **Connect** — point any OpenAI-compatible client or agent at the gateway; issue keys from the admin console.

macOS binaries are unsigned: right-click → Open on first launch. Every release includes a `SHA256SUMS.txt` so you can verify downloads.

Full guides live in [docs/](docs/introduction.md): **[Introduction](docs/introduction.md)** · **[Installation](docs/installation.md)** · **[Configuration](docs/configuration.md)** · **[Maintenance](docs/maintenance.md)**.

## Availability

| Platform | Archive |
|---|---|
| Windows x64 | `aigate-<ver>-x86_64-pc-windows-msvc.zip` |
| Windows x64 (installer, GPO/Intune-ready) | `aigate-<ver>-x86_64-windows.msi` |
| Linux x64 (static) | `aigate-<ver>-x86_64-unknown-linux-musl.tar.gz` |
| Linux ARM64 (static) | `aigate-<ver>-aarch64-unknown-linux-musl.tar.gz` |
| macOS Intel | `aigate-<ver>-x86_64-apple-darwin.tar.gz` |
| macOS Apple Silicon | `aigate-<ver>-aarch64-apple-darwin.tar.gz` |

Every archive ships the gateway executable, both CLI tools, the optional watch-plane proxy (`aigate-watch`), and the admin console assets (`web/dist`). Run `aigate serve` from the extracted package folder (MSI: working directory = the bin folder) so the console is served.

## Honest boundaries

Confidentiality marking covers the highest-volume leak path — copying content into other applications and chatbots. The watch plane covers consumer AI web sites on managed devices' browsers; desktop/mobile apps that pin certificates and unmanaged devices (BYOD) are outside its reach by design. It is one layer of a defense-in-depth strategy, alongside document encryption at rest, egress controls, and security policy. Like any control, it has boundaries; AIGATE makes no claim of absolute protection.

## License

AIGATE is proprietary software — all rights reserved, see [LICENSE](LICENSE). The source code of this project is not publicly available; prebuilt binaries are provided for evaluation and licensed deployment. For licensing inquiries, contact the maintainer via GitHub.
