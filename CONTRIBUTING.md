# Contributing to Apogee

Thank you for contributing to Apogee! This guide covers local environment setup, repository layout, coding conventions, and running the verification suite.

---

## Prerequisites

1. **Node.js**: v22 LTS or newer (`node -v`) and `npm`
2. **Rust Toolchain**: Stable `1.77+` with `cargo` (`rustc --version`) for desktop builds & native CLI tests
3. **Chromium / Chrome**: Installed locally for headless CDP UI/E2E test suites (override with `CHROME_PATH=/path/to/browser` if needed)
4. **Linux System Libraries** (for Tauri v2 desktop compilation):
   ```bash
   sudo apt-get update && sudo apt-get install -y \
     libwebkit2gtk-4.1-dev build-essential curl wget file \
     libxdo-dev libssl-dev libappindicator3-dev librsvg2-dev patchelf \
     libsoup-3.0-dev libjavascriptcoregtk-4.1-dev
   ```

---

## Getting Started

```bash
git clone https://github.com/Sisstem88/Apogee.git
cd Apogee
npm install
```

### Development Workflows

1. **Web Development Server (Vite)**:
   ```bash
   npm run dev
   # Serves http://localhost:1420 with instant HMR
   ```
2. **Native Desktop Window (Tauri v2)**:
   ```bash
   npm run desktop
   # Launches the frameless native desktop application
   ```
3. **Single-File Offline Bundle (`apps/desktop/apogee.html`)**:
   ```bash
   npm run build
   # Emits apps/desktop/dist/index.html and apps/desktop/apogee.html
   ```
4. **Companion CLI (`apogee`)**:
   ```bash
   npm run cli -- status --file /path/to/workspace.apogee
   ```

---

## Verification & Testing

Always ensure tests pass before opening a pull request:

```bash
# Runs Vite single-file build, Rust cargo tests, and all 10 Node/Chromium suites
npm test

# Rust-only compilation & security boundary tests
npm run test:rust

# CLI integration test suite
npm run test:cli
```

---

## Repository Structure

```text
Apogee/
├── apps/
│   └── desktop/                 # Tauri v2 + Vite desktop & standalone web app
│       ├── index.html
│       ├── vite.config.js       # Single-file offline bundler & Tailwind inliner
│       ├── public/              # PWA manifest, favicon icons & local fonts/Tailwind
│       ├── src/                 # Modular frontend (physics, storage, sync, telemetry, themes, ui)
│       ├── src-tauri/           # Rust Tauri v2 backend & native CLI binary
│       └── test/                # Automated Node & Headless Chromium CDP test suites
├── packages/
│   └── cli/                     # Standalone Node companion CLI (`apogee`) & git hooks
├── site/                        # Static GitHub Pages landing site (`index.html`, `favicon.png`)
├── assets/                      # Brand icons & SVG logos
├── docs/                        # Developer architecture documentation
├── scripts/                     # Local launch helpers (launch-app.sh)
└── .github/workflows/           # CI verification (ci.yml), releases (release.yml) & Pages (pages.yml)
```

---

## Coding Conventions

- **Local-First & Zero Telemetry**: Never add background analytics or unprompted network requests. AI Copilot and GitHub Team Sync must remain strictly opt-in and respect Air-Gapped Offline Mode.
- **No Unsanitised DOM Injection**: Escape all user-authored fields (`escapeHtml`) and sanitise Markdown/URLs (`javascript:`/`data:`/`vbscript:` blocked) before inserting into HTML.
- **Tauri Security Boundaries**: Restrict `.apogee`/`.json` path access (`validate_apogee_path`), URL launches (`validate_external_url`), and store desktop credentials in the OS keyring (`desktop_store_secret`).
- **Adaptive Theming & Accessibility**: Style UI components using `--theme-*` CSS variables and maintain keyboard navigation (`Tab`/`Shift+Tab`, `Alt+[`/`Alt+]`, `Esc` modal closing).
