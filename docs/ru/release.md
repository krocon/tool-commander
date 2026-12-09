# Чек-лист релиза и руководство по пайплайну

> [English](../release.md) · [Deutsch](../de/release.md) · [Français](../fr/release.md) · [Español](../es/release.md) · [Polski](../pl/release.md) · **[Русский](release.md)**

Tool Commander использует `.github/workflows/release.yml` для сборки кроссплатформенных пакетов для **macOS (универсальный `.dmg` + `.app.tar.gz`)**, **Windows (`.msi` + NSIS `-setup.exe`)** и **Linux (`.AppImage`, `.deb`, `.rpm`)** вместе с **`SHA256SUMS.txt`**.

## 1. Чек-лист перед релизом

1. Обновите версию в **обоих** файлах: `package.json` и `src-tauri/Cargo.toml`.
2. Перегенерируйте уведомления о лицензиях сторонних библиотек:
   ```bash
   pnpm versions:check
   pnpm licenses:report
   ```
3. Запустите полную локальную проверку:
   ```bash
   pnpm check
   pnpm e2e
   pnpm tauri build --debug --no-bundle
   ```
4. Закоммитьте и отправьте изменения в `main`.

## 2. Пробный прогон (без создания релиза)

1. Откройте **GitHub → Actions → Release → Run workflow**.
2. Оставьте `mode: dry-run` (по умолчанию) и запустите workflow.
3. Убедитесь, что все три платформенные сборки прошли успешно, и проверьте сводку `SHA256SUMS` и загруженные артефакты.

## 3. Создание черновика релиза (Draft Release)

Отправьте соответствующий Git-тег (или запустите `workflow_dispatch` с `mode: draft`):

```bash
git tag v1.0.0
git push origin v1.0.0
```

- Пайплайн создаёт **черновик (Draft)** релиза на GitHub (никогда не публикует автоматически).
- Скачайте и проверьте установщики, а также выполните `sha256sum -c SHA256SUMS.txt`.
- Опубликуйте черновик вручную на GitHub, когда всё будет готово.

## 4. Опциональная подпись кода и автообновление

Без секретов подписи сборки успешно завершаются как неподписанные пакеты. Чтобы включить подпись позже:

- **macOS:** Добавьте `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` и секреты нотаризации App Store Connect (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_PRIVATE_KEY`).
- **Windows:** Добавьте `WINDOWS_CERTIFICATE` (`.pfx` в base64) и `WINDOWS_CERTIFICATE_PASSWORD`.
- **Подписанный Tauri Auto-Updater (опционально):** После добавления ключей (`TAURI_SIGNING_PRIVATE_KEY`) модуль `self_update_service.rs` можно связать с `tauri-plugin-updater`, сохранив проверенный резервный путь через `SHA256SUMS.txt`.
