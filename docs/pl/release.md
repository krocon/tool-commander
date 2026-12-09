# Lista kontrolna wydania i przewodnik pipeline

> [English](../release.md) · [Deutsch](../de/release.md) · [Français](../fr/release.md) · [Español](../es/release.md) · **[Polski](release.md)** · [Русский](../ru/release.md)

Tool Commander wykorzystuje `.github/workflows/release.yml` do budowania wieloplatformowych pakietów dla **macOS (universal `.dmg` + `.app.tar.gz`)**, **Windows (`.msi` + NSIS `-setup.exe`)** i **Linux (`.AppImage`, `.deb`, `.rpm`)** wraz z **`SHA256SUMS.txt`**.

## 1. Lista przed wydaniem

1. Podnieś numer wersji w **obu** plikach: `package.json` oraz `src-tauri/Cargo.toml`.
2. Wygeneruj ponownie informacje o licencjach firm trzecich:
   ```bash
   pnpm versions:check
   pnpm licenses:report
   ```
3. Uruchom pełną lokalną bramkę weryfikacyjną:
   ```bash
   pnpm check
   pnpm e2e
   pnpm tauri build --debug --no-bundle
   ```
4. Zatwierdź zmiany i wypchnij je na gałąź `main`.

## 2. Weryfikacja próbna (bez tworzenia wydania)

1. Otwórz **GitHub → Actions → Release → Run workflow**.
2. Pozostaw `mode: dry-run` (domyślnie) i uruchom workflow.
3. Sprawdź, czy wszystkie trzy kompilacje platformowe zakończyły się sukcesem, oraz zweryfikuj podsumowanie `SHA256SUMS` i przesłane artefakty.

## 3. Tworzenie szkicu wydania (Draft Release)

Wypchnij pasujący tag Git (lub uruchom `workflow_dispatch` z `mode: draft`):

```bash
git tag v1.0.0
git push origin v1.0.0
```

- Workflow tworzy **szkic (Draft)** wydania na GitHubie (nigdy nie publikuje automatycznie).
- Pobierz i przetestuj instalatory oraz sprawdź `sha256sum -c SHA256SUMS.txt`.
- Opublikuj szkic ręcznie na GitHubie, gdy wszystko będzie gotowe.

## 4. Opcjonalne podpisywanie kodu i auto-updater

Bez sekretów podpisywania kompilacje przechodzą czysto jako pakiety niepodpisane. Aby włączyć podpisywanie później:

- **macOS:** Dodaj `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` oraz sekrety notoryzacji App Store Connect (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_PRIVATE_KEY`).
- **Windows:** Dodaj `WINDOWS_CERTIFICATE` (`.pfx` w base64) oraz `WINDOWS_CERTIFICATE_PASSWORD`.
- **Podpisany Auto-Updater Tauri (opcjonalnie):** Po dodaniu kluczy updatera (`TAURI_SIGNING_PRIVATE_KEY`) moduł `self_update_service.rs` można połączyć z `tauri-plugin-updater`, zachowując weryfikowany fallback `SHA256SUMS.txt`.
