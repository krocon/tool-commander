(() => {
  'use strict';

  const STORAGE_KEY = 'tool-commander-site-lang';
  const SUPPORTED = ['en', 'de', 'fr', 'es', 'pl', 'ru'];

  const TRANSLATIONS = {
    en: {
      pageTitle: 'Tool Commander — One Native Tray Toolbox for All 13 Commander Apps',
      metaDescription:
        'Discover, install, verify with SHA-256, update in one click, roll back instantly, and launch all 13 Commander desktop apps and local Git workspaces from one fast native tray app.',
      skipLink: 'Skip to main content',
      navAria: 'Primary',
      navShowcase: 'Interactive',
      navApps: '13 Apps',
      navSecurity: 'Security',
      navFeatures: 'Features',
      navFaq: 'FAQ',
      navDownload: 'Download',
      themeToggleAria: 'Toggle color theme',
      langLabel: 'Language',
      heroEyebrow: 'Tauri 2 · Angular 22 · Rust · macOS, Windows & Linux',
      heroTitle: 'One native tray toolbox for all 13 Commander apps.',
      heroLead:
        'Discover local installations, fetch SHA-256 verified GitHub releases, update in one click, keep side-by-side versions for instant rollback, and jump straight into your Git workspaces.',
      heroDownload: 'Download Latest Release',
      heroExploreSuite: 'Explore All 13 Apps',
      heroGithub: 'View on GitHub',
      metricAppsLabel: 'Built-in Apps',
      metricVerifyLabel: 'Release Integrity',
      metricRollbackLabel: 'Version Rollback',
      metricRollbackVal: '1-Click',
      metricPollingLabel: 'Idle Tray Polling',
      stageClickHint:
        'Interactive screenshot — click any app row inside the window to open its promo page',
      stageViewsAria: 'Screenshot views',
      viewTools: 'All 13 Apps',
      viewProjects: 'Projects Hub',
      viewPopover: 'Tray Popover',
      tourPause: 'Pause',
      tourPlay: 'Play',
      tourPauseAria: 'Pause interactive spotlight tour',
      tourPlayAria: 'Play interactive spotlight tour',
      heroShotAlt:
        'Tool Commander showing all 13 Commander desktop apps; click any app row to open its product page',
      projectsShotAlt: 'Tool Commander Projects Hub with local Git repositories and branch badges',
      popoverShotAlt: 'Compact menu-bar popover showing installed Commander desktop apps',
      hotspotNavAria: 'Commander apps inside screenshot',
      openPage: 'Open page',
      inspectorVisit: 'Visit product page',
      popoverNoteTitle: 'Always one click away in your menu bar',
      popoverNoteBody:
        'Open Tool Commander from the macOS menu bar or Windows/Linux system tray, launch any pinned app or update in under a second, then let it vanish back with zero background polling.',
      popoverB1: 'Compact 440×680 tray popover or full desktop window',
      popoverB2: 'Global keyboard shortcut & instant fuzzy search (⌘K)',
      popoverB3: 'Pin-to-top keeps your daily tools at the top of the list',
      step1Title: 'Spot & Click Any App',
      step1Desc:
        'All 13 suite apps live in one keyboard-first catalog — click directly in the screenshot to jump to any tool.',
      step2Title: 'SHA-256 Verified Releases',
      step2Desc:
        'Every archive is streamed against official GitHub SHA256SUMS.txt before touching disk.',
      step3Title: 'Instant Version Rollback',
      step3Desc:
        'Keep side-by-side versions safely archived and flip back to a known-good build in one click.',
      step4Title: 'Projects Hub & Popover',
      step4Desc:
        'Jump straight into local Git repositories with branch badges and preferred app bindings.',
      appsEyebrow: 'Commander Ecosystem',
      appsHeading: 'All 13 Built-in Commander Apps',
      appsLead:
        'Pre-configured out of the box — plus 4 Dev Commander companion apps and support for adding any custom GitHub desktop repository. Click any card to open its promo page.',
      catFilterAria: 'Filter apps by category',
      catAll: 'All (13)',
      catIde: 'IDE & Code',
      catFiles: 'Files & Editor',
      catData: 'Data & Logs',
      catDesign: 'Design',
      catOps: 'Network & System',
      catMedia: 'Media',
      appDevCommander: 'Cross-platform IDE with Super-Editor, LSP, Git-Browser & {{code:dc}} CLI.',
      appLogCommander: 'Live log viewer with filter pipelines and MCP sidecar.',
      appSchemaCommander: 'Modern SQL client & database explorer with verified releases.',
      appColorCommander: 'Color palettes, conversions, and WCAG contrast studio.',
      appScreenshotCommander:
        'Fast screenshot & markup helper with text, highlights, arrows, and freehand lines.',
      appAppIconic: 'Multi-layer Apple {{code:.icon}} composer with Dev-Workspace support.',
      appNetworkCommander: 'LAN scanner, speedtest, and packet inspection toolkit.',
      appFilesAndFolders: 'Keyboard-first dual-pane file manager for developers.',
      appEditlicious: 'Calm, ultra-fast text editor designed for multi-gigabyte files.',
      appTaskCommander:
        'Real-time system & process monitor for CPU, GPU, RAM, storage, and network.',
      appComicCommander:
        'Comic browser with cover grid, shelf, and built-in reader for CBZ, CBR, CB7, and PDF.',
      appFlacCommander: 'Music player with 47 skins, gapless playback, and a native audio engine.',
      appPhotoCommander:
        'Fast, read-only photo viewer with RAW and HEIC, camera data, and histogram.',
      tagIde: 'IDE & AI Workbench · +4 Companions',
      tagLogs: 'Live Logs & MCP',
      tagSql: 'SQL & ER Studio',
      tagColor: 'CSS Tokens & Contrast',
      tagShot: 'Capture & Annotate',
      tagIcon: 'Apple .icon Composer',
      tagNet: 'LAN & Packet Analysis',
      tagFnf: 'Dual-Pane Manager',
      tagEdit: 'Multi-GB Text Editor',
      tagTask: 'Live Telemetry & 17 Themes',
      tagComic: 'Covers & Reader',
      tagFlac: '47 Skins & Gapless',
      tagPhoto: 'Read-Only Viewer',
      secEyebrow: 'Zero-Trust Update Pipeline',
      secHeading: 'Every install passes five native Rust safety gates.',
      secLead:
        'No unsigned mystery scripts, no silent overwrites of running apps. Tool Commander verifies every byte before switching your active symlink.',
      pipe1Title: 'HTTPS Allowlist',
      pipe1Desc: 'Downloads restricted strictly to verified GitHub Release HTTPS hosts.',
      pipe2Title: 'Streaming SHA-256',
      pipe2Desc: 'Cross-checks streamed digest against release {{code:SHA256SUMS.txt}}.',
      pipe3Title: 'Zip/Tar-Slip Guard',
      pipe3Desc: 'Rejects path traversal, unsafe symlinks, and oversized archive bombs.',
      pipe4Title: 'Running-App Check',
      pipe4Desc: 'Detects active processes before replacing binaries so work stays safe.',
      pipe5Title: 'Atomic Rollback',
      pipe5Desc: 'Retains side-by-side versions so you can revert in a single click.',
      featuresEyebrow: 'Built for Speed',
      featuresHeading: 'Designed for Everyday Speed & Safety',
      featTrayTitle: 'Menu-Bar Popover & Full Window',
      featTrayDesc:
        'Lives quietly in your system tray with zero idle polling. Toggle between the compact 460×680 popover and full desktop layout at any time.',
      featSecurityTitle: 'SHA-256 Verified Installs & Rollback',
      featSecurityDesc:
        'Strict HTTPS host allowlist, streaming {{code:SHA256SUMS.txt}} verification, Tar/Zip-Slip protection, running-app guards, and instant version rollback.',
      featProjectsTitle: 'Projects Hub & Git Branches',
      featProjectsDesc:
        'Aggregates recent workspaces from your installed apps alongside local Git repositories with branch badges and per-project app preferences.',
      featDevTitle: 'Shell Scripts, Dev Mode & Custom Apps',
      featDevDesc:
        'Generate safe {{code:PATH}} wrappers, install the {{code:dc}} CLI, launch local source builds, clean download caches, and probe custom GitHub repos.',
      keysHeading: 'Keyboard-First Control',
      keySearch: 'Filter apps & projects',
      keyTabs: 'Switch Tools, Projects, Activity',
      keyRefresh: 'Check GitHub releases',
      keyLaunch: 'Launch selected tool',
      faqEyebrow: 'Questions & Answers',
      faqHeading: 'Good to Know',
      faq1Q: 'Does Tool Commander run background daemons or telemetry?',
      faq1A:
        'No. Zero telemetry, zero cloud accounts, and zero idle polling. Release checks run only when you trigger them or on your chosen schedule.',
      faq2Q: 'Can I manage my own GitHub desktop apps alongside the 13 built-in tools?',
      faq2A:
        'Yes. Paste any GitHub repository URL under Settings → Custom Apps and Tool Commander probes release assets, checksums, and platform installers automatically.',
      faq3Q: 'How does instant version rollback work?',
      faq3A:
        'Each managed release is extracted into its own versioned directory. Switching back to an earlier release atomically updates the active version without redownloading.',
      faq4Q: 'Which platforms are supported?',
      faq4A:
        'macOS (Apple Silicon & Intel Universal), Windows (x64 & ARM64), and Linux (AppImage, .deb, .rpm). Built natively with Tauri 2, Rust, and Angular 22.',
      footerLicense: 'MIT License © 2026 Marc Kronberg',
      footerAllProducts: 'All Products',
      footerReleases: 'Releases',
    },
    de: {
      pageTitle: 'Tool Commander — Eine native Tray-Toolbox für alle 13 Commander-Apps',
      metaDescription:
        'Entdecke, installiere, prüfe per SHA-256, aktualisiere mit einem Klick, rolle sofort zurück und starte alle 13 Commander-Desktop-Apps und Git-Workspaces aus einer schnellen Tray-App.',
      skipLink: 'Zum Hauptinhalt springen',
      navAria: 'Hauptnavigation',
      navShowcase: 'Interaktiv',
      navApps: '13 Apps',
      navSecurity: 'Sicherheit',
      navFeatures: 'Funktionen',
      navFaq: 'FAQ',
      navDownload: 'Download',
      themeToggleAria: 'Farbschema umschalten',
      langLabel: 'Sprache',
      heroEyebrow: 'Tauri 2 · Angular 22 · Rust · macOS, Windows & Linux',
      heroTitle: 'Eine native Tray-Toolbox für alle 13 Commander-Apps.',
      heroLead:
        'Erkenne lokale Installationen, lade SHA-256-geprüfte GitHub-Releases, aktualisiere mit einem Klick, behalte Vorversionen für sofortigen Rollback und springe direkt in deine Git-Workspaces.',
      heroDownload: 'Aktuelles Release laden',
      heroExploreSuite: 'Alle 13 Apps entdecken',
      heroGithub: 'Auf GitHub ansehen',
      metricAppsLabel: 'Integrierte Apps',
      metricVerifyLabel: 'Release-Prüfung',
      metricRollbackLabel: 'Versions-Rollback',
      metricRollbackVal: '1-Klick',
      metricPollingLabel: 'Leerlauf-Polling',
      stageClickHint:
        'Interaktiver Screenshot — klicke eine beliebige App-Zeile im Fenster an, um direkt zu ihrer Promo-Seite zu wechseln',
      stageViewsAria: 'Screenshot-Ansichten',
      viewTools: 'Alle 13 Apps',
      viewProjects: 'Projects Hub',
      viewPopover: 'Tray-Popover',
      tourPause: 'Pause',
      tourPlay: 'Abspielen',
      tourPauseAria: 'Interaktive Spotlight-Tour pausieren',
      tourPlayAria: 'Interaktive Spotlight-Tour abspielen',
      heroShotAlt:
        'Tool Commander mit allen 13 Commander-Desktop-Apps; klicke auf eine App-Zeile für die Produktseite',
      projectsShotAlt: 'Tool Commander Projects Hub mit lokalen Git-Repositories und Branch-Badges',
      popoverShotAlt: 'Kompaktes Menüleisten-Popover mit installierten Commander-Apps',
      hotspotNavAria: 'Commander-Apps direkt im Screenshot',
      openPage: 'Seite öffnen',
      inspectorVisit: 'Zur Produktseite',
      popoverNoteTitle: 'Immer einen Klick entfernt in der Menüleiste',
      popoverNoteBody:
        'Öffne Tool Commander direkt aus der macOS-Menüleiste oder dem Windows-/Linux-System-Tray, starte angeheftete Apps oder Updates in unter einer Sekunde — ganz ohne Hintergrund-Polling.',
      popoverB1: 'Kompaktes 440×680-Tray-Popover oder volles Desktop-Fenster',
      popoverB2: 'Globaler Tastatur-Shortcut & sofortige Fuzzy-Suche (⌘K)',
      popoverB3: 'Pin-to-Top hält deine wichtigsten Werkzeuge immer ganz oben',
      step1Title: 'App im Bild anklicken',
      step1Desc:
        'Alle 13 Suite-Apps in einem Katalog — klicke direkt im Screenshot auf ein Tool, um zu seiner Seite zu wechseln.',
      step2Title: 'SHA-256-geprüfte Releases',
      step2Desc:
        'Jedes Archiv wird beim Laden gegen die offizielle GitHub-SHA256SUMS.txt verifiziert.',
      step3Title: 'Sofortiger Rollback',
      step3Desc:
        'Vorversionen bleiben parallel archiviert und lassen sich mit einem Klick wieder aktivieren.',
      step4Title: 'Projects Hub & Popover',
      step4Desc:
        'Direktzugriff auf lokale Git-Repos mit Branch-Badges und App-Zuordnung pro Projekt.',
      appsEyebrow: 'Commander-Ökosystem',
      appsHeading: 'Alle 13 integrierten Commander-Apps',
      appsLead:
        'Direkt vorkonfiguriert — plus 4 Dev-Commander-Begleit-Apps und Unterstützung für eigene GitHub-Repositories. Klicke auf eine Kachel für die jeweilige Promo-Seite.',
      catFilterAria: 'Apps nach Kategorie filtern',
      catAll: 'Alle (13)',
      catIde: 'IDE & Code',
      catFiles: 'Dateien & Editor',
      catData: 'Daten & Logs',
      catDesign: 'Design',
      catOps: 'Netzwerk & System',
      catMedia: 'Medien',
      appDevCommander: 'Cross-Plattform-IDE mit Super-Editor, LSP, Git-Browser & {{code:dc}}-CLI.',
      appLogCommander: 'Live-Log-Viewer mit Filter-Pipelines und MCP-Sidecar.',
      appSchemaCommander: 'Moderner SQL-Client & Datenbank-Explorer mit geprüften Releases.',
      appColorCommander: 'Farbpaletten, Umrechnungen und WCAG-Kontrast-Studio.',
      appScreenshotCommander:
        'Schneller Screenshot- und Markierungshelfer mit Text, Marker, Pfeilen und Freihandlinien.',
      appAppIconic: 'Mehrschichtiger Apple-{{code:.icon}}-Komposer mit Dev-Workspace-Modus.',
      appNetworkCommander: 'LAN-Scanner, Speedtest und Packet-Analyzer-Toolkit.',
      appFilesAndFolders: 'Tastaturorientierter Dual-Pane-Dateimanager für Entwickler.',
      appEditlicious: 'Ruhiger, blitzschneller Texteditor für Multi-Gigabyte-Dateien.',
      appTaskCommander:
        'Echtzeit-System- & Prozess-Monitor für CPU, GPU, RAM, Speicher und Netzwerk.',
      appComicCommander:
        'Comic-Browser mit Cover-Raster, Regal und eingebautem Leser für CBZ, CBR, CB7 und PDF.',
      appFlacCommander:
        'Musikplayer mit 47 Skins, lückenloser Wiedergabe und nativer Audio-Engine.',
      appPhotoCommander:
        'Schneller Fotobetrachter, der nur liest – mit RAW und HEIC, Kameradaten und Histogramm.',
      tagIde: 'IDE & KI-Workbench · +4 Begleit-Apps',
      tagLogs: 'Live-Logs & MCP',
      tagSql: 'SQL & ER-Studio',
      tagColor: 'CSS-Tokens & Kontrast',
      tagShot: 'Screenshot & Markup',
      tagIcon: 'Apple-.icon-Komposer',
      tagNet: 'LAN & Packet-Analyzer',
      tagFnf: 'Dual-Pane-Manager',
      tagEdit: 'Multi-GB-Texteditor',
      tagTask: 'Echtzeit-Telemetrie & 17 Themes',
      tagComic: 'Cover & Leser',
      tagFlac: '47 Skins & Gapless',
      tagPhoto: 'Nur-Lese-Betrachter',
      secEyebrow: 'Zero-Trust-Update-Pipeline',
      secHeading: 'Jede Installation durchläuft fünf native Rust-Sicherheitsstufen.',
      secLead:
        'Keine unsignierten Shell-Skripte, kein stilles Überschreiben laufender Apps. Tool Commander prüft jedes Byte vor dem Umschalten.',
      pipe1Title: 'HTTPS-Allowlist',
      pipe1Desc: 'Downloads ausschließlich von verifizierten GitHub-Release-HTTPS-Hosts.',
      pipe2Title: 'Streaming-SHA-256',
      pipe2Desc: 'Vergleicht den Hash-Stream direkt mit der offiziellen {{code:SHA256SUMS.txt}}.',
      pipe3Title: 'Zip/Tar-Slip-Schutz',
      pipe3Desc: 'Blockiert Pfad-Ausbrüche, unsichere Symlinks und Archiv-Bomben.',
      pipe4Title: 'Laufzeit-Prüfung',
      pipe4Desc: 'Erkennt laufende Prozesse vor dem Austausch, damit keine Arbeit verloren geht.',
      pipe5Title: 'Atomarer Rollback',
      pipe5Desc:
        'Behält Vorversionen parallel, sodass du jederzeit per Klick zurückwechseln kannst.',
      featuresEyebrow: 'Für Tempo gebaut',
      featuresHeading: 'Entwickelt für Tempo & Sicherheit im Alltag',
      featTrayTitle: 'Menüleisten-Popover & Vollfenster',
      featTrayDesc:
        'Läuft unauffällig in der Menüleiste ohne Hintergrund-Polling. Wechsle jederzeit zwischen kompaktem 460×680-Popover und vollem Desktop-Fenster.',
      featSecurityTitle: 'SHA-256-geprüfte Installation & Rollback',
      featSecurityDesc:
        'Strikte HTTPS-Host-Allowlist, Streaming-{{code:SHA256SUMS.txt}}-Prüfung, Tar-/Zip-Slip-Schutz, Schutz laufender Apps und Ein-Klick-Rollback.',
      featProjectsTitle: 'Projects Hub & Git-Branches',
      featProjectsDesc:
        'Bündelt zuletzt genutzte Workspaces deiner Apps zusammen mit lokalen Git-Repos inkl. Branch-Badges und App-Auswahl pro Projekt.',
      featDevTitle: 'Shell-Scripts, Dev-Modus & Custom Apps',
      featDevDesc:
        'Erzeuge sichere {{code:PATH}}-Wrapper, installiere die {{code:dc}}-CLI, starte lokale Builds, leere Download-Caches und erkenne eigene GitHub-Repos.',
      keysHeading: 'Tastatur-Steuerung',
      keySearch: 'Apps & Projekte filtern',
      keyTabs: 'Tools, Projekte & Aktivität wechseln',
      keyRefresh: 'GitHub-Releases prüfen',
      keyLaunch: 'Gewähltes Tool starten',
      faqEyebrow: 'Fragen & Antworten',
      faqHeading: 'Gut zu wissen',
      faq1Q: 'Laufen Hintergrund-Daemons oder Telemetrie?',
      faq1A:
        'Nein. Keine Telemetrie, keine Cloud-Konten und kein Leerlauf-Polling. Release-Prüfungen laufen nur auf Wunsch oder nach deinem Zeitplan.',
      faq2Q: 'Kann ich eigene GitHub-Desktop-Apps neben den 13 integrierten Tools verwalten?',
      faq2A:
        'Ja. Füge unter Einstellungen → Custom Apps einfach eine GitHub-Repository-URL ein; Tool Commander erkennt Assets, Checksums und Installer automatisch.',
      faq3Q: 'Wie funktioniert der sofortige Versions-Rollback?',
      faq3A:
        'Jedes verwaltete Release liegt sauber getrennt im eigenen Versionsordner. Der Wechsel zurück schaltet atomar um — ohne erneuten Download.',
      faq4Q: 'Welche Plattformen werden unterstützt?',
      faq4A:
        'macOS (Apple Silicon & Intel Universal), Windows (x64 & ARM64) und Linux (AppImage, .deb, .rpm). Nativ gebaut mit Tauri 2, Rust und Angular 22.',
      footerLicense: 'MIT-Lizenz © 2026 Marc Kronberg',
      footerAllProducts: 'Alle Produkte',
      footerReleases: 'Releases',
    },
    fr: {
      pageTitle: 'Tool Commander — Une boîte à outils tray native pour les 13 apps Commander',
      metaDescription:
        'Découvrez, installez avec vérification SHA-256, mettez à jour en un clic, restaurez instantanément et lancez les 13 applications de bureau Commander depuis la barre des menus.',
      skipLink: 'Aller au contenu principal',
      navAria: 'Navigation principale',
      navShowcase: 'Interactif',
      navApps: '13 Apps',
      navSecurity: 'Sécurité',
      navFeatures: 'Fonctionnalités',
      navFaq: 'FAQ',
      navDownload: 'Télécharger',
      themeToggleAria: 'Changer le thème',
      langLabel: 'Langue',
      heroEyebrow: 'Tauri 2 · Angular 22 · Rust · macOS, Windows et Linux',
      heroTitle: 'Une boîte à outils native pour vos 13 apps Commander.',
      heroLead:
        'Détectez vos installations locales, récupérez des releases GitHub vérifiées par SHA-256, mettez à jour en un clic, conservez plusieurs versions pour un rollback instantané et ouvrez vos dépôts Git.',
      heroDownload: 'Télécharger la dernière version',
      heroExploreSuite: 'Découvrir les 13 apps',
      heroGithub: 'Voir sur GitHub',
      metricAppsLabel: 'Apps intégrées',
      metricVerifyLabel: 'Intégrité',
      metricRollbackLabel: 'Rollback',
      metricRollbackVal: '1 clic',
      metricPollingLabel: 'Polling inactif',
      stageClickHint:
        'Capture interactive — cliquez sur une application dans la fenêtre pour ouvrir sa page produit',
      stageViewsAria: 'Vues de capture',
      viewTools: 'Les 13 Apps',
      viewProjects: 'Projects Hub',
      viewPopover: 'Popover Tray',
      tourPause: 'Pause',
      tourPlay: 'Lire',
      tourPauseAria: 'Mettre la visite interactive en pause',
      tourPlayAria: 'Lancer la visite interactive',
      heroShotAlt:
        'Tool Commander affichant les 13 applications Commander ; cliquez sur une ligne pour ouvrir sa page',
      projectsShotAlt: 'Tool Commander Projects Hub avec dépôts Git locaux et badges de branches',
      popoverShotAlt: 'Popover compact de la barre de menus',
      hotspotNavAria: 'Applications Commander dans la capture',
      openPage: 'Ouvrir',
      inspectorVisit: 'Voir la page produit',
      popoverNoteTitle: 'Toujours à un clic dans la barre des menus',
      popoverNoteBody:
        'Ouvrez Tool Commander depuis la barre des menus macOS ou la zone de notification Windows/Linux, lancez vos outils favoris en moins d’une seconde, sans aucun polling en veille.',
      popoverB1: 'Popover compact 440×680 ou fenêtre de bureau complète',
      popoverB2: 'Raccourci global et recherche floue instantanée (⌘K)',
      popoverB3: 'Épinglage en tête pour garder vos outils quotidiens accessibles',
      step1Title: 'Cliquez dans la capture',
      step1Desc:
        'Les 13 apps sont réunies dans un catalogue — cliquez sur une ligne pour ouvrir sa page dédiée.',
      step2Title: 'Vérification SHA-256',
      step2Desc: 'Chaque archive est contrôlée en flux contre le fichier SHA256SUMS.txt officiel.',
      step3Title: 'Rollback instantané',
      step3Desc: 'Conservez les versions précédentes côte à côte et revenez en arrière en un clic.',
      step4Title: 'Projects Hub & Popover',
      step4Desc: 'Accédez à vos dépôts Git locaux avec badges de branche et app préférée.',
      appsEyebrow: 'Écosystème Commander',
      appsHeading: 'Les 13 applications Commander intégrées',
      appsLead:
        'Préconfigurées d’emblée — plus 4 apps compagnons Dev Commander et la prise en charge de tout dépôt GitHub personnalisé.',
      catFilterAria: 'Filtrer par catégorie',
      catAll: 'Toutes (13)',
      catIde: 'IDE & Code',
      catFiles: 'Fichiers & Éditeur',
      catData: 'Données & Logs',
      catDesign: 'Design',
      catOps: 'Réseau & Système',
      catMedia: 'Médias',
      appDevCommander:
        'IDE multiplateforme avec Super-Editor, LSP, Git-Browser et CLI {{code:dc}}.',
      appLogCommander: 'Visionneuse de logs en direct avec pipelines de filtres et sidecar MCP.',
      appSchemaCommander: 'Client SQL moderne et explorateur de bases avec versions vérifiées.',
      appColorCommander: 'Palettes de couleurs, conversions et studio de contraste WCAG.',
      appScreenshotCommander:
        "Outil rapide de capture d'écran et d'annotation avec texte, surlignages, flèches et traits à main levée.",
      appAppIconic: 'Compositeur Apple {{code:.icon}} multicouche avec support Dev-Workspace.',
      appNetworkCommander: 'Scanner LAN, test de débit et boîte à outils d’analyse de paquets.',
      appFilesAndFolders: 'Gestionnaire de fichiers à double panneau orienté clavier.',
      appEditlicious: 'Éditeur de texte sobre et ultra-rapide pour fichiers multi-gigaoctets.',
      appTaskCommander:
        'Moniteur système et processus en temps réel pour CPU, GPU, RAM, disque et réseau.',
      appComicCommander:
        'Navigateur de BD avec grille de couvertures, étagère et lecteur intégré pour CBZ, CBR, CB7 et PDF.',
      appFlacCommander:
        'Lecteur de musique avec 47 skins, lecture sans blanc et moteur audio natif.',
      appPhotoCommander:
        'Visionneuse de photos rapide en lecture seule avec RAW et HEIC, données de prise de vue et histogramme.',
      tagIde: 'IDE & IA · +4 Compagnons',
      tagLogs: 'Logs Live & MCP',
      tagSql: 'SQL & Studio ER',
      tagColor: 'Tokens CSS & Contraste',
      tagShot: 'Capture & Annotation',
      tagIcon: 'Compositeur Apple .icon',
      tagNet: 'LAN & Analyse paquets',
      tagFnf: 'Double panneau',
      tagEdit: 'Éditeur Multi-Go',
      tagTask: 'Télémétrie & 17 Thèmes',
      tagComic: 'Couvertures & lecteur',
      tagFlac: '47 skins & sans blanc',
      tagPhoto: 'Lecture seule',
      secEyebrow: 'Pipeline Zero-Trust',
      secHeading: 'Chaque installation passe cinq contrôles natifs en Rust.',
      secLead: 'Aucun script opaque, aucun écrasement silencieux d’une application active.',
      pipe1Title: 'Liste blanche HTTPS',
      pipe1Desc: 'Téléchargements limités aux hôtes HTTPS GitHub Releases vérifiés.',
      pipe2Title: 'SHA-256 en continu',
      pipe2Desc: 'Vérification en flux contre {{code:SHA256SUMS.txt}}.',
      pipe3Title: 'Garde Zip/Tar-Slip',
      pipe3Desc: 'Bloque les traversées de chemin et liens symboliques dangereux.',
      pipe4Title: 'Garde d’app active',
      pipe4Desc: 'Détecte les processus en cours avant tout remplacement.',
      pipe5Title: 'Rollback atomique',
      pipe5Desc: 'Conserve les anciennes versions prêtes à être réactivées.',
      featuresEyebrow: 'Conçu pour la vitesse',
      featuresHeading: 'Conçu pour la vitesse et la sécurité au quotidien',
      featTrayTitle: 'Popover barre de menus & fenêtre complète',
      featTrayDesc:
        'Reste discret dans la barre d’état sans polling inactif. Basculez à tout moment entre le popover 460×680 et la fenêtre complète.',
      featSecurityTitle: 'Installations vérifiées SHA-256 & rollback',
      featSecurityDesc:
        'Liste blanche HTTPS stricte, vérification {{code:SHA256SUMS.txt}} en streaming, protection Tar/Zip-Slip et rollback instantané.',
      featProjectsTitle: 'Projects Hub & branches Git',
      featProjectsDesc:
        'Réunit les espaces de travail récents et dépôts Git locaux avec badges de branche.',
      featDevTitle: 'Scripts Shell, mode Dev & apps personnalisées',
      featDevDesc:
        'Générez des wrappers {{code:PATH}}, installez la CLI {{code:dc}} et détectez vos dépôts GitHub.',
      keysHeading: 'Navigation clavier',
      keySearch: 'Filtrer apps & projets',
      keyTabs: 'Changer d’onglet',
      keyRefresh: 'Vérifier les releases GitHub',
      keyLaunch: 'Lancer l’outil sélectionné',
      faqEyebrow: 'Questions fréquentes',
      faqHeading: 'Bon à savoir',
      faq1Q: 'Y a-t-il des démons en arrière-plan ou de la télémétrie ?',
      faq1A: 'Non. Zéro télémétrie, aucun compte cloud et zéro polling au repos.',
      faq2Q: 'Puis-je ajouter mes propres dépôts GitHub ?',
      faq2A: 'Oui, dans Paramètres → Apps personnalisées, collez n’importe quelle URL GitHub.',
      faq3Q: 'Comment fonctionne le rollback instantané ?',
      faq3A:
        'Chaque version réside dans son propre dossier versionné et peut être réactivée instantanément.',
      faq4Q: 'Quelles plateformes sont prises en charge ?',
      faq4A: 'macOS (Universal), Windows (x64/ARM64) et Linux (AppImage, .deb, .rpm).',
      footerLicense: 'Licence MIT © 2026 Marc Kronberg',
      footerAllProducts: 'Tous les produits',
      footerReleases: 'Versions',
    },
    es: {
      pageTitle: 'Tool Commander — Una caja de herramientas nativa para las 13 apps Commander',
      metaDescription:
        'Descubre, instala con verificación SHA-256, actualiza con un clic, revierte al instante y abre las 13 apps de escritorio Commander desde la bandeja del sistema.',
      skipLink: 'Saltar al contenido principal',
      navAria: 'Navegación principal',
      navShowcase: 'Interactivo',
      navApps: '13 Apps',
      navSecurity: 'Seguridad',
      navFeatures: 'Funciones',
      navFaq: 'FAQ',
      navDownload: 'Descargar',
      themeToggleAria: 'Cambiar tema de color',
      langLabel: 'Idioma',
      heroEyebrow: 'Tauri 2 · Angular 22 · Rust · macOS, Windows y Linux',
      heroTitle: 'Una caja de herramientas nativa para tus 13 apps Commander.',
      heroLead:
        'Detecta instalaciones locales, descarga lanzamientos verificados con SHA-256, actualiza con un clic, guarda versiones paralelas para rollback y entra directo a tus repositorios Git.',
      heroDownload: 'Descargar última versión',
      heroExploreSuite: 'Ver las 13 apps',
      heroGithub: 'Ver en GitHub',
      metricAppsLabel: 'Apps integradas',
      metricVerifyLabel: 'Integridad',
      metricRollbackLabel: 'Rollback',
      metricRollbackVal: '1 clic',
      metricPollingLabel: 'Sondeo inactivo',
      stageClickHint:
        'Captura interactiva — haz clic en cualquier app dentro de la ventana para abrir su página',
      stageViewsAria: 'Vistas de captura',
      viewTools: 'Las 13 Apps',
      viewProjects: 'Projects Hub',
      viewPopover: 'Popover Bandeja',
      tourPause: 'Pausa',
      tourPlay: 'Reproducir',
      tourPauseAria: 'Pausar recorrido interactivo',
      tourPlayAria: 'Reproducir recorrido interactivo',
      heroShotAlt:
        'Tool Commander mostrando las 13 apps Commander; haz clic en una fila para abrir su página',
      projectsShotAlt: 'Projects Hub de Tool Commander con repositorios Git y ramas',
      popoverShotAlt: 'Popover compacto en la barra de menús',
      hotspotNavAria: 'Apps Commander dentro de la captura',
      openPage: 'Abrir página',
      inspectorVisit: 'Visitar página',
      popoverNoteTitle: 'Siempre a un clic en tu barra de menús',
      popoverNoteBody:
        'Abre Tool Commander desde la barra de menús en macOS o la bandeja en Windows/Linux, abre tus apps fijadas al instante y sin sondeo en reposo.',
      popoverB1: 'Popover compacto 440×680 o ventana completa',
      popoverB2: 'Atajo global y búsqueda instantánea (⌘K)',
      popoverB3: 'Fija tus herramientas diarias en la parte superior',
      step1Title: 'Haz clic en la captura',
      step1Desc:
        'Las 13 apps en un catálogo — haz clic directamente en la imagen para ir a cada herramienta.',
      step2Title: 'Verificación SHA-256',
      step2Desc: 'Cada archivo se verifica en streaming con SHA256SUMS.txt antes de instalarse.',
      step3Title: 'Rollback instantáneo',
      step3Desc: 'Conserva versiones anteriores en paralelo y vuelve atrás con un solo clic.',
      step4Title: 'Projects Hub y Popover',
      step4Desc: 'Abre repositorios Git locales con insignias de rama y app preferida.',
      appsEyebrow: 'Ecosistema Commander',
      appsHeading: 'Las 13 apps Commander integradas',
      appsLead:
        'Preconfiguradas de fábrica — más 4 apps complementarias de Dev Commander y soporte para repositorios GitHub propios.',
      catFilterAria: 'Filtrar por categoría',
      catAll: 'Todas (13)',
      catIde: 'IDE y Código',
      catFiles: 'Archivos y Editor',
      catData: 'Datos y Logs',
      catDesign: 'Diseño',
      catOps: 'Red y Sistema',
      catMedia: 'Multimedia',
      appDevCommander: 'IDE multiplataforma con Super-Editor, LSP, Git-Browser y CLI {{code:dc}}.',
      appLogCommander: 'Visor de registros en vivo con pipelines de filtros y sidecar MCP.',
      appSchemaCommander: 'Cliente SQL moderno y explorador de bases con versiones verificadas.',
      appColorCommander: 'Paletas de colores, conversiones y estudio de contraste WCAG.',
      appScreenshotCommander:
        'Herramienta rápida de capturas de pantalla y anotaciones con texto, resaltados, flechas y líneas a mano alzada.',
      appAppIconic: 'Compositor Apple {{code:.icon}} multicapa con soporte Dev-Workspace.',
      appNetworkCommander: 'Escáner LAN, prueba de velocidad y análisis de paquetes.',
      appFilesAndFolders: 'Gestor de archivos de doble panel centrado en el teclado.',
      appEditlicious: 'Editor de texto sereno y ultrarrápido para archivos de varios gigabytes.',
      appTaskCommander:
        'Monitor de sistema y procesos en tiempo real para CPU, GPU, RAM, disco y red.',
      appComicCommander:
        'Explorador de cómics con cuadrícula de portadas, estantería y lector integrado para CBZ, CBR, CB7 y PDF.',
      appFlacCommander:
        'Reproductor de música con 47 skins, reproducción sin pausas y motor de audio nativo.',
      appPhotoCommander:
        'Visor de fotos rápido de solo lectura con RAW y HEIC, datos de cámara e histograma.',
      tagIde: 'IDE e IA · +4 Complementos',
      tagLogs: 'Logs en vivo y MCP',
      tagSql: 'SQL y Estudio ER',
      tagColor: 'Tokens CSS y Contraste',
      tagShot: 'Captura y Anotación',
      tagIcon: 'Compositor Apple .icon',
      tagNet: 'LAN y Paquetes',
      tagFnf: 'Doble Panel',
      tagEdit: 'Editor Multi-GB',
      tagTask: 'Telemetría y 17 Temas',
      tagComic: 'Portadas y lector',
      tagFlac: '47 skins sin pausas',
      tagPhoto: 'Solo lectura',
      secEyebrow: 'Pipeline Zero-Trust',
      secHeading: 'Cada instalación supera cinco controles nativos en Rust.',
      secLead: 'Sin scripts ocultos ni sobrescrituras de apps en ejecución.',
      pipe1Title: 'Lista blanca HTTPS',
      pipe1Desc: 'Descargas limitadas exclusivamente a hosts HTTPS oficiales de GitHub.',
      pipe2Title: 'SHA-256 en streaming',
      pipe2Desc: 'Verifica el resumen en vivo contra {{code:SHA256SUMS.txt}}.',
      pipe3Title: 'Protección Zip/Tar-Slip',
      pipe3Desc: 'Bloquea rutas maliciosas y enlaces simbólicos inseguros.',
      pipe4Title: 'Control de ejecución',
      pipe4Desc: 'Detecta procesos activos antes de reemplazar binarios.',
      pipe5Title: 'Rollback atómico',
      pipe5Desc: 'Mantiene versiones anteriores listas para revertir al instante.',
      featuresEyebrow: 'Velocidad diaria',
      featuresHeading: 'Diseñado para velocidad y seguridad diarias',
      featTrayTitle: 'Popover de bandeja y ventana completa',
      featTrayDesc:
        'Vive discretamente en la bandeja sin sondeo en reposo. Alterna entre popover 460×680 y ventana completa.',
      featSecurityTitle: 'Instalaciones verificadas SHA-256 y rollback',
      featSecurityDesc:
        'Lista blanca HTTPS, verificación {{code:SHA256SUMS.txt}}, protección Tar/Zip-Slip y rollback instantáneo.',
      featProjectsTitle: 'Projects Hub y ramas Git',
      featProjectsDesc:
        'Reúne workspaces recientes y repositorios Git locales con insignias de rama.',
      featDevTitle: 'Scripts de shell, modo Dev y apps personalizadas',
      featDevDesc:
        'Genera wrappers en {{code:PATH}}, instala la CLI {{code:dc}} y añade repositorios propios.',
      keysHeading: 'Control con teclado',
      keySearch: 'Filtrar apps y proyectos',
      keyTabs: 'Cambiar de pestaña',
      keyRefresh: 'Comprobar lanzamientos GitHub',
      keyLaunch: 'Abrir herramienta seleccionada',
      faqEyebrow: 'Preguntas frecuentes',
      faqHeading: 'Información útil',
      faq1Q: '¿Ejecuta demonios en segundo plano o telemetría?',
      faq1A: 'No. Cero telemetría, cero cuentas en la nube y cero sondeo en reposo.',
      faq2Q: '¿Puedo añadir mis propias apps de GitHub?',
      faq2A: 'Sí. En Ajustes → Apps personalizadas pega cualquier URL de GitHub.',
      faq3Q: '¿Cómo funciona el rollback instantáneo?',
      faq3A:
        'Cada versión vive en su propia carpeta y se reactiva al instante sin descargar de nuevo.',
      faq4Q: '¿Qué sistemas operativos soporta?',
      faq4A: 'macOS (Universal), Windows (x64/ARM64) y Linux (AppImage, .deb, .rpm).',
      footerLicense: 'Licencia MIT © 2026 Marc Kronberg',
      footerAllProducts: 'Todos los productos',
      footerReleases: 'Lanzamientos',
    },
    pl: {
      pageTitle: 'Tool Commander — Natywny menedżer w zasobniku dla 13 aplikacji Commander',
      metaDescription:
        'Wykrywaj, instaluj z weryfikacją SHA-256, aktualizuj jednym kliknięciem, przywracaj starsze wersje i uruchamiaj wszystkie 13 aplikacji Commander z jednego miejsca.',
      skipLink: 'Przejdź do głównej treści',
      navAria: 'Nawigacja główna',
      navShowcase: 'Interaktywnie',
      navApps: '13 Aplikacji',
      navSecurity: 'Bezpieczeństwo',
      navFeatures: 'Funkcje',
      navFaq: 'FAQ',
      navDownload: 'Pobierz',
      themeToggleAria: 'Przełącz motyw kolorystyczny',
      langLabel: 'Język',
      heroEyebrow: 'Tauri 2 · Angular 22 · Rust · macOS, Windows i Linux',
      heroTitle: 'Jeden natywny menedżer dla wszystkich 13 aplikacji Commander.',
      heroLead:
        'Wykrywaj lokalne instalacje, pobieraj wydania GitHub z kontrolą SHA-256, aktualizuj jednym kliknięciem, zachowuj wersje do rollbacku i otwieraj repozytoria Git.',
      heroDownload: 'Pobierz najnowsze wydanie',
      heroExploreSuite: 'Poznaj wszystkie 13 aplikacji',
      heroGithub: 'Zobacz na GitHubie',
      metricAppsLabel: 'Wbudowane aplikacje',
      metricVerifyLabel: 'Integralność',
      metricRollbackLabel: 'Rollback wersji',
      metricRollbackVal: '1 klik',
      metricPollingLabel: 'Odpytywanie w tle',
      stageClickHint:
        'Interaktywny zrzut — kliknij dowolną aplikację w oknie, aby przejść do jej strony',
      stageViewsAria: 'Widoki zrzutu ekranu',
      viewTools: '13 Aplikacji',
      viewProjects: 'Projects Hub',
      viewPopover: 'Popover w zasobniku',
      tourPause: 'Pauza',
      tourPlay: 'Odtwórz',
      tourPauseAria: 'Wstrzymaj interaktywną prezentację',
      tourPlayAria: 'Uruchom interaktywną prezentację',
      heroShotAlt:
        'Tool Commander pokazujący 13 aplikacji Commander; kliknij wiersz, aby otworzyć stronę produktu',
      projectsShotAlt: 'Projects Hub w Tool Commander z lokalnymi repozytoriami Git',
      popoverShotAlt: 'Kompaktowy popover w pasku menu',
      hotspotNavAria: 'Aplikacje Commander na zrzucie ekranu',
      openPage: 'Otwórz stronę',
      inspectorVisit: 'Przejdź do strony',
      popoverNoteTitle: 'Zawsze pod ręką w pasku menu',
      popoverNoteBody:
        'Otwórz Tool Commander z paska menu macOS lub zasobnika Windows/Linux, uruchom przypięte aplikacje w ułamku sekundy bez obciążenia w tle.',
      popoverB1: 'Kompaktowy popover 440×680 lub pełne okno',
      popoverB2: 'Globalny skrót klawiszowy i szybkie wyszukiwanie (⌘K)',
      popoverB3: 'Przypinanie ulubionych aplikacji na górze listy',
      step1Title: 'Kliknij aplikację na ekranie',
      step1Desc:
        'Wszystkie 13 narzędzi w jednym katalogu — kliknij w zrzucie, aby przejść na stronę narzędzia.',
      step2Title: 'Wydania z SHA-256',
      step2Desc: 'Każde archiwum jest weryfikowane strumieniowo względem SHA256SUMS.txt.',
      step3Title: 'Natychmiastowy rollback',
      step3Desc: 'Przechowuj równoległe wersje i cofaj aktualizację jednym kliknięciem.',
      step4Title: 'Projects Hub i Popover',
      step4Desc: 'Szybki dostęp do lokalnych repozytoriów Git i preferowanych narzędzi.',
      appsEyebrow: 'Ekosystem Commander',
      appsHeading: 'Wszystkie 13 wbudowanych aplikacji Commander',
      appsLead:
        'Gotowe od razu po instalacji — plus 4 aplikacje towarzyszące Dev Commander i obsługa własnych repozytoriów GitHub.',
      catFilterAria: 'Filtruj według kategorii',
      catAll: 'Wszystkie (13)',
      catIde: 'IDE i Kod',
      catFiles: 'Pliki i Edytor',
      catData: 'Dane i Logi',
      catDesign: 'Design',
      catOps: 'Sieć i System',
      catMedia: 'Multimedia',
      appDevCommander:
        'Wieloplatformowe IDE z Super-Editorem, LSP, Git-Browserem i CLI {{code:dc}}.',
      appLogCommander: 'Przeglądarka logów na żywo z potokami filtrów i sidecarem MCP.',
      appSchemaCommander: 'Nowoczesny klient SQL i eksplorator baz ze zweryfikowanymi wydaniami.',
      appColorCommander: 'Palety kolorów, konwersje i studio kontrastu WCAG.',
      appScreenshotCommander:
        'Szybki pomocnik do zrzutów ekranu i adnotacji z tekstem, zakreśleniami, strzałkami i liniami odręcznymi.',
      appAppIconic: 'Wielowarstwowy kompozytor Apple {{code:.icon}} z trybem Dev-Workspace.',
      appNetworkCommander: 'Skaner LAN, test prędkości i zestaw do inspekcji pakietów.',
      appFilesAndFolders: 'Dwupanelowy menedżer plików nastawiony na klawiaturę dla programistów.',
      appEditlicious: 'Spokojny, błyskawiczny edytor tekstu do wielogigabajtowych plików.',
      appTaskCommander:
        'Monitor systemu i procesów w czasie rzeczywistym dla CPU, GPU, RAM, dysku i sieci.',
      appComicCommander:
        'Przeglądarka komiksów z siatką okładek, półką i wbudowanym czytnikiem CBZ, CBR, CB7 i PDF.',
      appFlacCommander:
        'Odtwarzacz muzyki z 47 skórkami, odtwarzaniem bez przerw i natywnym silnikiem audio.',
      appPhotoCommander:
        'Szybka przeglądarka zdjęć tylko do odczytu z RAW i HEIC, danymi aparatu i histogramem.',
      tagIde: 'IDE & AI · +4 Aplikacje',
      tagLogs: 'Logi na żywo & MCP',
      tagSql: 'SQL & Studio ER',
      tagColor: 'Tokeny CSS & Kontrast',
      tagShot: 'Zrzuty i Adnotacje',
      tagIcon: 'Edytor Apple .icon',
      tagNet: 'LAN i Pakiety',
      tagFnf: 'Dwupanelowy Menedżer',
      tagEdit: 'Edytor Multi-GB',
      tagTask: 'Telemetria i 17 Motywów',
      tagComic: 'Okładki i czytnik',
      tagFlac: '47 skórek, bez przerw',
      tagPhoto: 'Tylko do odczytu',
      secEyebrow: 'Bezpieczny potok aktualizacji',
      secHeading: 'Każda instalacja przechodzi pięć natywnych bramek w Rust.',
      secLead: 'Bez niezweryfikowanych skryptów i bez nadpisywania uruchomionych aplikacji.',
      pipe1Title: 'Allowlista HTTPS',
      pipe1Desc: 'Pobieranie wyłącznie ze zweryfikowanych hostów GitHub Releases.',
      pipe2Title: 'Strumieniowe SHA-256',
      pipe2Desc: 'Kontrola sumy kontrolnej na podstawie {{code:SHA256SUMS.txt}}.',
      pipe3Title: 'Ochrona Zip/Tar-Slip',
      pipe3Desc: 'Blokuje ucieczki poza katalog i niebezpieczne dowiązania.',
      pipe4Title: 'Strażnik procesów',
      pipe4Desc: 'Wykrywa działające aplikacje przed podmianą plików.',
      pipe5Title: 'Atomowy rollback',
      pipe5Desc: 'Zachowuje starsze wersje gotowe do przywrócenia jednym kliknięciem.',
      featuresEyebrow: 'Stworzony dla szybkości',
      featuresHeading: 'Zaprojektowany z myślą o szybkości i bezpieczeństwie',
      featTrayTitle: 'Popover w zasobniku i pełne okno',
      featTrayDesc:
        'Działa cicho w zasobniku bez odpytywania w tle. Przełączaj między popoverem 460×680 a pełnym oknem.',
      featSecurityTitle: 'Instalacje z weryfikacją SHA-256 i rollback',
      featSecurityDesc:
        'Lista hostów HTTPS, weryfikacja {{code:SHA256SUMS.txt}}, ochrona Tar/Zip-Slip i natychmiastowy rollback.',
      featProjectsTitle: 'Projects Hub i gałęzie Git',
      featProjectsDesc:
        'Łączy ostatnie przestrzenie robocze i lokalne repozytoria Git z etykietami gałęzi.',
      featDevTitle: 'Skrypty powłoki, tryb Dev i własne aplikacje',
      featDevDesc:
        'Generuj wrappery {{code:PATH}}, instaluj CLI {{code:dc}} i dodawaj własne repozytoria GitHub.',
      keysHeading: 'Obsługa klawiaturą',
      keySearch: 'Filtruj aplikacje i projekty',
      keyTabs: 'Przełączaj zakładki',
      keyRefresh: 'Sprawdź wydania GitHub',
      keyLaunch: 'Uruchom wybrane narzędzie',
      faqEyebrow: 'Pytania i odpowiedzi',
      faqHeading: 'Warto wiedzieć',
      faq1Q: 'Czy działają demony w tle lub telemetria?',
      faq1A: 'Nie. Zero telemetrii, brak kont w chmurze i brak odpytywania w stanie bezczynności.',
      faq2Q: 'Czy mogę dodać własne aplikacje z GitHuba?',
      faq2A: 'Tak, w Ustawienia → Własne aplikacje wklej adres URL repozytorium GitHub.',
      faq3Q: 'Jak działa natychmiastowy rollback?',
      faq3A:
        'Każde wydanie znajduje się w osobnym folderze wersji i może zostać przywrócone bez ponownego pobierania.',
      faq4Q: 'Jakie systemy są obsługiwane?',
      faq4A: 'macOS (Universal), Windows (x64/ARM64) oraz Linux (AppImage, .deb, .rpm).',
      footerLicense: 'Licencja MIT © 2026 Marc Kronberg',
      footerAllProducts: 'Wszystkie produkty',
      footerReleases: 'Wydania',
    },
    ru: {
      pageTitle: 'Tool Commander — Единый нативный менеджер для всех 13 приложений Commander',
      metaDescription:
        'Находите, устанавливайте с проверкой SHA-256, обновляйте в один клик, мгновенно откатывайте и запускайте все 13 приложений Commander из системного трея.',
      skipLink: 'Перейти к основному содержанию',
      navAria: 'Основная навигация',
      navShowcase: 'Интерактив',
      navApps: '13 Приложений',
      navSecurity: 'Безопасность',
      navFeatures: 'Возможности',
      navFaq: 'FAQ',
      navDownload: 'Скачать',
      themeToggleAria: 'Переключить тему оформления',
      langLabel: 'Язык',
      heroEyebrow: 'Tauri 2 · Angular 22 · Rust · macOS, Windows и Linux',
      heroTitle: 'Единый нативный менеджер в трее для всех 13 приложений Commander.',
      heroLead:
        'Обнаруживайте локальные установки, загружайте релизы GitHub с проверкой SHA-256, обновляйте в один клик, храните версии для мгновенного отката и открывайте свои Git-проекты.',
      heroDownload: 'Скачать последний релиз',
      heroExploreSuite: 'Все 13 приложений',
      heroGithub: 'Открыть на GitHub',
      metricAppsLabel: 'Приложений в наборе',
      metricVerifyLabel: 'Проверка целостности',
      metricRollbackLabel: 'Откат версии',
      metricRollbackVal: '1 клик',
      metricPollingLabel: 'Фоновый опрос',
      stageClickHint:
        'Интерактивный скриншот — нажмите на любую строку приложения, чтобы открыть его страницу',
      stageViewsAria: 'Режимы просмотра скриншота',
      viewTools: 'Все 13 приложений',
      viewProjects: 'Projects Hub',
      viewPopover: 'Поповер в трее',
      tourPause: 'Пауза',
      tourPlay: 'Запуск',
      tourPauseAria: 'Приостановить интерактивный обзор',
      tourPlayAria: 'Запустить интерактивный обзор',
      heroShotAlt:
        'Tool Commander со всеми 13 приложениями Commander; нажмите на строку, чтобы перейти на страницу продукта',
      projectsShotAlt: 'Projects Hub с локальными Git-репозиториями и ветками',
      popoverShotAlt: 'Компактный поповер в системном трее',
      hotspotNavAria: 'Приложения Commander на скриншоте',
      openPage: 'Открыть',
      inspectorVisit: 'На страницу продукта',
      popoverNoteTitle: 'Всегда в одном клике в строке меню',
      popoverNoteBody:
        'Открывайте Tool Commander из строки меню macOS или системного трея Windows/Linux, запускайте закреплённые приложения за долю секунды без фоновой нагрузки.',
      popoverB1: 'Компактный поповер 440×680 или полноценное окно',
      popoverB2: 'Глобальная горячая клавиша и мгновенный поиск (⌘K)',
      popoverB3: 'Закрепление нужных инструментов вверху списка',
      step1Title: 'Кликайте прямо в скриншоте',
      step1Desc:
        'Все 13 инструментов в едином каталоге — нажмите на любую строку, чтобы перейти на страницу приложения.',
      step2Title: 'Проверка SHA-256',
      step2Desc: 'Каждый архив сверяется на лету с официальным файлом SHA256SUMS.txt.',
      step3Title: 'Мгновенный откат',
      step3Desc: 'Предыдущие версии сохраняются рядом и возвращаются одним нажатием.',
      step4Title: 'Projects Hub и поповер',
      step4Desc: 'Мгновенный переход в локальные Git-репозитории с привязкой к нужной IDE.',
      appsEyebrow: 'Экосистема Commander',
      appsHeading: 'Все 13 встроенных приложений Commander',
      appsLead:
        'Настроены из коробки — плюс 4 приложения-компаньона Dev Commander и поддержка любых собственных GitHub-репозиториев.',
      catFilterAria: 'Фильтр по категориям',
      catAll: 'Все (13)',
      catIde: 'IDE и код',
      catFiles: 'Файлы и редактор',
      catData: 'Данные и логи',
      catDesign: 'Дизайн',
      catOps: 'Сеть и система',
      catMedia: 'Медиа',
      appDevCommander: 'Кроссплатформенная IDE с Super-Editor, LSP, Git-Browser и CLI {{code:dc}}.',
      appLogCommander: 'Просмотрщик логов в реальном времени с фильтрами и MCP-сайдкаром.',
      appSchemaCommander: 'Современный SQL-клиент и обозреватель БД с проверенными релизами.',
      appColorCommander: 'Цветовые палитры, конвертация и студия контрастности WCAG.',
      appScreenshotCommander:
        'Быстрый инструмент для снимков экрана и пометок с текстом, маркером, стрелками и линиями от руки.',
      appAppIconic: 'Многослойный редактор Apple {{code:.icon}} с поддержкой Dev-Workspace.',
      appNetworkCommander: 'LAN-сканер, тест скорости и инструменты анализа пакетов.',
      appFilesAndFolders: 'Двухпанельный файловый менеджер с приоритетом клавиатуры.',
      appEditlicious: 'Спокойный сверхбыстрый текстовый редактор для многогигабайтных файлов.',
      appTaskCommander:
        'Монитор системы и процессов в реальном времени для CPU, GPU, RAM, дисков и сети.',
      appComicCommander:
        'Браузер комиксов с сеткой обложек, полкой и встроенной читалкой для CBZ, CBR, CB7 и PDF.',
      appFlacCommander:
        'Музыкальный плеер с 47 скинами, воспроизведением без пауз и нативным аудиодвижком.',
      appPhotoCommander:
        'Быстрый просмотрщик фото только для чтения с RAW и HEIC, данными камеры и гистограммой.',
      tagIde: 'IDE и ИИ · +4 компаньона',
      tagLogs: 'Логи Live и MCP',
      tagSql: 'SQL и ER-студия',
      tagColor: 'CSS-токены и контраст',
      tagShot: 'Скриншоты и пометки',
      tagIcon: 'Редактор Apple .icon',
      tagNet: 'LAN и анализ пакетов',
      tagFnf: 'Две панели',
      tagEdit: 'Редактор Multi-GB',
      tagTask: 'Телеметрия и 17 тем',
      tagComic: 'Обложки и чтение',
      tagFlac: '47 скинов без пауз',
      tagPhoto: 'Только чтение',
      secEyebrow: 'Конвейер безопасности Zero-Trust',
      secHeading: 'Каждая установка проходит пять нативных проверок на Rust.',
      secLead: 'Никаких непроверенных скриптов и тихой перезаписи запущенных приложений.',
      pipe1Title: 'Белый список HTTPS',
      pipe1Desc: 'Загрузка только с проверенных HTTPS-хостов GitHub Releases.',
      pipe2Title: 'Потоковый SHA-256',
      pipe2Desc: 'Сверка хэша на лету с {{code:SHA256SUMS.txt}}.',
      pipe3Title: 'Защита Zip/Tar-Slip',
      pipe3Desc: 'Блокирует выход за пределы каталога и опасные симлинки.',
      pipe4Title: 'Контроль процессов',
      pipe4Desc: 'Проверяет активные приложения перед обновлением файлов.',
      pipe5Title: 'Атомарный откат',
      pipe5Desc: 'Сохраняет предыдущие версии для мгновенного возврата.',
      featuresEyebrow: 'Создано для скорости',
      featuresHeading: 'Создано для ежедневной скорости и безопасности',
      featTrayTitle: 'Поповер в трее и полное окно',
      featTrayDesc:
        'Тихо работает в трее без фонового опроса. Мгновенно переключайтесь между поповером 460×680 и полным окном.',
      featSecurityTitle: 'Проверка SHA-256 и мгновенный откат',
      featSecurityDesc:
        'Белый список HTTPS, проверка {{code:SHA256SUMS.txt}}, защита Tar/Zip-Slip и быстрый откат.',
      featProjectsTitle: 'Projects Hub и ветки Git',
      featProjectsDesc:
        'Объединяет недавние рабочие пространства и локальные Git-репозитории с бейджами веток.',
      featDevTitle: 'Shell-скрипты, Dev-режим и свои приложения',
      featDevDesc:
        'Создавайте обёртки {{code:PATH}}, устанавливайте CLI {{code:dc}} и подключайте свои GitHub-репозитории.',
      keysHeading: 'Управление с клавиатуры',
      keySearch: 'Фильтр приложений и проектов',
      keyTabs: 'Переключение вкладок',
      keyRefresh: 'Проверить релизы GitHub',
      keyLaunch: 'Запустить выбранный инструмент',
      faqEyebrow: 'Вопросы и ответы',
      faqHeading: 'Полезно знать',
      faq1Q: 'Есть ли фоновые демоны или телеметрия?',
      faq1A: 'Нет. Ноль телеметрии, никаких облачных аккаунтов и нулевой фоновый опрос в простое.',
      faq2Q: 'Можно ли добавить собственные приложения с GitHub?',
      faq2A: 'Да. В Настройки → Свои приложения вставьте URL любого репозитория GitHub.',
      faq3Q: 'Как работает мгновенный откат версий?',
      faq3A:
        'Каждый релиз хранится в отдельной папке версии и активируется обратно без повторной загрузки.',
      faq4Q: 'Какие платформы поддерживаются?',
      faq4A: 'macOS (Universal), Windows (x64/ARM64) и Linux (AppImage, .deb, .rpm).',
      footerLicense: 'Лицензия MIT © 2026 Marc Kronberg',
      footerAllProducts: 'Все продукты',
      footerReleases: 'Релизы',
    },
  };

  let activeLang = 'en';

  function normalizeLang(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const base = raw.trim().toLowerCase().split(/[-_]/)[0];
    return SUPPORTED.includes(base) ? base : null;
  }

  function detectInitialLang() {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = normalizeLang(params.get('lang'));
      if (fromUrl) return fromUrl;
    } catch {
      // ignore
    }
    try {
      const fromStorage = normalizeLang(window.localStorage.getItem(STORAGE_KEY));
      if (fromStorage) return fromStorage;
    } catch {
      // ignore
    }
    const browserLangs =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    for (const candidate of browserLangs) {
      const match = normalizeLang(candidate);
      if (match) return match;
    }
    return 'en';
  }

  function renderRichText(element, template) {
    const tokenPattern = /\{\{code:([^}]+)\}\}/g;
    if (!tokenPattern.test(template)) {
      element.textContent = template;
      return;
    }
    tokenPattern.lastIndex = 0;
    const fragment = document.createDocumentFragment();
    let lastIndex = 0;
    let match = tokenPattern.exec(template);
    while (match !== null) {
      if (match.index > lastIndex) {
        fragment.appendChild(document.createTextNode(template.slice(lastIndex, match.index)));
      }
      const code = document.createElement('code');
      code.textContent = match[1];
      fragment.appendChild(code);
      lastIndex = match.index + match[0].length;
      match = tokenPattern.exec(template);
    }
    if (lastIndex < template.length) {
      fragment.appendChild(document.createTextNode(template.slice(lastIndex)));
    }
    element.replaceChildren(fragment);
  }

  window.__TC_I18N_GET__ = (key) => {
    const dict = TRANSLATIONS[activeLang] || TRANSLATIONS.en;
    return dict[key] ?? TRANSLATIONS.en[key] ?? '';
  };

  function applyLanguage(lang, persist) {
    activeLang = normalizeLang(lang) || 'en';
    const dict = TRANSLATIONS[activeLang] || TRANSLATIONS.en;

    document.documentElement.lang = activeLang;
    document.title = dict.pageTitle;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', dict.metaDescription);

    for (const el of document.querySelectorAll('[data-i18n]')) {
      const key = el.getAttribute('data-i18n');
      const value = key ? dict[key] : undefined;
      if (typeof value === 'string') renderRichText(el, value);
    }

    for (const el of document.querySelectorAll('[data-i18n-aria-label]')) {
      const key = el.getAttribute('data-i18n-aria-label');
      const value = key ? dict[key] : undefined;
      if (typeof value === 'string') el.setAttribute('aria-label', value);
    }

    for (const el of document.querySelectorAll('[data-i18n-alt]')) {
      const key = el.getAttribute('data-i18n-alt');
      const value = key ? dict[key] : undefined;
      if (typeof value === 'string') el.setAttribute('alt', value);
    }

    const select = document.getElementById('site-lang-select');
    if (select && select.value !== activeLang) select.value = activeLang;

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, activeLang);
      } catch {
        // ignore
      }
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('lang', activeLang);
        window.history.replaceState(null, '', url.toString());
      } catch {
        // ignore
      }
    }
  }

  function init() {
    applyLanguage(detectInitialLang(), false);
    const select = document.getElementById('site-lang-select');
    if (select) {
      select.addEventListener('change', (event) => {
        const next = event.target.value;
        if (
          document.startViewTransition &&
          !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
          document.startViewTransition(() => applyLanguage(next, true));
        } else {
          applyLanguage(next, true);
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
