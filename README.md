# AIGATE

![Release](https://img.shields.io/github/v/release/ascetic168/AIGATE)

**The security checkpoint for enterprise AI traffic — every request authenticated, every confidential document invisibly watermarked, every leak traceable.**

## Why AIGATE

Your team talks to LLM providers all day — through chat UIs, coding agents, and in-house programs. Every one of those conversations can carry confidential documents out of your company, one paste at a time.

AIGATE is the single mandatory gateway between your people (and their AI agents) and every LLM provider. All traffic passes through one checkpoint: confidential material is detected on the way out, and your important documents carry an invisible signature on their way into the world.

## What you get

- 🔒 **Invisible watermarking for text and images** — watermarked content is undetectable in use: text keeps reading exactly the same, images keep looking exactly the same. Yet if a document ever leaks — pasted into a public chatbot, forwarded to a competitor — the watermark identifies the document and the person it was issued to.
- 🛡️ **Leak interception at the gateway** — every outbound request is inspected. Confidential material routed to an external provider is blocked before it leaves; your security team is notified automatically.
- 🔑 **Keys stay with the company** — users never see vendor API keys. AIGATE holds and injects them centrally, and attributes every token of usage to a person.
- 🧭 **One policy, every route** — internal LLMs and external providers coexist behind one endpoint: confidential work flows freely to internal models, while external routes stay clean by policy.
- 🖥️ **Drop-in integration** — existing OpenAI-compatible SDKs, coding agents, and chat frontends connect by changing one URL. No code changes, no new accounts, no client keys.
- ⚙️ **Single-package deployment** — one executable ships the full service, with the web admin console assets in the same package. Prebuilt binaries for Windows, Linux (x64 & ARM64), and macOS (Intel & Apple Silicon).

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

Every archive ships the gateway executable, both CLI tools, and the admin console assets (`web/dist`). Run `aigate serve` from the extracted package folder (MSI: working directory = the bin folder) so the console is served.

## Honest boundaries

Invisible watermarking covers the highest-volume leak path — copying content into other applications and chatbots. It is one layer of a defense-in-depth strategy, alongside document encryption at rest, egress controls, and security policy. No watermark survives every transformation: retyping, OCR, or aggressive recompression can defeat it.

## License

AIGATE is proprietary software — all rights reserved, see [LICENSE](LICENSE). The source code of this project is not publicly available; prebuilt binaries are provided for evaluation and licensed deployment. For licensing inquiries, contact the maintainer via GitHub.
