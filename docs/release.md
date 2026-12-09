# Release Checklist & Pipeline Guide

> **[English](release.md)** · [Deutsch](de/release.md) · [Français](fr/release.md) · [Español](es/release.md) · [Polski](pl/release.md) · [Русский](ru/release.md)

Tool Commander uses `.github/workflows/release.yml` to build cross-platform packages for **macOS (universal `.dmg` + `.app.tar.gz`)**, **Windows (`.msi` + NSIS `-setup.exe`)**, and **Linux (`.AppImage`, `.deb`, `.rpm`)** along with **`SHA256SUMS.txt`**.

## 1. Pre-Release Checklist

1. Bump the version in **both** `package.json` and `src-tauri/Cargo.toml`.
2. Regenerate third-party license notices:
   ```bash
   pnpm versions:check
   pnpm licenses:report
   ```
3. Run the complete local verification gate:
   ```bash
   pnpm check
   pnpm e2e
   pnpm tauri build --debug --no-bundle
   ```
4. Commit and push to `main`.

## 2. Dry-Run Verification (No Release Created)

1. Open **GitHub → Actions → Release → Run workflow**.
2. Keep `mode: dry-run` (default) and run the workflow.
3. Verify all three platform builds succeed and inspect the `SHA256SUMS` summary and uploaded artifacts.

## 3. Creating a Draft Release

Push a matching Git tag (or run `workflow_dispatch` with `mode: draft`):

```bash
git tag v1.0.0
git push origin v1.0.0
```

- The workflow creates a **Draft** GitHub Release (never auto-published).
- Download and spot-check the installers and verify `sha256sum -c SHA256SUMS.txt`.
- Publish the draft manually in GitHub when ready.

## 4. Optional Code Signing & Updater Hook

Without signing secrets, builds succeed cleanly as unsigned packages. To enable signing later:

- **macOS:** Add `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, and App Store Connect notarization secrets (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_PRIVATE_KEY`).
- **Windows:** Add `WINDOWS_CERTIFICATE` (base64 `.pfx`) and `WINDOWS_CERTIFICATE_PASSWORD`.
- **Signed Tauri Auto-Updater (optional):** Once updater keys (`TAURI_SIGNING_PRIVATE_KEY`) are added, `self_update_service.rs` can be paired with `tauri-plugin-updater` while keeping the verified `SHA256SUMS.txt` fallback.
