# Changelog

All notable changes to **Apogee** are documented in this file.

The format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] — 2026-11-29

### Added
- **Desktop & CLI Parity**: File associations for `.apogee` workspaces, single-instance file-open forwarding (including macOS `RunEvent::Opened`), native companion CLI (`apogee status`, `add`, `focus`, `done`, `hook install`, `hook parse`), and atomic disk writes across both the Rust host and Node CLI.
- **Native Desktop Exports**: Routed Chart PNG, CSV, JSON backup, and Obsidian Markdown ZIP exports through native OS save dialogues when running inside Tauri WebViews.
- **Core Accretion & Orbital Workflows**: Concentric iteration rings across 4 selectable Core completion styles (`solar`, `pulsar`, `dyson`, `hybrid`), orbit collapse, orbital auto-clustering (`Alt+C`), solo Core focus isolation (`Shift+1/2/3`, `Shift+B`), and Canvas Lock (`Alt+L`).
- **Workspace & UX Overhaul**: Parallax-inspired top navigation bar, unified telemetry/control split hub, Space Grotesk & Inter offline typography, Option B orbital brand icons, Theme Studio (`colors.toml` custom theme import), and in-app workspace creation modal.
- **Sync & Verification**: Deterministic canonical JSON sorting, field-level 3-way Git merge engine with `.sync-bak` snapshots, GitHub OAuth/PAT team sync queue, and 10 automated Node + headless Chromium CDP test suites alongside Rust unit tests.
- **Governance, Site & Licensing**: Added GNU GPLv3 (`LICENSE`), `SECURITY.md`, `CONTRIBUTING.md`, `docs/ARCHITECTURE.md`, `site/` landing page for `Sisstem88/Apogee`, and workspace monorepo packaging (`apps/desktop`, `packages/cli`).

### Fixed
- Prevented Tauri v2 CSP nonce injection from blocking inline Tailwind styles and button handlers inside WebKitGTK.
- Escaped task/core IDs and OEi metrics across remaining UI renderers, sanitised TOML border colours, hardened YAML export escaping, restricted spec links to `http`/`https`/`#`, added secret redaction, fixed `isInspectorDirty()` task checks, resolved post-conflict GitHub sync loops, and enforced offline-mode AI checks.
- Resolved path-traversal, Windows `USERPROFILE`/`APPDATA` resolution, internal secrets file isolation, XSS/CSV injection hardening, click latency, SVG render-loop throttling, and multi-workspace isolation edge cases (`BUG-01`–`BUG-15`).
- Prevented headless CI runs from selecting Ubuntu's `chromium-browser` snap shim ahead of native Chrome, upgraded CI/release runners to Node.js 22 LTS, fixed deterministic CDP startup waits, and co-ordinated release draft creation across OS runners.

---

## [1.0.0] — 2026-09-11

### Added
- Initial public Tauri desktop release (`v1.0.0`) with spatial orbital task canvas, Core milestones, dependencies, moons checklists, Sprint Telemetry, Executive Briefing, Archive Vault, offline local storage + IndexedDB persistence, and cross-platform `.dmg`, `.deb`, `.AppImage`, `.rpm`, `.msi`, and `.exe` installers.
