# Check-list de release & guide de pipeline

> [English](../release.md) · [Deutsch](../de/release.md) · **[Français](release.md)** · [Español](../es/release.md) · [Polski](../pl/release.md) · [Русский](../ru/release.md)

Tool Commander utilise `.github/workflows/release.yml` pour compiler des paquets multiplateformes pour **macOS (universal `.dmg` + `.app.tar.gz`)**, **Windows (`.msi` + NSIS `-setup.exe`)** et **Linux (`.AppImage`, `.deb`, `.rpm`)** accompagnés de **`SHA256SUMS.txt`**.

## 1. Check-list avant release

1. Incrémenter la version dans **les deux** fichiers : `package.json` et `src-tauri/Cargo.toml`.
2. Régénérer les notices de licences tierces :
   ```bash
   pnpm versions:check
   pnpm licenses:report
   ```
3. Exécuter la validation locale complète :
   ```bash
   pnpm check
   pnpm e2e
   pnpm tauri build --debug --no-bundle
   ```
4. Commiter et pousser sur `main`.

## 2. Vérification à blanc (aucune release créée)

1. Ouvrir **GitHub → Actions → Release → Run workflow**.
2. Garder `mode: dry-run` (par défaut) et lancer le workflow.
3. Vérifier la réussite des trois builds plateforme et contrôler le résumé `SHA256SUMS` ainsi que les artefacts téléversés.

## 3. Créer une Draft Release

Pousser un tag Git correspondant (ou exécuter `workflow_dispatch` avec `mode: draft`) :

```bash
git tag v1.0.0
git push origin v1.0.0
```

- Le workflow crée une GitHub Release en **brouillon (Draft)** (jamais publiée automatiquement).
- Télécharger et vérifier les installeurs ainsi que `sha256sum -c SHA256SUMS.txt`.
- Publier le brouillon manuellement sur GitHub lorsque tout est prêt.

## 4. Signature de code optionnelle & Updater

Sans secrets de signature, les builds aboutissent proprement sous forme de paquets non signés. Pour activer la signature par la suite :

- **macOS :** Ajouter `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` et les secrets de notarisation App Store Connect (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_PRIVATE_KEY`).
- **Windows :** Ajouter `WINDOWS_CERTIFICATE` (`.pfx` en base64) et `WINDOWS_CERTIFICATE_PASSWORD`.
- **Auto-Updater Tauri signé (optionnel) :** Une fois les clés d'updater (`TAURI_SIGNING_PRIVATE_KEY`) ajoutées, `self_update_service.rs` peut être associé à `tauri-plugin-updater` tout en conservant le repli vérifié via `SHA256SUMS.txt`.
