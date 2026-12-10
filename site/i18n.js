(() => {
  'use strict';

  const STORAGE_KEY = 'tool-commander-site-lang';
  const SUPPORTED = ['en', 'de', 'fr', 'es', 'pl', 'ru'];

  const TRANSLATIONS = {
    en: {
      pageTitle: 'Tool Commander — Central Toolbox for Commander Desktop Apps',
      metaDescription:
        'Discover, install, update, roll back, and launch all Commander & Krocon desktop applications and projects from one fast native tray app.',
      skipLink: 'Skip to main content',
      navAria: 'Primary',
      navApps: 'Apps',
      navFeatures: 'Features',
      navDownload: 'Download',
      langLabel: 'Language',
      heroEyebrow: 'Tauri 2 · Angular 22 · macOS, Windows & Linux',
      heroTitle: 'One native tray toolbox for all your Commander apps.',
      heroLead:
        'Discover local installations, fetch verified GitHub releases with SHA-256 checks, update in one click, keep side-by-side versions for instant rollback, and jump straight into your Git repositories and recent workspaces.',
      heroDownload: 'Download Latest Release',
      heroGithub: 'View on GitHub',
      heroShotAlt:
        'Tool Commander showing installed Commander desktop apps, version rollback, and update banner',
      appsHeading: 'Built-in Commander Suite',
      appsLead:
        'All 10 Krocon desktop apps pre-configured out of the box — plus 4 Dev Commander companion apps and support for adding any custom GitHub desktop repository.',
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
      footerLicense: 'MIT License © 2026 Marc Kronberg',
    },
    de: {
      pageTitle: 'Tool Commander — Zentrale Toolbox für Commander-Desktop-Apps',
      metaDescription:
        'Entdecke, installiere, aktualisiere, rolle zurück und starte alle Commander- & Krocon-Desktop-Apps sowie lokale Projekte aus einer schnellen nativen Tray-App.',
      skipLink: 'Zum Hauptinhalt springen',
      navAria: 'Hauptbereich',
      navApps: 'Apps',
      navFeatures: 'Funktionen',
      navDownload: 'Download',
      langLabel: 'Sprache',
      heroEyebrow: 'Tauri 2 · Angular 22 · macOS, Windows & Linux',
      heroTitle: 'Eine native Tray-Toolbox für alle deine Commander-Apps.',
      heroLead:
        'Erkenne lokale Installationen, lade geprüfte GitHub-Releases mit SHA-256-Verifikation, aktualisiere mit einem Klick, behalte Vorversionen für sofortigen Rollback und springe direkt in deine Git-Repos und Workspaces.',
      heroDownload: 'Aktuelles Release laden',
      heroGithub: 'Auf GitHub ansehen',
      heroShotAlt:
        'Tool Commander mit installierten Commander-Desktop-Apps, Versions-Rollback und Update-Banner',
      appsHeading: 'Integrierte Commander-Suite',
      appsLead:
        'Alle 10 Krocon-Desktop-Apps direkt vorkonfiguriert — plus 4 Dev-Commander-Begleit-Apps und Unterstützung für beliebige eigene GitHub-Repositories.',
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
      footerLicense: 'MIT-Lizenz © 2026 Marc Kronberg',
    },
    fr: {
      pageTitle: 'Tool Commander — Boîte à outils centrale pour les apps Commander',
      metaDescription:
        'Découvrez, installez, mettez à jour, restaurez et lancez toutes les applications de bureau Commander & Krocon ainsi que vos projets depuis une app tray native.',
      skipLink: 'Aller au contenu principal',
      navAria: 'Principale',
      navApps: 'Apps',
      navFeatures: 'Fonctionnalités',
      navDownload: 'Télécharger',
      langLabel: 'Langue',
      heroEyebrow: 'Tauri 2 · Angular 22 · macOS, Windows et Linux',
      heroTitle: 'Une boîte à outils tray native pour toutes vos apps Commander.',
      heroLead:
        'Détectez vos installations locales, récupérez des releases GitHub vérifiées par SHA-256, mettez à jour en un clic, conservez plusieurs versions pour un rollback instantané et accédez à vos dépôts Git.',
      heroDownload: 'Télécharger la dernière version',
      heroGithub: 'Voir sur GitHub',
      heroShotAlt:
        'Tool Commander affichant les apps Commander installées, le rollback de versions et la bannière de mise à jour',
      appsHeading: 'Suite Commander intégrée',
      appsLead:
        'Les 10 applications de bureau Krocon préconfigurées — plus 4 apps compagnons Dev Commander et la prise en charge de tout dépôt GitHub personnalisé.',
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
      featuresHeading: 'Conçu pour la vitesse et la sécurité au quotidien',
      featTrayTitle: 'Popover barre de menus & fenêtre complète',
      featTrayDesc:
        'Reste discret dans la barre d’état sans polling inactif. Basculez à tout moment entre le popover compact 460×680 et la fenêtre complète.',
      featSecurityTitle: 'Installations vérifiées SHA-256 & rollback',
      featSecurityDesc:
        'Liste blanche HTTPS stricte, vérification {{code:SHA256SUMS.txt}} en streaming, protection Tar/Zip-Slip, garde d’apps actives et rollback instantané.',
      featProjectsTitle: 'Projects Hub & branches Git',
      featProjectsDesc:
        'Réunit les espaces de travail récents de vos apps installées et vos dépôts Git locaux avec badges de branche et préférences par projet.',
      featDevTitle: 'Scripts Shell, mode Dev & apps personnalisées',
      featDevDesc:
        'Générez des wrappers {{code:PATH}} sûrs, installez la CLI {{code:dc}}, lancez vos builds locaux, nettoyez les caches et détectez vos dépôts GitHub.',
      footerLicense: 'Licence MIT © 2026 Marc Kronberg',
    },
    es: {
      pageTitle: 'Tool Commander — Caja de herramientas central para apps Commander',
      metaDescription:
        'Descubre, instala, actualiza, revierte y abre todas las aplicaciones de escritorio Commander & Krocon y tus proyectos desde una rápida app nativa en la bandeja.',
      skipLink: 'Saltar al contenido principal',
      navAria: 'Principal',
      navApps: 'Apps',
      navFeatures: 'Funciones',
      navDownload: 'Descargar',
      langLabel: 'Idioma',
      heroEyebrow: 'Tauri 2 · Angular 22 · macOS, Windows y Linux',
      heroTitle: 'Una caja de herramientas nativa en la bandeja para todas tus apps Commander.',
      heroLead:
        'Detecta instalaciones locales, descarga lanzamientos de GitHub verificados con SHA-256, actualiza con un clic, conserva versiones paralelas para rollback instantáneo y entra directo a tus repositorios Git.',
      heroDownload: 'Descargar última versión',
      heroGithub: 'Ver en GitHub',
      heroShotAlt:
        'Tool Commander mostrando apps Commander instaladas, reversión de versiones y aviso de actualización',
      appsHeading: 'Suite Commander integrada',
      appsLead:
        'Las 10 aplicaciones de escritorio de Krocon preconfiguradas de fábrica — más 4 apps complementarias de Dev Commander y soporte para añadir cualquier repositorio GitHub.',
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
      featuresHeading: 'Diseñado para velocidad y seguridad diarias',
      featTrayTitle: 'Popover de bandeja y ventana completa',
      featTrayDesc:
        'Vive discretamente en tu bandeja del sistema sin sondeo en reposo. Cambia en cualquier momento entre el popover compacto 460×680 y la ventana completa.',
      featSecurityTitle: 'Instalaciones verificadas SHA-256 y rollback',
      featSecurityDesc:
        'Lista blanca HTTPS estricta, verificación en streaming de {{code:SHA256SUMS.txt}}, protección Tar/Zip-Slip, bloqueo en apps activas y rollback instantáneo.',
      featProjectsTitle: 'Projects Hub y ramas Git',
      featProjectsDesc:
        'Reúne espacios de trabajo recientes de tus apps junto con repositorios Git locales, insignias de rama y preferencias por proyecto.',
      featDevTitle: 'Scripts de shell, modo Dev y apps personalizadas',
      featDevDesc:
        'Genera wrappers seguros en {{code:PATH}}, instala la CLI {{code:dc}}, ejecuta builds locales, limpia cachés y detecta repositorios GitHub propios.',
      footerLicense: 'Licencia MIT © 2026 Marc Kronberg',
    },
    pl: {
      pageTitle: 'Tool Commander — Centralny menedżer aplikacji desktopowych Commander',
      metaDescription:
        'Wykrywaj, instaluj, aktualizuj, przywracaj starsze wersje i uruchamiaj wszystkie aplikacje desktopowe Commander & Krocon oraz projekty z jednej natywnej aplikacji w zasobniku.',
      skipLink: 'Przejdź do głównej treści',
      navAria: 'Główna',
      navApps: 'Aplikacje',
      navFeatures: 'Funkcje',
      navDownload: 'Pobierz',
      langLabel: 'Język',
      heroEyebrow: 'Tauri 2 · Angular 22 · macOS, Windows i Linux',
      heroTitle: 'Jeden natywny menedżer w zasobniku dla wszystkich aplikacji Commander.',
      heroLead:
        'Wykrywaj lokalne instalacje, pobieraj zweryfikowane wydania GitHub z kontrolą SHA-256, aktualizuj jednym kliknięciem, zachowuj równoległe wersje do natychmiastowego rollbacku i przechodź prosto do repozytoriów Git.',
      heroDownload: 'Pobierz najnowsze wydanie',
      heroGithub: 'Zobacz na GitHubie',
      heroShotAlt:
        'Tool Commander pokazujący zainstalowane aplikacje Commander, rollback wersji i baner aktualizacji',
      appsHeading: 'Wbudowany pakiet Commander',
      appsLead:
        'Wszystkie 10 aplikacji desktopowych Krocon wstępnie skonfigurowanych — plus 4 aplikacje towarzyszące Dev Commander i obsługa dowolnego własnego repozytorium GitHub.',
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
      featuresHeading: 'Zaprojektowany z myślą o szybkości i bezpieczeństwie',
      featTrayTitle: 'Popover w zasobniku i pełne okno',
      featTrayDesc:
        'Działa cicho w zasobniku systemowym bez odpytywania w tle. Przełączaj w dowolnym momencie między kompaktowym popoverem 460×680 a pełnym oknem.',
      featSecurityTitle: 'Instalacje z weryfikacją SHA-256 i rollback',
      featSecurityDesc:
        'Ścisła lista dozwolonych hostów HTTPS, strumieniowa weryfikacja {{code:SHA256SUMS.txt}}, ochrona Tar/Zip-Slip, blokada uruchomionych aplikacji i natychmiastowy rollback.',
      featProjectsTitle: 'Projects Hub i gałęzie Git',
      featProjectsDesc:
        'Łączy ostatnie przestrzenie robocze Twoich aplikacji z lokalnymi repozytoriami Git, etykietami gałęzi i preferencjami aplikacji per projekt.',
      featDevTitle: 'Skrypty powłoki, tryb Dev i własne aplikacje',
      featDevDesc:
        'Generuj bezpieczne wrappery {{code:PATH}}, instaluj CLI {{code:dc}}, uruchamiaj lokalne buildy, czyść pamięć podręczną i wykrywaj własne repozytoria GitHub.',
      footerLicense: 'Licencja MIT © 2026 Marc Kronberg',
    },
    ru: {
      pageTitle: 'Tool Commander — Единый менеджер настольных приложений Commander',
      metaDescription:
        'Обнаруживайте, устанавливайте, обновляйте, откатывайте и запускайте все настольные приложения Commander & Krocon и локальные проекты из одного нативного приложения в трее.',
      skipLink: 'Перейти к основному содержанию',
      navAria: 'Основная',
      navApps: 'Приложения',
      navFeatures: 'Возможности',
      navDownload: 'Скачать',
      langLabel: 'Язык',
      heroEyebrow: 'Tauri 2 · Angular 22 · macOS, Windows и Linux',
      heroTitle: 'Единый нативный менеджер в системном трее для всех приложений Commander.',
      heroLead:
        'Находите локальные установки, загружайте проверенные релизы GitHub с контролем SHA-256, обновляйте в один клик, храните параллельные версии для мгновенного отката и открывайте свои Git-репозитории.',
      heroDownload: 'Скачать последний релиз',
      heroGithub: 'Открыть на GitHub',
      heroShotAlt:
        'Tool Commander с установленными приложениями Commander, откатом версий и баннером обновлений',
      appsHeading: 'Встроенный пакет Commander',
      appsLead:
        'Все 10 настольных приложений Krocon уже настроены из коробки — плюс 4 приложения-компаньона Dev Commander и поддержка любых собственных GitHub-репозиториев.',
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
      featuresHeading: 'Создано для ежедневной скорости и безопасности',
      featTrayTitle: 'Поповер в трее и полное окно',
      featTrayDesc:
        'Тихо работает в системном трее без фонового опроса в простое. Мгновенно переключайтесь между компактным поповером 460×680 и полным окном.',
      featSecurityTitle: 'Проверка SHA-256 и мгновенный откат',
      featSecurityDesc:
        'Строгий белый список HTTPS-хостов, потоковая проверка {{code:SHA256SUMS.txt}}, защита от Tar/Zip-Slip, защита запущенных приложений и быстрый откат версий.',
      featProjectsTitle: 'Projects Hub и ветки Git',
      featProjectsDesc:
        'Объединяет недавние рабочие пространства ваших приложений с локальными Git-репозиториями, бейджами веток и настройками запуска для каждого проекта.',
      featDevTitle: 'Shell-скрипты, Dev-режим и свои приложения',
      featDevDesc:
        'Создавайте безопасные обёртки {{code:PATH}}, устанавливайте CLI {{code:dc}}, запускайте локальные сборки, очищайте кэши и подключайте свои GitHub-репозитории.',
      footerLicense: 'Лицензия MIT © 2026 Marc Kronberg',
    },
  };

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
      // ignore URL parsing errors
    }

    try {
      const fromStorage = normalizeLang(window.localStorage.getItem(STORAGE_KEY));
      if (fromStorage) return fromStorage;
    } catch {
      // ignore storage errors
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

  function applyLanguage(lang, persist) {
    const active = normalizeLang(lang) || 'en';
    const dict = TRANSLATIONS[active] || TRANSLATIONS.en;

    document.documentElement.lang = active;
    document.title = dict.pageTitle;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', dict.metaDescription);
    }

    for (const el of document.querySelectorAll('[data-i18n]')) {
      const key = el.getAttribute('data-i18n');
      const value = key ? dict[key] : undefined;
      if (typeof value === 'string') {
        renderRichText(el, value);
      }
    }

    for (const el of document.querySelectorAll('[data-i18n-aria-label]')) {
      const key = el.getAttribute('data-i18n-aria-label');
      const value = key ? dict[key] : undefined;
      if (typeof value === 'string') {
        el.setAttribute('aria-label', value);
      }
    }

    for (const el of document.querySelectorAll('[data-i18n-alt]')) {
      const key = el.getAttribute('data-i18n-alt');
      const value = key ? dict[key] : undefined;
      if (typeof value === 'string') {
        el.setAttribute('alt', value);
      }
    }

    const select = document.getElementById('site-lang-select');
    if (select && select.value !== active) {
      select.value = active;
    }

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, active);
      } catch {
        // ignore storage errors
      }
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('lang', active);
        window.history.replaceState(null, '', url.toString());
      } catch {
        // ignore history errors (e.g. file://)
      }
    }
  }

  function init() {
    const initial = detectInitialLang();
    applyLanguage(initial, false);

    const select = document.getElementById('site-lang-select');
    if (select) {
      select.addEventListener('change', (event) => {
        applyLanguage(event.target.value, true);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
