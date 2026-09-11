# Apogee

> Celestial task orchestration and orbital sprint canvas modeled on gravitational physics.

Apogee offers an intuitive, physics-grounded paradigm for project management and goal tracking. Work items are modeled as celestial bodies (Cores, Orbiters, and Moons) moving through orbits and gravitational decay wells.

## Running Apogee

### 1. Webapp Mode (Direct File / Browser)
Launch the standalone offline application directly via:
```bash
./launch-app.sh
```
or open `apogee.html` directly in any modern browser.

### 2. Desktop Development Mode (Tauri)
```bash
npm install
npm run dev      # Launch Vite dev server
npm run desktop  # Launch Tauri desktop application
```

### 3. Production Build
```bash
npm run build           # Vite web bundle
npm run build:desktop   # Native Tauri desktop binary
```

## Repository Structure

```
Apogee/
├── index.html         # Single source of truth for the entire application
├── apogee.html        # Automatically generated standalone build artifact (created via npm run build)
├── launch-app.sh      # Desktop webapp runner helper
├── manifest.json      # PWA application manifest
├── vite.config.js     # Vite configuration
├── package.json       # Project dependencies and npm scripts
├── src/               # Desktop bridge & integration code
├── src-tauri/         # Rust Tauri desktop application configuration & source
├── public/            # Static assets and vendored dependencies
├── docs/              # User documentation and guides
│   ├── USER_GUIDE.md
│   ├── USER_MANUAL.md
│   ├── KEYBINDINGS.md
│   └── reports/       # Strategic and audit reports
└── archive/           # Archived version backups (*.bak files)
```

## Documentation

- [User Guide](docs/USER_GUIDE.md) — Comprehensive user guide and feature walkthrough
- [User Manual](docs/USER_MANUAL.md) — Reference manual
- [Keyboard Shortcuts](docs/KEYBINDINGS.md) — Hotkeys and navigation reference
- [Strategic Reports](docs/reports/) — Architectural audits and market analyses
