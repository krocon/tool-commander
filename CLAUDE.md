# CLAUDE.md — Tool Commander Developer Guidelines

## Architecture Overview

Tool Commander is a cross-platform desktop and system-tray application built with:

- **Frontend (`src/`):** Angular 22 (strictly zoneless via `provideZonelessChangeDetection()`, Signals, Standalone components, `ChangeDetectionStrategy.OnPush`, native `<dialog>`, CSS custom properties for Dark/Light themes).
- **Backend (`src-tauri/`):** Tauri 2 + Rust (Edition 2024) with strict workspace lints (`unsafe_code = "forbid"`, `clippy::unwrap_used = "deny"`, `clippy::expect_used = "deny"`, `clippy::panic = "deny"`).
- **Persistence:** Bundled SQLite (`rusqlite`) with WAL mode, `STRICT` tables, and idempotent migrations (`user_version = 6`).
- **Contract Layer:** Components never import `@tauri-apps/api` directly. All IPC passes through `BackendApi` (`TauriBackendApi` in production, `FakeBackendApi` in Vitest, `E2eMockBackendApi` in Playwright when `__TC_E2E_MODE__ === true` and `__TAURI_INTERNALS__` is absent).

## Quality Gate & Commands

Always run before committing:

```bash
pnpm check            # format:check + lint + contrast + test + build + rust:fmt + rust:lint + rust:test
pnpm e2e              # Playwright E2E suite (8 scenarios, 440x680 popover & 1040x720 window, dark & light)
pnpm versions:check   # Ensure package.json and src-tauri/Cargo.toml versions match
pnpm licenses:check   # Ensure THIRD-PARTY-NOTICES.txt is current
```

## Security Non-Negotiables

1. **Zero-Trust WebView Capabilities:** `src-tauri/capabilities/default.json` grants only `core:event:allow-listen` and `core:event:allow-unlisten`. All filesystem, HTTP, process, dialog, and keychain operations stay in Rust.
2. **No Shell Execution:** Never invoke `sh -c`, `bash -c`, or `cmd /C`. Always pass explicit argv arrays via `std::process::Command`.
3. **No Raw HTML / XSS:** Release notes are parsed via `pulldown-cmark` into a safe AST (`MarkdownBlock`/`MarkdownInline`) and rendered with Angular templates. Never use `[innerHTML]` or `bypassSecurityTrust*`.
4. **Download & Archive Hardening:** Enforce HTTPS allowlist (`github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `github-releases.githubusercontent.com`) on every redirect hop, verify `SHA256SUMS.txt`, and guard against Tar-Slip, Zip-Slip, symlink escape, and zip bombs.
5. **Secrets Protection:** GitHub PATs live strictly in the OS keychain (`keyring`). Never log, export in config backups, or include tokens in diagnostics reports (`redact_secrets`).
6. **Loader Env Blocklist:** Per-tool custom environment variables reject `LD_PRELOAD`, `LD_LIBRARY_PATH`, `DYLD_INSERT_LIBRARIES`, `DYLD_LIBRARY_PATH`, `DYLD_FRAMEWORK_PATH`, and `DYLD_FALLBACK_LIBRARY_PATH`.

## Promo Website (`site/`) Sync

- The promo website lives in `site/` and is published to `krocon.de` via the local Astro CV repository at
  `/Users/marckronberg/dev.nosync/astro-krocon-de/public/products/tool-commander/`.
- **Required whenever `site/` changes:** Mirror the updated contents of `site/` to
  `/Users/marckronberg/dev.nosync/astro-krocon-de/public/products/tool-commander/` (when that local path exists), e.g.:
  `rsync -a --delete site/ /Users/marckronberg/dev.nosync/astro-krocon-de/public/products/tool-commander/`.
