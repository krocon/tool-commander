# Tool Commander

> [English](README.md) · [Deutsch](README-de.md) · **[Français](README-fr.md)** · [Español](README-es.md) · [Polski](README-pl.md) · [Русский](README-ru.md)

**Tool Commander** est une boîte à outils native de bureau et de barre d'état système — inspirée de la [JetBrains Toolbox App](https://www.jetbrains.com/toolbox-app/) — permettant de découvrir, installer, mettre à jour, restaurer (rollback) et lancer la suite d'applications de bureau Commander / Krocon ainsi que vos projets locaux depuis un seul endroit.

Construit avec **Tauri 2 (Rust, Édition 2024)**, **Angular 22 (Signals sans Zone.js & composants Standalone `OnPush`)** et **SQLite**.

<p align="center">
  <img src="docs/screenshots/tools-dark.png" alt="Tool Commander — Vue Outils en mode sombre" width="880" />
</p>

<details>
<summary>Plus de captures d'écran (Mode clair, Popover de barre d'état &amp; Projects Hub)</summary>

<p align="center">
  <img src="docs/screenshots/tools-light.png" alt="Tool Commander — Vue Outils en mode clair" width="820" />
</p>

<p align="center">
  <img src="docs/screenshots/popover-dark.png" alt="Tool Commander — Popover compact de barre d'état (440x680)" width="360" />
  <img src="docs/screenshots/projects-dark.png" alt="Tool Commander — Projects Hub avec branches Git" width="520" />
</p>

</details>

---

## Applications incluses

Tool Commander embarque un catalogue préconfiguré des 13 applications de bureau Commander / Krocon (plus 4 applications compagnons optionnelles de Dev Commander) et vous permet d'ajouter n'importe quelle application GitHub personnalisée à l'exécution :

| Application              | Dépôt                                                                                 | Catégorie          | Points forts                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| **Dev Commander**        | [`krocon/dev-commander`](https://github.com/krocon/dev-commander)                     | IDE & Code         | IDE multiplateforme + 4 apps compagnons (`Super-Editor`, `File-Compare`, `Git-Browser`, `Shell Console`) et CLI `dc` |
| **Log Commander**        | [`krocon/log-commander`](https://github.com/krocon/log-commander)                     | Diagnostics        | Visionneuse de logs en direct avec pipelines de filtres et sidecar MCP                                               |
| **Schema Commander**     | [`krocon/schema-commander`](https://github.com/krocon/schema-commander)               | Bases de données   | Client SQL moderne (versions vérifiées via `SHA256SUMS.txt`)                                                         |
| **Color Commander**      | [`krocon/color-commander`](https://github.com/krocon/color-commander)                 | Design             | Studio de couleurs, palettes et contraste WCAG                                                                       |
| **Screenshot Commander** | [`krocon/screenshot-commander`](https://github.com/krocon/screenshot-commander)       | Design             | Outil rapide de capture d'écran et d'annotation avec texte, surlignages, flèches et traits à main levée              |
| **AppIconic**            | [`krocon/app-iconic`](https://github.com/krocon/app-iconic)                           | Design             | Compositeur Apple `.icon` multicouche (avec mode Dev-Workspace local)                                                |
| **Network Commander**    | [`krocon/network-commander`](https://github.com/krocon/network-commander)             | Réseau             | Scanner LAN, test de débit et analyseur de paquets                                                                   |
| **Files and Folders**    | [`krocon/files-and-folders-tauri`](https://github.com/krocon/files-and-folders-tauri) | Fichiers & Éditeur | Gestionnaire de fichiers à double panneau (FnF) axé clavier                                                          |
| **Editlicious**          | [`krocon/editlicious`](https://github.com/krocon/editlicious)                         | Fichiers & Éditeur | Éditeur de texte minimaliste conçu pour les fichiers de plusieurs gigaoctets                                         |
| **Task Commander**       | [`krocon/task-commander`](https://github.com/krocon/task-commander)                   | Diagnostics        | Moniteur temps réel CPU, GPU, RAM, disque, réseau et processus avec 17 thèmes                                        |
| **Comic Commander**      | [`krocon/comic-commander-tauri`](https://github.com/krocon/comic-commander-tauri)     | Médias             | Navigateur de BD avec grille de couvertures, étagère et lecteur intégré (CBZ, CBR, CB7, CBT, PDF)                    |
| **FLAC Commander**       | [`krocon/flac-commander`](https://github.com/krocon/flac-commander)                   | Médias             | Lecteur de musique avec 47 skins, lecture sans blanc et moteur audio natif                                           |
| **Photo Commander**      | [`krocon/photo-commander`](https://github.com/krocon/photo-commander)                 | Médias             | Visionneuse de photos rapide en lecture seule avec RAW/HEIC, données de prise de vue et histogramme                  |

---

## Fonctionnalités clés

- **Barre d'état système & double mode de fenêtre :** Fonctionne discrètement dans la barre de menus / zone de notification avec un menu de lancement rapide. Basculez librement entre le **Popover compact (`460×680`)** et la **Fenêtre de bureau (`1000×700`)**, avec démarrage automatique et raccourci global configurables.
- **Détection locale & indicateurs d'exécution :** Détecte automatiquement les apps installées localement (`/Applications`, `~/Applications`, Windows `%LOCALAPPDATA%` / Program Files, Linux `.AppImage` / PATH) et affiche leur statut en direct sans polling lorsque la fenêtre est masquée.
- **Flux GitHub Releases & notes de version sécurisées :** Vérification avec cache ETag (`304 Not Modified`) et jeton d'accès personnel GitHub optionnel stocké exclusivement dans le trousseau système (`5 000 req/h`). Les notes de version sont analysées en AST Markdown sécurisé en Rust — zéro `innerHTML`, zéro XSS.
- **File de téléchargement vérifiée & installeurs multiplateformes :** Téléchargements en streaming concurrents avec débit/ETA en direct, liste blanche HTTPS stricte et vérification automatique de `SHA256SUMS.txt`. Prend en charge macOS (`.app.tar.gz`, `.app.zip`, `.dmg`), Windows (NSIS / MSI) et Linux (`.AppImage` + `.desktop`).
- **Tout mettre à jour en un clic, versions côte à côte & rollback :** Conserve les versions précédentes pour un retour arrière instantané, permet d'installer plusieurs versions en parallèle et empêche d'écraser une application en cours d'exécution.
- **Projects Hub :** Agrège les espaces de travail récents de `dev-commander`, `editlicious`, `app-iconic` et `files-and-folders`, ainsi qu'un scanner Git pur système de fichiers avec badges de branche, épinglage et sélection _« Ouvrir avec… »_.
- **Scripts Shell, CLI `dc` & mode Dev-Workspace :** Génère des wrappers `PATH` sécurisés (protégeant les fichiers tiers par marqueur de propriété), installe le binaire CLI `dc` et relie vos dépôts locaux (badge `DEV`, branche Git, version locale et lancement des builds locaux).
- **Mises à jour auto, gestionnaire de stockage & apps personnalisées :** Vérifications planifiées discrètes avec notifications système natives, canaux par outil (`Stable` / `Pre-release`), arguments de lancement et variables d'environnement validées, nettoyage du cache/rollbacks en un clic et assistant _« Détecter depuis GitHub »_.
- **Auto-mise à jour, diagnostics anonymisés & sauvegarde de configuration :** Vérifie les mises à jour de `krocon/tool-commander`, génère des rapports Markdown expurgés de tout secret et exporte/importe les sauvegardes de configuration de façon transactionnelle sans jetons.
- **Localisation complète en 6 langues :** Prend en charge le français, l'anglais, l'allemand, l'espagnol, le polonais et le russe (plus la détection automatique de la langue système) dans l'interface, le menu tray natif, les notifications système, le catalogue d'apps, la documentation et le site web.

---

## Raccourcis clavier

| Raccourci                       | Action                                            |
| ------------------------------- | ------------------------------------------------- |
| `Cmd/Ctrl + K`                  | Activer la barre de recherche                     |
| `Cmd/Ctrl + 1 / 2 / 3`          | Basculer entre Outils, Projets et Activité        |
| `Cmd/Ctrl + ,`                  | Ouvrir les paramètres                             |
| `Flèche haut / bas`             | Naviguer dans la liste d'outils                   |
| `Entrée`                        | Ouvrir / lancer l'élément sélectionné             |
| `Échap`                         | Fermer la boîte de dialogue ou masquer le popover |
| Raccourci global (configurable) | Afficher / masquer Tool Commander partout         |

---

## Installation

Téléchargez le paquet adapté à votre plateforme depuis [GitHub Releases](https://github.com/krocon/tool-commander/releases/latest) et vérifiez son empreinte avec `SHA256SUMS.txt` :

- **macOS (Apple Silicon & Intel) :** `.dmg` ou `.app.tar.gz`
- **Windows (x64) :** `-setup.exe` (NSIS) ou `.msi`
- **Linux (x64) :** `.AppImage`, `.deb` ou `.rpm`

> **Remarque sur la signature de code :** L'app macOS est signée avec un Apple Developer ID et notarisée par Apple, elle s'ouvre donc comme n'importe quelle autre app. Les installeurs Windows ne sont pas encore signés : sous Windows, sélectionnez **Informations complémentaires → Exécuter quand même** dans SmartScreen.

---

## Développement

### Prérequis

- **Node.js 24+** & **pnpm 10+**
- **Rust stable** (Édition 2024) + dépendances système Tauri 2 (Xcode CLT sur macOS ; WebView2 sur Windows ; `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `libxdo-dev`, `libssl-dev` sur Linux)

### Commandes courantes

```bash
pnpm install              # Installer les dépendances frontend
pnpm tauri:dev            # Lancer Tool Commander en mode développement bureau
pnpm check                # Gate complet : Prettier, ESLint, contraste WCAG, Vitest, ng build, rustfmt, clippy, cargo test
pnpm e2e                  # Suite E2E Playwright (Popover & Fenêtre, Sombre & Clair)
pnpm versions:check       # Vérifier la correspondance des versions package.json et Cargo.toml
pnpm licenses:report      # Régénérer THIRD-PARTY-NOTICES.txt
pnpm tauri:build          # Construire les installeurs natifs de release
```

---

## Documentation

- [Architecture & modèle de sécurité](docs/fr/architecture.md)
- [Jetons de thème & contraste WCAG AA](docs/fr/themes.md)
- [Check-list de release & signature](docs/fr/release.md)
- [Guide développeur (`CLAUDE.md`)](CLAUDE.md)

## Licence

MIT © Marc Kronberg — voir [LICENSE](LICENSE) et [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
