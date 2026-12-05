# Changelog

All notable changes to the AIGATE public project page and release pipeline
will be documented in this file. Product binaries are versioned by the
internal build; see [Releases](https://github.com/ascetic168/AIGATE/releases)
for downloadable archives.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- **Documentation in three languages — English, Traditional Chinese
  (zh-TW), and Simplified Chinese (zh-CN).** Language switchers on the
  README (`README.zh-TW.md`, `README.zh-CN.md`) and on every guide; the
  four guides under `docs/` now have full counterparts in `docs/zh-TW/`
  and `docs/zh-CN/`, with translated headings/anchors and cross-links
  kept working. Terminology follows Microsoft zh-TW/zh-CN conventions
  (credential → 認證／凭据, certificate → 憑證／证书, watermark →
  浮水印／水印); commands, code samples, environment variables and file
  names are kept verbatim.

### Fixed

- Three in-document links pointed at nonexistent anchors
  (`configuration.md#watch-plane`, `maintenance.md#the-watch-plane`,
  `installation.md#the-watch-plane-optional`); retargeted to the actual
  headings (Environment variables, Daily and weekly checks, "5. The
  watch plane (optional)").
- Sanitized mechanism wording that had leaked into public materials:
  the watch-plane documentation no longer names the scan carrier in
  any language, the daily-checks guide no longer spells out a
  scan-bypass recipe, and the admin console no longer displays the
  signature scheme name or internal contract references on the
  Watermark Keys page. Public materials describe observable behavior
  only.

## [0.2.0] - 2026-12-04

### Added

- **Watch plane (`aigate-watch`) — consumer AI web under monitoring.**
  Consumer AI chat sites (ChatGPT, Claude, Gemini web) were previously
  blocked outright at the egress firewall. The watch plane turns them into
  a monitored narrow path: a selective TLS-intercepting proxy deployed on
  its own host that terminates the browser's TLS for monitored domains
  with certificates issued by a private interception root CA, opens a
  real, verified TLS connection to the provider, and inspects the request
  content with the same confidential-marking detection as the gateway —
  a hit is blocked, retained as evidence, and pushed to your security
  team; requests without hits leave only metadata (time, person, domain,
  size), never content. Unmonitored traffic is blind-tunneled: the proxy
  never decrypts or inspects it. Per-user proxy credentials attribute
  every connection (and a credential used from multiple machines at once
  raises a sharing alert); list, rule and credential changes are managed
  from a new Watch section in the admin console and take effect within
  30 seconds. The package now ships the `aigate-watch` executable
  (deploy it on its own host per the docs); the MSI installs it
  alongside the other tools, and the docs gained a watch-plane section
  covering the interception root CA, PAC and firewall rollout and the
  client failure modes (certificate warnings and direct-connect timeouts
  on monitored domains are by design). See
  [introduction](docs/introduction.md#the-watch-plane) and
  [installation](docs/installation.md#the-watch-plane-optional).

- Marking coverage extends across document types: alongside images,
  the gateway's marking pipeline now carries the same invisible,
  attributable evidence through plain text, source code, Office
  documents and PDF — so copy-pasted text from marked documents
  (including text copied out of marked PDFs, now with zero visible
  traces in the copy) and whole marked document files are both caught
  at the checkpoint. Present since the internal 0.1.5 build (which also
  added concurrency hardening: WAL-backed database, CPU-bound
  scanning/marking off the request workers, and cached verification
  keys — same behavior, higher sustained throughput); documented here
  from 0.2.0.

- Public project page with product overview and platform availability.
- Release pipeline producing prebuilt binaries for Windows (x64),
  Linux (x64/ARM64, static), and macOS (Intel/Apple Silicon), each release
  accompanied by SHA256 checksums.
- Windows MSI installer (WiX): installs `aigate`, `aigate-scan`,
  `aigate-mark`, and (since 0.2.0) `aigate-watch` into
  `Program Files\AIGATE\bin`; suitable for silent deployment via
  GPO/Intune (`msiexec /qn`).
- Admin console web frontend (React + Vite) now maintained in this repo and
  built at release time.
- Every release package ships the admin console assets (`web/dist`) next to
  the binaries: archives include them in the package folder, the MSI installs
  them under `Program Files\AIGATE\bin\web\dist`. The console is served when
  `aigate serve` runs with its working directory at the package/bin folder.
- Documentation set under `docs/`: introduction, installation,
  configuration, and maintenance guides, framed around the product's core
  commitments — confidential content cannot be uploaded to external
  providers through the gateway, marked documents carry invisible,
  attributable evidence supporting leak tracing and ownership claims, and
  (since 0.2.0) consumer AI web usage is watched without surrendering
  content.

### Changed

- Documentation describes observable behavior only (inspection, policy
  disposition, notification, attribution). Watermark construction details
  — carriers, encodings, and tag structure — are not disclosed in public
  docs, nor are specific bypass techniques.

### Fixed

- Migrated the release pipeline off the retired `macos-13`/`macos-14` runner
  images: both macOS archives are now built on `macos-15` (Apple Silicon),
  with the Intel build cross-compiled by the Apple toolchain.
