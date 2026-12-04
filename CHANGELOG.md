# Changelog

All notable changes to the AIGATE public project page and release pipeline
will be documented in this file. Product binaries are versioned by the
internal build; see [Releases](https://github.com/ascetic168/AIGATE/releases)
for downloadable archives.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Marking coverage extends across document types: alongside images,
  the gateway's marking pipeline now carries the same invisible,
  attributable evidence through plain text, source code, Office
  documents and PDF — so copy-pasted text from marked documents
  (including text copied out of marked PDFs, now with zero visible
  traces in the copy) and whole marked document files are both caught
  at the checkpoint. Product binaries follow the internal 0.1.5 build
  (0.1.5 adds concurrency hardening: WAL-backed database, CPU-bound
  scanning/embedding off the request workers, and cached verification
  keys — same behavior, higher sustained throughput).

- Public project page with product overview and platform availability.
- Release pipeline producing prebuilt binaries for Windows (x64),
  Linux (x64/ARM64, static), and macOS (Intel/Apple Silicon), each release
  accompanied by SHA256 checksums.
- Windows MSI installer (WiX): installs `aigate`, `aigate-scan`, and
  `aigate-mark` into `Program Files\AIGATE\bin`; suitable for silent
  deployment via GPO/Intune (`msiexec /qn`).
- Admin console web frontend (React + Vite) now maintained in this repo and
  built at release time.
- Every release package ships the admin console assets (`web/dist`) next to
  the binaries: archives include them in the package folder, the MSI installs
  them under `Program Files\AIGATE\bin\web\dist`. The console is served when
  `aigate serve` runs with its working directory at the package/bin folder.
- Documentation set under `docs/`: introduction, installation,
  configuration, and maintenance guides, framed around the product's two
  core commitments — confidential content cannot be uploaded to external
  providers through the gateway, and marked documents carry invisible,
  attributable evidence supporting leak tracing and ownership claims.

### Changed

- Documentation describes observable behavior only (inspection, policy
  disposition, notification, attribution). Watermark construction details
  — carriers, encodings, and tag structure — are not disclosed in public
  docs, nor are specific bypass techniques.

### Fixed

- Migrated the release pipeline off the retired `macos-13`/`macos-14` runner
  images: both macOS archives are now built on `macos-15` (Apple Silicon),
  with the Intel build cross-compiled by the Apple toolchain.
