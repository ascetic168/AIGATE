# Introduction

AIGATE is the security checkpoint for enterprise AI traffic: a single, mandatory gateway between your people (and their AI agents) and every LLM provider. Every request is authenticated, every outbound payload is inspected for confidential material, and your important documents can carry an invisible, traceable watermark before they ever leave the building.

## The problem

Your team talks to LLM providers all day — through chat UIs, coding agents, and in-house programs. Each of those conversations is a potential exfiltration channel: a paste of a source file, a SOP, a customer list. Meanwhile, every developer and every service ends up holding its own copy of the vendor API keys, and nobody can say who spent which tokens on what.

AIGATE collapses all of that into one controlled doorway.

## How it works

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

**Authentication.** Users and programs authenticate with `aig_` API keys issued by your administrators. Vendor API keys never leave the gateway: they are stored encrypted (AES-256-GCM) in the vault and injected server-side into upstream requests. Usage is attributed to the person behind the key.

**Confidentiality inspection.** Outbound payloads are scanned for the invisible watermarks your marking program embeds in confidential documents:

- *Text carrier* — zero-width characters woven into the text (4 code points, 2 bits each, protected by Reed–Solomon error correction). The text reads and renders exactly the same.
- *Image carrier* — PNG metadata plus least-significant-bit pixel encoding, so the watermark survives lossless re-encoding such as clipboard copy → paste.

Inspection covers plain text and JSON bodies, multipart forms, inline vision images (OpenAI data URIs, Anthropic base64), and raw PNG request bodies.

**Policy-based disposition.** Each route carries a confidentiality policy: `allow`, `strip`, `block`, or `log_only`. The default posture is exactly what you want: internal LLMs (Ollama, vLLM) accept confidential work freely, external providers (OpenAI, Anthropic, Azure) stay clean — hits there are blocked, logged as forensic events, and pushed to your security team (e.g. a Teams webhook, deduplicated per 5 minutes).

**Watermark tooling.** Two companion CLIs close the loop with your document marking program:

- `aigate-mark` embeds the dual-carrier watermark into a PNG (`--doc-id`, `--accessor-id`), with MAC anti-forgery tags.
- `aigate-scan` detects and decodes watermarks in text files and PNGs — no key needed for detection; with a MAC key configured it also verifies authenticity.

The gateway verifies the MAC tag (`mac24`) on every watermark it finds, using keys managed live in the admin console (database keychain, rotation without restart) with an optional environment-variable fallback.

## What's in the box

| Component | Purpose |
|---|---|
| `aigate` | The gateway: data plane (:8000) + admin plane (:8080) + the web admin console, in one executable |
| `aigate-scan` | Watermark detection / decoding CLI (text and PNG auto-detected) |
| `aigate-mark` | Watermark embedding CLI for confidential PNGs |
| `web/dist` | The admin console assets (React SPA), served by `aigate` — shipped in every package |

The admin console provides: usage overview, API key management, user management, route and policy editing, vendor credential vault, watermark MAC key rotation, and the audit/confidential-event log. Access is role-based.

## Honest boundaries

Invisible watermarking covers the highest-volume leak path — copying content into other applications and chatbots. It is one layer of a defense-in-depth strategy, alongside document encryption at rest, egress controls, and security policy. No watermark survives every transformation: retyping, OCR, or aggressive recompression (e.g. re-saving images as lossy JPEG) can defeat it. AIGATE does not claim 100% protection; it claims detection, interception, and attribution for the paths that matter most.

## Where next

- [Installation](installation.md) — download, verify, and run the gateway
- [Configuration](configuration.md) — environment variables, first-time setup, connecting clients
- [Maintenance](maintenance.md) — service registration, backups, upgrades, day-to-day operations

## License

AIGATE is proprietary software — all rights reserved, see [LICENSE](../LICENSE). Prebuilt binaries are provided for evaluation and licensed deployment; the source code is not publicly available. For licensing inquiries, contact the maintainer via GitHub.
