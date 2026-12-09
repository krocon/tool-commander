# Lista de verificación de release y guía de pipeline

> [English](../release.md) · [Deutsch](../de/release.md) · [Français](../fr/release.md) · **[Español](release.md)** · [Polski](../pl/release.md) · [Русский](../ru/release.md)

Tool Commander utiliza `.github/workflows/release.yml` para compilar paquetes multiplataforma para **macOS (universal `.dmg` + `.app.tar.gz`)**, **Windows (`.msi` + NSIS `-setup.exe`)** y **Linux (`.AppImage`, `.deb`, `.rpm`)** junto con **`SHA256SUMS.txt`**.

## 1. Lista previa al lanzamiento

1. Actualizar la versión en **ambos** archivos: `package.json` y `src-tauri/Cargo.toml`.
2. Regenerar los avisos de licencias de terceros:
   ```bash
   pnpm versions:check
   pnpm licenses:report
   ```
3. Ejecutar la puerta de verificación local completa:
   ```bash
   pnpm check
   pnpm e2e
   pnpm tauri build --debug --no-bundle
   ```
4. Hacer commit y push a `main`.

## 2. Verificación en seco (no crea release)

1. Abrir **GitHub → Actions → Release → Run workflow**.
2. Mantener `mode: dry-run` (por defecto) y ejecutar el workflow.
3. Confirmar que las tres compilaciones de plataforma se completan correctamente e inspeccionar el resumen `SHA256SUMS` y los artefactos subidos.

## 3. Crear una Draft Release

Subir una etiqueta Git coincidente (o ejecutar `workflow_dispatch` con `mode: draft`):

```bash
git tag v1.0.0
git push origin v1.0.0
```

- El workflow crea un **borrador (Draft)** en GitHub Releases (nunca se publica automáticamente).
- Descargar y comprobar los instaladores y verificar `sha256sum -c SHA256SUMS.txt`.
- Publicar el borrador manualmente en GitHub cuando esté listo.

## 4. Firma de código opcional y actualizador

Sin secretos de firma, las compilaciones se completan limpiamente como paquetes sin firmar. Para habilitar la firma más adelante:

- **macOS:** Añadir `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` y los secretos de notarización de App Store Connect (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_PRIVATE_KEY`).
- **Windows:** Añadir `WINDOWS_CERTIFICATE` (`.pfx` en base64) y `WINDOWS_CERTIFICATE_PASSWORD`.
- **Auto-Updater firmado de Tauri (opcional):** Cuando se añadan las claves del actualizador (`TAURI_SIGNING_PRIVATE_KEY`), `self_update_service.rs` puede combinarse con `tauri-plugin-updater` manteniendo el respaldo verificado por `SHA256SUMS.txt`.
