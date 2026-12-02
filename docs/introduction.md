# Introduction

AIGATE is the security checkpoint for enterprise AI traffic: a single, mandatory gateway between your people (and their AI agents) and every LLM provider. Every request is authenticated, every outbound payload is inspected for confidential material, and your important documents can carry an invisible, traceable watermark before they ever leave the building.

## The problem

Your team talks to LLM providers all day — through chat UIs, coding agents, and in-house programs. Each of those conversations is a potential exfiltration channel: a paste of a source file, a SOP, a customer list. Meanwhile, every developer and every service ends up holding its own copy of the vendor API keys, and nobody can say who spent which tokens on what.

AIGATE collapses all of that into one controlled doorway.

## Two commitments

1. **Interception — marked content does not leave through AIGATE.** Every outbound request is inspected for confidentiality markings. Content marked as confidential cannot be uploaded to an external provider through the gateway: a simple copy-and-paste into a chatbot, agent, or prompt stops at the checkpoint, the request is blocked, and your security team is notified of the attempt.
2. **Evidence — marked documents are traceable and provable.** Documents processed by your marking program carry an invisible watermark that binds each copy to its source document and its intended recipient. If material leaks through some other channel, the watermark identifies the document, traces the leak channel and the person involved, and provides evidence of your ownership of the material.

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

**Confidentiality inspection.** Every outbound payload is inspected for confidentiality markings — invisible signatures that your organization applies to confidential documents with the companion `aigate-mark` tool. Inspection covers the whole request: message text, structured payloads, file uploads, and inline images, regardless of client type.

When an inspection finds marked content, the gateway verifies the authenticity of the marking (using authentication keys managed in the admin console) and then applies the route's policy.

**Policy-based disposition.** Each route carries a confidentiality policy: `allow`, `strip`, `block`, or `log_only`. The default posture is exactly what you want: internal LLMs (Ollama, vLLM) accept confidential work freely, external providers (OpenAI, Anthropic, Azure) stay clean — hits there are blocked, logged as forensic events, and pushed to your security team (e.g. a Teams webhook, deduplicated per 5 minutes).

**Marking tooling.** Two companion CLIs close the loop with your document marking program:

- `aigate-mark` gives a confidential PNG an invisible, attributable signature: the document and its intended recipient are bound into the marking.
- `aigate-scan` examines a text file or PNG and reports whether it carries such a marking, and whose.

## What's in the box

| Component | Purpose |
|---|---|
| `aigate` | The gateway: data plane (:8000) + admin plane (:8080) + the web admin console, in one executable |
| `aigate-scan` | CLI that checks text files and PNGs for confidentiality markings |
| `aigate-mark` | CLI that marks confidential PNGs with an attributable signature |
| `web/dist` | The admin console assets (React SPA), served by `aigate` — shipped in every package |

The admin console provides: usage overview, API key management, user management, route and policy editing, vendor credential vault, watermark authentication key rotation, and the audit/confidential-event log. Access is role-based.

## Honest boundaries

Confidentiality marking covers the highest-volume leak path — copying content into other applications and chatbots. It is one layer of a defense-in-depth strategy, alongside document encryption at rest, egress controls, and security policy. Like every control, it has boundaries; AIGATE makes no claim of absolute protection, and this documentation deliberately does not discuss techniques that could weaken it — such assessments belong in your own security review.

## Where next

- [Installation](installation.md) — download, verify, and run the gateway
- [Configuration](configuration.md) — environment variables, first-time setup, connecting clients
- [Maintenance](maintenance.md) — service registration, backups, upgrades, day-to-day operations

## License

AIGATE is proprietary software — all rights reserved, see [LICENSE](../LICENSE). Prebuilt binaries are provided for evaluation and licensed deployment; the source code is not publicly available. For licensing inquiries, contact the maintainer via GitHub.
