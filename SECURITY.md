# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `1.1.x` | Yes |
| `< 1.1.0` | No (please upgrade to the latest release) |

---

## Security Model Overview

Apogee runs locally with no telemetry or mandatory cloud backend:

- **Offline Execution**: All application assets, UI libraries, and fonts are bundled directly inside the desktop app and `apogee.html`.
- **Workspace File Guardrails**: Tauri IPC file commands validate `.apogee`, `.json`, and approved export extensions, reject `..` path traversal, and isolate Apogee's internal configuration and credential files.
- **Credential Storage**: GitHub OAuth tokens and Gemini API keys are stored in the operating system keyring (`secret-tool` on Linux, Keychain on macOS) when available, with restricted `0600` fallback storage on Unix systems.
- **Air-Gapped Mode**: Optional GitHub Team Sync and Gemini Copilot integrations are strictly opt-in and respect the in-app **Offline Mode** switch.

---

## Reporting a Vulnerability

If you discover a security issue in Apogee (such as path traversal, XSS in spec/markdown rendering, insecure token handling, or IPC bypasses):

1. **Do not open a public GitHub issue** with exploit details before a fix is available.
2. Report privately via [GitHub Security Advisories](https://github.com/Sisstem88/Apogee/security/advisories/new) on `Sisstem88/Apogee`.
3. Include the affected component, reproduction steps or proof of concept, and potential impact.

We aim to acknowledge reports within 72 hours and coordinate a fix and release advisory promptly.
