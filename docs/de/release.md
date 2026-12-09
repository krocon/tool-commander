# Release-Checkliste & Pipeline-Leitfaden

> [English](../release.md) · **[Deutsch](release.md)** · [Français](../fr/release.md) · [Español](../es/release.md) · [Polski](../pl/release.md) · [Русский](../ru/release.md)

Tool Commander nutzt `.github/workflows/release.yml`, um plattformübergreifende Pakete für **macOS (Universal `.dmg` + `.app.tar.gz`)**, **Windows (`.msi` + NSIS `-setup.exe`)** und **Linux (`.AppImage`, `.deb`, `.rpm`)** samt **`SHA256SUMS.txt`** zu bauen.

## 1. Pre-Release-Checkliste

1. Version in **beiden** Dateien anheben: `package.json` und `src-tauri/Cargo.toml`.
2. Drittanbieter-Lizenzhinweise aktualisieren:
   ```bash
   pnpm versions:check
   pnpm licenses:report
   ```
3. Vollständige lokale Prüfung ausführen:
   ```bash
   pnpm check
   pnpm e2e
   pnpm tauri build --debug --no-bundle
   ```
4. Änderungen committen und auf `main` pushen.

## 2. Dry-Run-Verifikation (kein Release erstellt)

1. Öffne **GitHub → Actions → Release → Run workflow**.
2. Belasse `mode: dry-run` (Standard) und starte den Workflow.
3. Prüfe, dass alle drei Plattform-Builds erfolgreich durchlaufen, und kontrolliere die `SHA256SUMS`-Übersicht sowie die hochgeladenen Artefakte.

## 3. Draft-Release erstellen

Einen passenden Git-Tag pushen (oder `workflow_dispatch` mit `mode: draft` ausführen):

```bash
git tag v1.0.0
git push origin v1.0.0
```

- Der Workflow erstellt ein **Draft**-GitHub-Release (niemals automatische Veröffentlichung).
- Lade die Installer herunter, teste sie stichprobenartig und prüfe `sha256sum -c SHA256SUMS.txt`.
- Veröffentliche den Entwurf manuell auf GitHub, sobald alles bereit ist.

## 4. Optionales Code-Signing & Updater-Anbindung

Ohne Signing-Secrets laufen Builds sauber als unsignierte Pakete durch. Zum späteren Aktivieren des Signings:

- **macOS:** `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` sowie App-Store-Connect-Notarisierungs-Secrets (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_PRIVATE_KEY`) hinterlegen.
- **Windows:** `WINDOWS_CERTIFICATE` (Base64 `.pfx`) und `WINDOWS_CERTIFICATE_PASSWORD` hinterlegen.
- **Signierter Tauri Auto-Updater (optional):** Sobald Updater-Keys (`TAURI_SIGNING_PRIVATE_KEY`) vorhanden sind, lässt sich `self_update_service.rs` mit `tauri-plugin-updater` kombinieren, während der geprüfte `SHA256SUMS.txt`-Fallback erhalten bleibt.
