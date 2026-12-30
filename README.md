# Tool Commander

> **[English](README.md)** · [Deutsch](README-de.md) · [Français](README-fr.md) · [Español](README-es.md) · [Polski](README-pl.md) · [Русский](README-ru.md)

**Tool Commander** is a native desktop and system-tray toolbox — inspired by the [JetBrains Toolbox App](https://www.jetbrains.com/toolbox-app/) — for discovering, installing, updating, rolling back, and launching the Commander / Krocon suite of desktop applications and local projects from one place.

Built with **Tauri 2 (Rust, Edition 2024)**, **Angular 22 (zoneless Signals & Standalone `OnPush`)**, and **SQLite**.

<p align="center">
  <img src="docs/screenshots/tools-dark.png" alt="Tool Commander — Tools view in dark mode" width="880" />
</p>

<details>
<summary>More screenshots (Light mode, Tray Popover &amp; Projects Hub)</summary>

<p align="center">
  <img src="docs/screenshots/tools-light.png" alt="Tool Commander — Tools view in light mode" width="820" />
</p>

<p align="center">
  <img src="docs/screenshots/popover-dark.png" alt="Tool Commander — Compact System Tray Popover (440x680)" width="360" />
  <img src="docs/screenshots/projects-dark.png" alt="Tool Commander — Projects Hub with Git branches" width="520" />
</p>

</details>

---

## Included Applications

Tool Commander ships with a curated catalog of all 13 Commander / Krocon desktop applications (plus 4 optional Dev Commander companion apps) and lets you add any custom GitHub-based desktop app at runtime:

| Application              | Repository                                                                            | Category       | Highlights                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Dev Commander**        | [`krocon/dev-commander`](https://github.com/krocon/dev-commander)                     | IDE & Code     | Cross-platform IDE + 4 companion apps (`Super-Editor`, `File-Compare`, `Git-Browser`, `Shell Console`) and `dc` CLI |
| **Log Commander**        | [`krocon/log-commander`](https://github.com/krocon/log-commander)                     | Diagnostics    | Live log viewer with filter pipelines & MCP sidecar                                                                 |
| **Schema Commander**     | [`krocon/schema-commander`](https://github.com/krocon/schema-commander)               | Databases      | Modern SQL client (`SHA256SUMS.txt` verified releases)                                                              |
| **Color Commander**      | [`krocon/color-commander`](https://github.com/krocon/color-commander)                 | Design         | Color, palette & WCAG contrast studio                                                                               |
| **Screenshot Commander** | [`krocon/screenshot-commander`](https://github.com/krocon/screenshot-commander)       | Design         | Fast screenshot & markup helper with text, highlights, arrows & freehand lines                                      |
| **AppIconic**            | [`krocon/app-iconic`](https://github.com/krocon/app-iconic)                           | Design         | Multi-layer Apple `.icon` composer (supports local Dev-Workspace mode)                                              |
| **Network Commander**    | [`krocon/network-commander`](https://github.com/krocon/network-commander)             | Network        | LAN scanner, speedtest & packet analyzer                                                                            |
| **Files and Folders**    | [`krocon/files-and-folders-tauri`](https://github.com/krocon/files-and-folders-tauri) | Files & Editor | Dual-pane file manager (FnF) with keyboard focus                                                                    |
| **Editlicious**          | [`krocon/editlicious`](https://github.com/krocon/editlicious)                         | Files & Editor | Minimalist text editor built for multi-gigabyte files                                                               |
| **Task Commander**       | [`krocon/task-commander`](https://github.com/krocon/task-commander)                   | Diagnostics    | Real-time CPU, GPU, RAM, storage, network & process monitor with 17 themes                                          |
| **Comic Commander**      | [`krocon/comic-commander-tauri`](https://github.com/krocon/comic-commander-tauri)     | Media          | Comic browser with cover grid, shelf & built-in reader (CBZ, CBR, CB7, CBT, PDF)                                    |
| **FLAC Commander**       | [`krocon/flac-commander`](https://github.com/krocon/flac-commander)                   | Media          | Music player with 47 skins, gapless playback & native audio engine                                                  |
| **Photo Commander**      | [`krocon/photo-commander`](https://github.com/krocon/photo-commander)                 | Media          | Fast, read-only photo viewer with RAW/HEIC support, camera data & histogram                                         |

---

## Key Features

- **System Tray & Dual Window Modes:** Runs unobtrusively in your menu bar / system tray with a quick-launch menu. Switch effortlessly between the compact **Popover (`460×680`)** and the full **Desktop Window (`1000×700`)**, with optional autostart and a configurable global shortcut.
- **OS Discovery & Live Running Indicators:** Automatically detects locally installed apps (`/Applications`, `~/Applications`, Windows `%LOCALAPPDATA%` / Program Files, Linux `.AppImage` / PATH) and displays live running status without polling when hidden.
- **GitHub Releases Feed & Safe Release Notes:** ETag-cached (`304 Not Modified`) release checking with optional GitHub Personal Access Token stored strictly in the OS keychain (`5,000 req/h`). Release notes are parsed into a safe Markdown AST in Rust — zero `innerHTML`, zero XSS.
- **Verified Download Queue & Cross-Platform Installer:** Concurrent streaming downloads with live speed/ETA, strict HTTPS host allowlist, and automatic `SHA256SUMS.txt` verification. Supports macOS (`.app.tar.gz`, `.app.zip`, `.dmg`), Windows (NSIS / MSI), and Linux (`.AppImage` + `.desktop`).
- **One-Click Update All, Side-by-Side Versions & Rollback:** Keep previous versions for instant one-click rollback, install multiple versions side by side, and safely refuse overwriting apps that are currently running.
- **Projects Hub:** Aggregates recent workspaces and sessions from `dev-commander`, `editlicious`, `app-iconic`, and `files-and-folders`, plus pure-filesystem Git repository scanning with live branch pills, pinning, and _"Open with…"_ selection.
- **Shell-Scripts, `dc` CLI & Dev-Workspace Mode:** Generates safe `PATH` launcher wrappers (protecting foreign files via ownership markers), installs the `dc` CLI binary, and connects local source checkouts (`DEV` badge, Git branch, local version & local build launcher).
- **Background Auto-Updates, Storage Manager & Custom Apps:** Quiet scheduled checks with native OS notifications, per-tool release channels (`Stable` / `Pre-release`), custom launch arguments & validated environment variables, one-click cache/rollback cleanup, and a _"Detect from GitHub"_ wizard for custom apps.
- **Self-Update, Redacted Diagnostics & Config Backup:** Checks `krocon/tool-commander` for updates, produces secret-redacted Markdown diagnostics reports, and exports/imports configuration backups transactionally without secrets.
- **Full 6-Language Localization:** Supports English, German, French, Spanish, Polish, and Russian (plus automatic system language detection) across the UI, native system tray menu, OS notifications, app catalog, documentation, and website.

---

## Keyboard Shortcuts

| Shortcut                       | Action                                       |
| ------------------------------ | -------------------------------------------- |
| `Cmd/Ctrl + K`                 | Focus search bar                             |
| `Cmd/Ctrl + 1 / 2 / 3`         | Switch between Tools, Projects, and Activity |
| `Cmd/Ctrl + ,`                 | Open Settings                                |
| `Arrow Up / Down`              | Navigate tool list                           |
| `Enter`                        | Open / launch selected item                  |
| `Escape`                       | Close dialog or hide tray popover            |
| Global shortcut (configurable) | Toggle Tool Commander window from anywhere   |

---

## Installation

Download the latest release package for your platform from [GitHub Releases](https://github.com/krocon/tool-commander/releases/latest) and verify its checksum against `SHA256SUMS.txt`:

- **macOS (Apple Silicon & Intel):** `.dmg` or `.app.tar.gz`
- **Windows (x64):** `-setup.exe` (NSIS) or `.msi`
- **Linux (x64):** `.AppImage`, `.deb`, or `.rpm`

> **Code-signing notice:** The macOS app is signed with an Apple Developer ID and notarized by Apple, so it opens like any other app. The Windows installers are not signed yet: Windows users should select **More info → Run anyway** in SmartScreen.

---

## Development

### Prerequisites

- **Node.js 24+** & **pnpm 10+**
- **Rust stable** (Edition 2024) + platform Tauri 2 prerequisites (Xcode CLT on macOS; WebView2 on Windows; `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `libxdo-dev`, `libssl-dev` on Linux)

### Common Commands

```bash
pnpm install              # Install frontend dependencies
pnpm tauri:dev            # Start Tool Commander in desktop dev mode
pnpm check                # Run full gate: Prettier, ESLint, WCAG contrast, Vitest, ng build, rustfmt, clippy, cargo test
pnpm e2e                  # Run Playwright E2E suite (6 scenarios, Popover & Window, Dark & Light)
pnpm versions:check       # Verify package.json and Cargo.toml versions match
pnpm licenses:report      # Regenerate THIRD-PARTY-NOTICES.txt
pnpm tauri:build          # Build native release installers
```

---

## Documentation

- [Architecture & Security Model](docs/architecture.md)
- [Theme Tokens & WCAG AA Contrast](docs/themes.md)
- [Release Checklist & Signing Guide](docs/release.md)
- [Developer Guidelines (`CLAUDE.md`)](CLAUDE.md)

## License

MIT © Marc Kronberg — see [LICENSE](LICENSE) and [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
