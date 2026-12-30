import { Injectable } from '@angular/core';

import { UnlistenFn } from '../backend/events';
import { AppError } from '../errors/app-error';
import {
  ActivityEvent,
  AppInfo,
  AppSettings,
  SchedulerStatus,
  ShortcutStatus,
  ThemeMode,
  WindowMode,
} from '../models/app.models';
import {
  CliInstallResult,
  DevWorkspaceBinding,
  DevWorkspaceInfo,
  ShellScriptsStatus,
  ShellSyncReport,
} from '../models/developer.models';
import {
  ConfigImportDialogSelection,
  ConfigImportResult,
  SelfUpdateInfo,
  SystemDiagnostics,
} from '../models/diagnostics.models';
import { DownloadJob } from '../models/download.models';
import { BatchUpdateResult, InstallJobResult } from '../models/install.models';
import { ProjectEntry, ProjectRoot } from '../models/project.models';
import { RateLimitInfo, RefreshSummary, TokenStatus, ToolRelease } from '../models/release.models';
import {
  AddCustomToolInput,
  CleanupResult,
  CustomToolProposal,
  StorageBreakdown,
} from '../models/storage.models';
import { CatalogTool, LaunchResult, ToolOverview, ToolPreference } from '../models/tool.models';
import { DEFAULT_SETTINGS, mergeSettings } from '../settings/settings.models';
import { BackendApi } from './backend-api';

interface E2eConfig {
  showSelfUpdate?: boolean;
  /** Tools whose launch fails, to get an error message in the status line. */
  failLaunchToolIds?: string[];
  theme?: ThemeMode;
  windowMode?: WindowMode;
}

function getE2eConfig(): E2eConfig {
  const win = window as unknown as { __TC_E2E_CONFIG__?: E2eConfig };
  return win.__TC_E2E_CONFIG__ ?? {};
}

function makePref(toolId: string, pinned = false): ToolPreference {
  return {
    toolId,
    pinned,
    hidden: false,
    channel: 'stable',
    autoUpdate: false,
    customArgs: [],
    localRepoPath: null,
    customEnv: [],
    keepVersionsOverride: null,
    cliAlias: null,
  };
}

function makeRelease(
  repo: string,
  tagName: string,
  version: string,
  assetName: string,
): ToolRelease {
  return {
    tagName,
    version,
    title: `Release ${tagName}`,
    publishedAt: '2026-12-06T12:00:00Z',
    htmlUrl: `https://github.com/krocon/${repo}/releases/tag/${tagName}`,
    isPrerelease: version.includes('-'),
    assets: {
      primaryAsset: {
        name: assetName,
        size: 18_400_000,
        downloadUrl: `https://github.com/krocon/${repo}/releases/download/${tagName}/${assetName}`,
        kind: 'macAppTarGz',
      },
      alternativeAssets: [],
      checksumAsset: {
        name: 'SHA256SUMS.txt',
        size: 512,
        downloadUrl: `https://github.com/krocon/${repo}/releases/download/${tagName}/SHA256SUMS.txt`,
        kind: 'checksum',
      },
      cliAsset: null,
      compatibilityStatus: 'compatible',
    },
    releaseNotesAst: [
      { kind: 'heading', level: 2, inlines: [{ kind: 'text', text: 'Neuerungen' }] },
      {
        kind: 'paragraph',
        inlines: [
          {
            kind: 'text',
            text: 'Sicheres AST-Rendering blockiert rohes HTML (<img src=x onerror=window.__xss=1>) und ',
          },
          { kind: 'code', code: 'javascript:' },
          { kind: 'text', text: '-Links zuverlässig.' },
        ],
      },
      {
        kind: 'list',
        ordered: false,
        items: [
          [{ kind: 'text', text: 'Schnellere Dateisuche und geringerer Speicherverbrauch.' }],
          [
            {
              kind: 'link',
              text: 'Release auf GitHub ansehen',
              href: `https://github.com/krocon/${repo}/releases/tag/${tagName}`,
            },
          ],
        ],
      },
    ],
  };
}

function buildInitialTools(): ToolOverview[] {
  const dcRel = makeRelease(
    'dev-commander',
    'v1.0.0',
    '1.0.0',
    'Dev.Commander_1.0.0_universal.dmg',
  );
  const edRel = makeRelease('editlicious', 'v1.3.0', '1.3.0', 'editlicious_universal.app.tar.gz');
  const lcRel = makeRelease(
    'log-commander',
    'v0.9.0',
    '0.9.0',
    'Log.Commander_universal.app.tar.gz',
  );
  const scRel = makeRelease(
    'schema-commander',
    'v0.4.0',
    '0.4.0',
    'Schema.Commander_universal.app.tar.gz',
  );
  const ccRel = makeRelease(
    'color-commander',
    'v0.6.0',
    '0.6.0',
    'Color.Commander_universal.app.tar.gz',
  );
  const sscRel = makeRelease(
    'screenshot-commander',
    'v0.1.0',
    '0.1.0',
    'Screenshot.Commander_0.1.0_universal.dmg',
  );
  const ncRel = makeRelease(
    'network-commander',
    'v0.8.0',
    '0.8.0',
    'Network.Commander_universal.app.zip',
  );
  const fnfRel = makeRelease(
    'files-and-folders-tauri',
    'v1.1.0',
    '1.1.0',
    'Files.and.Folders_universal.app.tar.gz',
  );
  const tcRel = makeRelease(
    'task-commander',
    'v1.0.0',
    '1.0.0',
    'Task.Commander_1.0.0_aarch64.app.tar.gz',
  );
  const comicRel = makeRelease(
    'comic-commander-tauri',
    'v1.6.1',
    '1.6.1',
    'Comic.Commander_universal.app.tar.gz',
  );
  const flacRel = makeRelease(
    'flac-commander',
    'v0.2.0',
    '0.2.0',
    'FLAC.Commander_universal.app.tar.gz',
  );
  const photoRel = makeRelease(
    'photo-commander',
    'v1.1.0',
    '1.1.0',
    'Photo.Commander_universal.app.tar.gz',
  );

  return [
    {
      tool: {
        id: 'dev-commander',
        name: 'Dev Commander',
        tagline: 'Cross-Plattform-IDE mit Super-Editor, LSP & Git',
        taglineI18n: {
          de: 'Cross-Plattform-IDE mit Super-Editor, LSP & Git',
          en: 'Cross-platform IDE with Super-Editor, LSP & Git',
          fr: 'IDE multiplateforme avec Super-Editor, LSP et Git',
          es: 'IDE multiplataforma con Super-Editor, LSP y Git',
          pl: 'Wieloplatformowe IDE z Super-Editorem, LSP i Gitem',
          ru: 'Кроссплатформенная IDE с Super-Editor, LSP и Git',
        },
        description:
          'Entwicklungsumgebung für Softwareprojekte inkl. Super-Editor, Git-Browser und Terminal.',
        descriptionI18n: {
          de: 'Entwicklungsumgebung für Softwareprojekte inkl. Super-Editor, Git-Browser und Terminal.',
          en: 'Development environment for software projects including Super-Editor, Git-Browser, and terminal.',
          fr: 'Environnement de développement incluant Super-Editor, Git-Browser et terminal.',
          es: 'Entorno de desarrollo con Super-Editor, Git-Browser y terminal.',
          pl: 'Środowisko programistyczne z Super-Editorem, Git-Browserem i terminalem.',
          ru: 'Среда разработки с Super-Editor, Git-Browser и терминалом.',
        },
        category: 'ide',
        githubOwner: 'krocon',
        githubRepo: 'dev-commander',
        bundleIdentifier: 'io.github.krocon.devcommander',
        macAppName: 'Dev Commander.app',
        windowsExeNames: ['Dev Commander.exe'],
        linuxBinaryNames: ['dev-commander'],
        assetPrefixes: ['Dev.Commander'],
        iconKey: 'app-icons/dev-commander.svg',
        appDataDirNames: ['dev-commander'],
        defaultCliAlias: 'dev-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/dev-commander',
        parentToolId: null,
        supportsCliOpenPath: true,
      },
      preference: makePref('dev-commander', true),
      installations: [
        {
          toolId: 'dev-commander',
          version: '1.0.0',
          installPath: '/Applications/Dev Commander.app',
          executablePath: '/Applications/Dev Commander.app/Contents/MacOS/dev-commander',
          source: 'managed',
          isActive: true,
          installedAt: '2026-12-06T10:00:00Z',
          sizeBytes: 124_000_000,
          sha256: 'a'.repeat(64),
        },
        {
          toolId: 'dev-commander',
          version: '0.9.5',
          installPath:
            '/Users/marc/Library/Application Support/tool-commander/apps/dev-commander/0.9.5/Dev Commander.app',
          executablePath:
            '/Users/marc/Library/Application Support/tool-commander/apps/dev-commander/0.9.5/Dev Commander.app/Contents/MacOS/dev-commander',
          source: 'managed',
          isActive: false,
          installedAt: '2026-11-28T10:00:00Z',
          sizeBytes: 118_000_000,
          sha256: 'b'.repeat(64),
        },
      ],
      activeInstallation: {
        toolId: 'dev-commander',
        version: '1.0.0',
        installPath: '/Applications/Dev Commander.app',
        executablePath: '/Applications/Dev Commander.app/Contents/MacOS/dev-commander',
        source: 'managed',
        isActive: true,
        installedAt: '2026-12-06T10:00:00Z',
        sizeBytes: 124_000_000,
        sha256: 'a'.repeat(64),
      },
      isRunning: true,
      runningPids: [4120],
      latestRelease: dcRel,
      updateStatus: { status: 'upToDate' },
      availableReleaseCount: 2,
      hasChecksum: true,
    },
    {
      tool: {
        id: 'editlicious',
        name: 'Editlicious',
        tagline: 'Minimalistischer Texteditor für riesige Dateien',
        taglineI18n: {
          de: 'Minimalistischer Texteditor für riesige Dateien',
          en: 'Minimalist text editor for huge files',
          fr: 'Éditeur de texte minimaliste pour fichiers volumineux',
          es: 'Editor de texto minimalista para archivos enormes',
          pl: 'Minimalistyczny edytor tekstu do ogromnych plików',
          ru: 'Минималистичный текстовый редактор для огромных файлов',
        },
        description: 'Blitzschneller Text- & Code-Editor für Multi-Gigabyte-Dateien.',
        descriptionI18n: {
          de: 'Blitzschneller Text- & Code-Editor für Multi-Gigabyte-Dateien.',
          en: 'Lightning-fast text & code editor for multi-gigabyte files.',
          fr: 'Éditeur de texte et de code ultra-rapide pour fichiers de plusieurs gigaoctets.',
          es: 'Editor de texto y código ultrarrápido para archivos de varios gigabytes.',
          pl: 'Błyskawiczny edytor tekstu i kodu do wielogigabajtowych plików.',
          ru: 'Молниеносный редактор текста и кода для многогигабайтных файлов.',
        },
        category: 'files',
        githubOwner: 'krocon',
        githubRepo: 'editlicious',
        bundleIdentifier: 'io.github.krocon.editlicious',
        macAppName: 'editlicious.app',
        windowsExeNames: ['editlicious.exe'],
        linuxBinaryNames: ['editlicious'],
        assetPrefixes: ['editlicious'],
        iconKey: 'app-icons/editlicious.svg',
        appDataDirNames: ['io.github.krocon.editlicious'],
        defaultCliAlias: 'editlicious',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/editlicious',
        parentToolId: null,
        supportsCliOpenPath: true,
      },
      preference: makePref('editlicious', false),
      installations: [
        {
          toolId: 'editlicious',
          version: '1.2.0',
          installPath:
            '/Users/marc/Library/Application Support/tool-commander/apps/editlicious/1.2.0/editlicious.app',
          executablePath:
            '/Users/marc/Library/Application Support/tool-commander/apps/editlicious/1.2.0/editlicious.app/Contents/MacOS/editlicious',
          source: 'managed',
          isActive: true,
          installedAt: '2026-12-01T10:00:00Z',
          sizeBytes: 24_000_000,
          sha256: 'c'.repeat(64),
        },
      ],
      activeInstallation: {
        toolId: 'editlicious',
        version: '1.2.0',
        installPath:
          '/Users/marc/Library/Application Support/tool-commander/apps/editlicious/1.2.0/editlicious.app',
        executablePath:
          '/Users/marc/Library/Application Support/tool-commander/apps/editlicious/1.2.0/editlicious.app/Contents/MacOS/editlicious',
        source: 'managed',
        isActive: true,
        installedAt: '2026-12-01T10:00:00Z',
        sizeBytes: 24_000_000,
        sha256: 'c'.repeat(64),
      },
      isRunning: false,
      runningPids: [],
      latestRelease: edRel,
      updateStatus: { status: 'updateAvailable', current: '1.2.0', latest: '1.3.0' },
      availableReleaseCount: 2,
      hasChecksum: true,
    },
    {
      tool: {
        id: 'schema-commander',
        name: 'Schema Commander',
        tagline: 'SQL-Client & Datenbank-Explorer',
        taglineI18n: {
          de: 'SQL-Client & Datenbank-Explorer',
          en: 'SQL client & database explorer',
          fr: 'Client SQL et explorateur de bases de données',
          es: 'Cliente SQL y explorador de bases de datos',
          pl: 'Klient SQL i eksplorator baz danych',
          ru: 'SQL-клиент и обозреватель баз данных',
        },
        description: 'Moderner SQL-Client für PostgreSQL, SQLite, MySQL und Oracle.',
        descriptionI18n: {
          de: 'Moderner SQL-Client für PostgreSQL, SQLite, MySQL und Oracle.',
          en: 'Modern SQL client for PostgreSQL, SQLite, MySQL, and Oracle.',
          fr: 'Client SQL moderne pour PostgreSQL, SQLite, MySQL et Oracle.',
          es: 'Cliente SQL moderno para PostgreSQL, SQLite, MySQL y Oracle.',
          pl: 'Nowoczesny klient SQL dla PostgreSQL, SQLite, MySQL i Oracle.',
          ru: 'Современный SQL-клиент для PostgreSQL, SQLite, MySQL и Oracle.',
        },
        category: 'database',
        githubOwner: 'krocon',
        githubRepo: 'schema-commander',
        bundleIdentifier: 'io.github.krocon.schemacommander',
        macAppName: 'Schema Commander.app',
        windowsExeNames: ['Schema Commander.exe'],
        linuxBinaryNames: ['schema-commander'],
        assetPrefixes: ['Schema.Commander'],
        iconKey: 'app-icons/schema-commander.svg',
        appDataDirNames: ['io.github.krocon.schemacommander'],
        defaultCliAlias: 'schema-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/schema-commander',
        parentToolId: null,
        supportsCliOpenPath: false,
      },
      preference: makePref('schema-commander', false),
      installations: [
        {
          toolId: 'schema-commander',
          version: '0.4.0',
          installPath: '/Applications/Schema Commander.app',
          executablePath: '/Applications/Schema Commander.app/Contents/MacOS/schema-commander',
          source: 'external',
          isActive: true,
          installedAt: '2026-12-03T09:00:00Z',
          sizeBytes: 38_000_000,
          sha256: null,
        },
      ],
      activeInstallation: {
        toolId: 'schema-commander',
        version: '0.4.0',
        installPath: '/Applications/Schema Commander.app',
        executablePath: '/Applications/Schema Commander.app/Contents/MacOS/schema-commander',
        source: 'external',
        isActive: true,
        installedAt: '2026-12-03T09:00:00Z',
        sizeBytes: 38_000_000,
        sha256: null,
      },
      isRunning: false,
      runningPids: [],
      latestRelease: scRel,
      updateStatus: { status: 'upToDate' },
      availableReleaseCount: 1,
      hasChecksum: true,
    },
    {
      tool: {
        id: 'files-and-folders',
        name: 'Files and Folders',
        tagline: 'Dual-Pane-Dateimanager mit Tabs & Tastaturfokus',
        taglineI18n: {
          de: 'Dual-Pane-Dateimanager mit Tabs & Tastaturfokus',
          en: 'Dual-pane file manager with tabs & keyboard focus',
          fr: 'Gestionnaire de fichiers à double panneau avec onglets',
          es: 'Gestor de archivos de doble panel con pestañas y enfoque de teclado',
          pl: 'Dwupanelowy menedżer plików z kartami i obsługą klawiaturą',
          ru: 'Двухпанельный файловый менеджер с вкладками и фокусом на клавиатуре',
        },
        description: 'Schneller Zwei-Fenster-Dateimanager für Entwickler.',
        descriptionI18n: {
          de: 'Schneller Zwei-Fenster-Dateimanager für Entwickler.',
          en: 'Fast dual-pane file manager for developers.',
          fr: 'Gestionnaire de fichiers à double panneau rapide pour développeurs.',
          es: 'Gestor de archivos de doble panel rápido para desarrolladores.',
          pl: 'Szybki dwupanelowy menedżer plików dla programistów.',
          ru: 'Быстрый двухпанельный файловый менеджер для разработчиков.',
        },
        category: 'files',
        githubOwner: 'krocon',
        githubRepo: 'files-and-folders-tauri',
        bundleIdentifier: 'io.github.krocon.filesandfolders',
        macAppName: 'Files and Folders.app',
        windowsExeNames: ['Files and Folders.exe'],
        linuxBinaryNames: ['files-and-folders'],
        assetPrefixes: ['Files.and.Folders'],
        iconKey: 'app-icons/files-and-folders.png',
        appDataDirNames: ['io.github.krocon.filesandfolders'],
        defaultCliAlias: 'fnf',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/files-and-folders-tauri',
        parentToolId: null,
        supportsCliOpenPath: true,
      },
      preference: makePref('files-and-folders', false),
      installations: [
        {
          toolId: 'files-and-folders',
          version: '1.1.0',
          installPath: '/Applications/Files and Folders.app',
          executablePath: '/Applications/Files and Folders.app/Contents/MacOS/fnf',
          source: 'external',
          isActive: true,
          installedAt: '2026-12-02T09:00:00Z',
          sizeBytes: 29_000_000,
          sha256: null,
        },
      ],
      activeInstallation: {
        toolId: 'files-and-folders',
        version: '1.1.0',
        installPath: '/Applications/Files and Folders.app',
        executablePath: '/Applications/Files and Folders.app/Contents/MacOS/fnf',
        source: 'external',
        isActive: true,
        installedAt: '2026-12-02T09:00:00Z',
        sizeBytes: 29_000_000,
        sha256: null,
      },
      isRunning: true,
      runningPids: [4188],
      latestRelease: fnfRel,
      updateStatus: { status: 'upToDate' },
      availableReleaseCount: 1,
      hasChecksum: true,
    },
    {
      tool: {
        id: 'log-commander',
        name: 'Log Commander',
        tagline: 'Live-Log-Viewer mit Filter-Pipelines & MCP-Sidecar',
        taglineI18n: {
          de: 'Live-Log-Viewer mit Filter-Pipelines & MCP-Sidecar',
          en: 'Live log viewer with filter pipelines & MCP sidecar',
          fr: 'Visionneuse de logs en direct avec filtres et sidecar MCP',
          es: 'Visor de registros en vivo con filtros y sidecar MCP',
          pl: 'Przeglądarka logów na żywo z filtrami i sidecarem MCP',
          ru: 'Просмотрщик логов в реальном времени с фильтрами и MCP-сайдкаром',
        },
        description: 'Echtzeit-Log-Analyse für lokale und entfernte Dienste.',
        descriptionI18n: {
          de: 'Echtzeit-Log-Analyse für lokale und entfernte Dienste.',
          en: 'Real-time log analysis for local and remote services.',
          fr: 'Analyse de logs en temps réel pour les services locaux et distants.',
          es: 'Análisis de registros en tiempo real para servicios locales y remotos.',
          pl: 'Analiza logów w czasie rzeczywistym dla usług lokalnych i zdalnych.',
          ru: 'Анализ логов в реальном времени для локальных и удалённых сервисов.',
        },
        category: 'diagnostics',
        githubOwner: 'krocon',
        githubRepo: 'log-commander',
        bundleIdentifier: 'io.github.krocon.logcommander',
        macAppName: 'Log Commander.app',
        windowsExeNames: ['Log Commander.exe'],
        linuxBinaryNames: ['log-commander'],
        assetPrefixes: ['Log.Commander'],
        iconKey: 'app-icons/log-commander.svg',
        appDataDirNames: ['io.github.krocon.logcommander'],
        defaultCliAlias: 'log-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/log-commander',
        parentToolId: null,
        supportsCliOpenPath: false,
      },
      preference: makePref('log-commander', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: lcRel,
      updateStatus: { status: 'notInstalled', latest: '0.9.0' },
      availableReleaseCount: 1,
      hasChecksum: true,
    },
    {
      tool: {
        id: 'color-commander',
        name: 'Color Commander',
        tagline: 'Farben-, Paletten- & WCAG-Kontrast-Studio',
        taglineI18n: {
          de: 'Farben-, Paletten- & WCAG-Kontrast-Studio',
          en: 'Color, palette & WCAG contrast studio',
          fr: 'Studio de couleurs, palettes et contraste WCAG',
          es: 'Estudio de colores, paletas y contraste WCAG',
          pl: 'Studio kolorów, palet i kontrastu WCAG',
          ru: 'Студия цветов, палитр и контрастности WCAG',
        },
        description: 'Professionelles Farb- und Kontrastwerkzeug für Designsysteme.',
        descriptionI18n: {
          de: 'Professionelles Farb- und Kontrastwerkzeug für Designsysteme.',
          en: 'Professional color and contrast tool for design systems.',
          fr: 'Outil professionnel de couleur et de contraste pour les systèmes de design.',
          es: 'Herramienta profesional de color y contraste para sistemas de diseño.',
          pl: 'Profesjonalne narzędzie do kolorów i kontrastu dla systemów projektowych.',
          ru: 'Профессиональный инструмент для работы с цветом и контрастностью.',
        },
        category: 'design',
        githubOwner: 'krocon',
        githubRepo: 'color-commander',
        bundleIdentifier: 'io.github.krocon.colorcommander',
        macAppName: 'Color Commander.app',
        windowsExeNames: ['Color Commander.exe'],
        linuxBinaryNames: ['color-commander'],
        assetPrefixes: ['Color.Commander'],
        iconKey: 'app-icons/color-commander.png',
        appDataDirNames: ['io.github.krocon.colorcommander'],
        defaultCliAlias: 'color-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/color-commander',
        parentToolId: null,
        supportsCliOpenPath: false,
      },
      preference: makePref('color-commander', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: ccRel,
      updateStatus: { status: 'notInstalled', latest: '0.6.0' },
      availableReleaseCount: 1,
      hasChecksum: true,
    },
    {
      tool: {
        id: 'screenshot-commander',
        name: 'Screenshot Commander',
        tagline: 'Schneller Screenshot- & Markierungshelfer für macOS, Windows und Linux',
        taglineI18n: {
          de: 'Schneller Screenshot- & Markierungshelfer für macOS, Windows und Linux',
          en: 'Fast screenshot & markup helper for macOS, Windows, and Linux',
          fr: "Outil rapide de capture d'écran et d'annotation pour macOS, Windows et Linux",
          es: 'Herramienta rápida de capturas de pantalla y anotaciones para macOS, Windows y Linux',
          pl: 'Szybki pomocnik do zrzutów ekranu i adnotacji dla macOS, Windows i Linux',
          ru: 'Быстрый инструмент для снимков экрана и пометок для macOS, Windows и Linux',
        },
        description:
          'Bereich per Tastenkürzel aufnehmen, mit Text, Marker, Pfeilen und Freihandlinien annotieren und direkt als PNG kopieren oder speichern.',
        descriptionI18n: {
          de: 'Bereich per Tastenkürzel aufnehmen, mit Text, Marker, Pfeilen und Freihandlinien annotieren und direkt als PNG kopieren oder speichern.',
          en: 'Capture a screen region via shortcut, annotate with text, highlights, arrows, and freehand lines, and copy or save directly as PNG.',
          fr: "Capturez une zone d'écran par raccourci, annotez avec du texte, des surlignages, des flèches et des traits à main levée, puis copiez ou enregistrez en PNG.",
          es: 'Captura una zona de la pantalla con un atajo, anota con texto, resaltados, flechas y líneas a mano alzada, y copia o guarda directamente como PNG.',
          pl: 'Zrób zrzut wybranego obszaru skrótem klawiszowym, dodaj tekst, zakreślenia, strzałki i linie odręczne, a następnie skopiuj lub zapisz jako PNG.',
          ru: 'Выделите область экрана по горячей клавише, добавьте текст, маркер, стрелки или линии от руки и сразу скопируйте или сохраните как PNG.',
        },
        category: 'design',
        githubOwner: 'krocon',
        githubRepo: 'screenshot-commander',
        bundleIdentifier: 'com.krocon.screenshot-commander',
        macAppName: 'Screenshot Commander.app',
        windowsExeNames: ['Screenshot Commander.exe', 'screenshot-commander.exe'],
        linuxBinaryNames: ['screenshot-commander', 'Screenshot.Commander'],
        assetPrefixes: [
          'Screenshot.Commander',
          'Screenshot-Commander',
          'Screenshot Commander',
          'screenshot-commander',
        ],
        iconKey: 'app-icons/screenshot-commander.svg',
        appDataDirNames: ['com.krocon.screenshot-commander', 'screenshot-commander'],
        defaultCliAlias: 'screenshot-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/screenshot-commander',
        parentToolId: null,
        supportsCliOpenPath: false,
      },
      preference: makePref('screenshot-commander', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: sscRel,
      updateStatus: { status: 'notInstalled', latest: '0.1.0' },
      availableReleaseCount: 1,
      hasChecksum: false,
    },
    {
      tool: {
        id: 'network-commander',
        name: 'Network Commander',
        tagline: 'LAN-Scanner, Speedtest & Packet Analyzer',
        taglineI18n: {
          de: 'LAN-Scanner, Speedtest & Packet Analyzer',
          en: 'LAN scanner, speedtest & packet analyzer',
          fr: 'Scanner LAN, test de débit et analyseur de paquets',
          es: 'Escáner LAN, prueba de velocidad y analizador de paquetes',
          pl: 'Skaner LAN, test prędkości i analizator pakietów',
          ru: 'LAN-сканер, тест скорости и анализатор пакетов',
        },
        description: 'Netzwerk-Diagnose, Port-Scan und Traffic-Inspektion.',
        descriptionI18n: {
          de: 'Netzwerk-Diagnose, Port-Scan und Traffic-Inspektion.',
          en: 'Network diagnostics, port scanning, and traffic inspection.',
          fr: 'Diagnostic réseau, scan de ports et inspection du trafic.',
          es: 'Diagnóstico de red, escaneo de puertos e inspección de tráfico.',
          pl: 'Diagnostyka sieci, skanowanie portów i inspekcja ruchu.',
          ru: 'Диагностика сети, сканирование портов и анализ трафика.',
        },
        category: 'network',
        githubOwner: 'krocon',
        githubRepo: 'network-commander',
        bundleIdentifier: 'io.github.krocon.networkcommander',
        macAppName: 'Network Commander.app',
        windowsExeNames: ['Network Commander.exe'],
        linuxBinaryNames: ['network-commander'],
        assetPrefixes: ['Network.Commander'],
        iconKey: 'app-icons/network-commander.svg',
        appDataDirNames: ['io.github.krocon.networkcommander'],
        defaultCliAlias: 'network-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/network-commander',
        parentToolId: null,
        supportsCliOpenPath: false,
      },
      preference: makePref('network-commander', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: ncRel,
      updateStatus: { status: 'notInstalled', latest: '0.8.0' },
      availableReleaseCount: 1,
      hasChecksum: true,
    },
    {
      tool: {
        id: 'app-iconic',
        name: 'AppIconic',
        tagline: 'Apple .icon-Komposer & App-Icon-Studio',
        taglineI18n: {
          de: 'Apple .icon-Komposer & App-Icon-Studio',
          en: 'Apple .icon composer & app icon studio',
          fr: "Compositeur Apple .icon et studio d'icônes d'application",
          es: 'Compositor Apple .icon y estudio de iconos de apps',
          pl: 'Kompozytor Apple .icon i studio ikon aplikacji',
          ru: 'Композер Apple .icon и студия иконок приложений',
        },
        description: 'Erstellt mehrschichtige macOS/iOS-Icons im .icon-Format.',
        descriptionI18n: {
          de: 'Erstellt mehrschichtige macOS/iOS-Icons im .icon-Format.',
          en: 'Creates multi-layer macOS/iOS icons in the .icon format.',
          fr: 'Crée des icônes macOS/iOS multicouches au format .icon.',
          es: 'Crea iconos multicapa para macOS/iOS en formato .icon.',
          pl: 'Tworzy wielowarstwowe ikony macOS/iOS w formacie .icon.',
          ru: 'Создаёт многослойные иконки macOS/iOS в формате .icon.',
        },
        category: 'design',
        githubOwner: 'krocon',
        githubRepo: 'app-iconic',
        bundleIdentifier: 'io.github.krocon.appiconic',
        macAppName: 'AppIconic.app',
        windowsExeNames: ['AppIconic.exe'],
        linuxBinaryNames: ['app-iconic'],
        assetPrefixes: ['AppIconic'],
        iconKey: 'app-icons/app-iconic.svg',
        appDataDirNames: ['io.github.krocon.appiconic'],
        defaultCliAlias: 'app-iconic',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/app-iconic',
        parentToolId: null,
        supportsCliOpenPath: false,
      },
      preference: makePref('app-iconic', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: null,
      updateStatus: { status: 'noReleasePublished' },
      availableReleaseCount: 0,
      hasChecksum: false,
    },
    {
      tool: {
        id: 'task-commander',
        name: 'Task Commander',
        tagline: 'Cross-Plattform System- & Prozess-Monitor (CPU, GPU, RAM, Disk)',
        taglineI18n: {
          de: 'Cross-Plattform System- & Prozess-Monitor (CPU, GPU, RAM, Disk)',
          en: 'Cross-platform system & process monitor (CPU, GPU, RAM, Disk)',
          fr: 'Moniteur système et de processus multiplateforme (CPU, GPU, RAM, Disque)',
          es: 'Monitor de sistema y procesos multiplataforma (CPU, GPU, RAM, Disco)',
          pl: 'Wieloplatformowy monitor systemu i procesów (CPU, GPU, RAM, Dysk)',
          ru: 'Кроссплатформенный монитор системы и процессов (CPU, GPU, RAM, диск)',
        },
        description:
          'Echtzeit-System- & Prozess-Monitor für macOS, Windows und Linux mit Pro-Kern-CPU, GPU/VRAM, Speicher, Netzwerk, Prozess-Baumansicht und 17 Themes.',
        descriptionI18n: {
          de: 'Echtzeit-System- & Prozess-Monitor für macOS, Windows und Linux mit Pro-Kern-CPU, GPU/VRAM, Speicher, Netzwerk, Prozess-Baumansicht und 17 Themes.',
          en: 'Real-time system & process monitor for macOS, Windows, and Linux with per-core CPU, GPU/VRAM, memory, network, process tree view, and 17 themes.',
          fr: 'Moniteur système et de processus en temps réel pour macOS, Windows et Linux avec CPU par cœur, GPU/VRAM, mémoire, réseau, arborescence et 17 thèmes.',
          es: 'Monitor de sistema y procesos en tiempo real para macOS, Windows y Linux con CPU por núcleo, GPU/VRAM, memoria, red, árbol de procesos y 17 temas.',
          pl: 'Monitor systemu i procesów w czasie rzeczywistym dla macOS, Windows i Linux z CPU na rdzeń, GPU/VRAM, pamięcią, siecią, drzewem procesów i 17 motywami.',
          ru: 'Монитор системы и процессов в реальном времени для macOS, Windows и Linux с загрузкой CPU по ядрам, GPU/VRAM, памятью, сетью, деревом процессов и 17 темами.',
        },
        category: 'diagnostics',
        githubOwner: 'krocon',
        githubRepo: 'task-commander',
        bundleIdentifier: 'dev.krocon.task-commander',
        macAppName: 'Task Commander.app',
        windowsExeNames: ['Task Commander.exe', 'task-commander.exe'],
        linuxBinaryNames: ['task-commander', 'Task.Commander'],
        assetPrefixes: ['Task.Commander', 'Task-Commander'],
        iconKey: 'app-icons/task-commander.svg',
        appDataDirNames: ['dev.krocon.task-commander', 'task-commander'],
        defaultCliAlias: 'task-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/task-commander',
        parentToolId: null,
        supportsCliOpenPath: false,
      },
      preference: makePref('task-commander', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: tcRel,
      updateStatus: { status: 'notInstalled', latest: '1.0.0' },
      availableReleaseCount: 1,
      hasChecksum: false,
    },
    {
      tool: {
        id: 'comic-commander',
        name: 'Comic Commander',
        tagline: 'Comic-Browser mit Cover-Raster & Leser (CBZ, CBR, CB7, PDF)',
        taglineI18n: {
          de: 'Comic-Browser mit Cover-Raster & Leser (CBZ, CBR, CB7, PDF)',
          en: 'Comic browser with cover grid & reader (CBZ, CBR, CB7, PDF)',
          fr: 'Navigateur de BD avec grille de couvertures et lecteur (CBZ, CBR, CB7, PDF)',
          es: 'Explorador de cómics con cuadrícula de portadas y lector (CBZ, CBR, CB7, PDF)',
          pl: 'Przeglądarka komiksów z siatką okładek i czytnikiem (CBZ, CBR, CB7, PDF)',
          ru: 'Браузер комиксов с сеткой обложек и читалкой (CBZ, CBR, CB7, PDF)',
        },
        description:
          'Zeigt deine Comic-Sammlung (CBZ, CBR, CB7, CBT, PDF) als Cover-Raster oder Regal, gruppiert nach Serien und Ordnern, und öffnet die Bücher im eingebauten Leser.',
        descriptionI18n: {
          de: 'Zeigt deine Comic-Sammlung (CBZ, CBR, CB7, CBT, PDF) als Cover-Raster oder Regal, gruppiert nach Serien und Ordnern, und öffnet die Bücher im eingebauten Leser.',
          en: 'Shows your comic collection (CBZ, CBR, CB7, CBT, PDF) as a cover grid or shelf, grouped by series and folders, and opens the books in a built-in reader.',
          fr: 'Affiche votre collection de BD (CBZ, CBR, CB7, CBT, PDF) en grille de couvertures ou en étagère, par séries et dossiers, et ouvre les albums dans un lecteur intégré.',
          es: 'Muestra tu colección de cómics (CBZ, CBR, CB7, CBT, PDF) como cuadrícula de portadas o estantería, por series y carpetas, y abre los libros en un lector integrado.',
          pl: 'Pokazuje kolekcję komiksów (CBZ, CBR, CB7, CBT, PDF) jako siatkę okładek lub półkę, według serii i folderów, i otwiera je we wbudowanym czytniku.',
          ru: 'Показывает коллекцию комиксов (CBZ, CBR, CB7, CBT, PDF) сеткой обложек или на полке, по сериям и папкам, и открывает книги во встроенной читалке.',
        },
        category: 'media',
        githubOwner: 'krocon',
        githubRepo: 'comic-commander-tauri',
        bundleIdentifier: 'io.github.krocon.comiccommander',
        macAppName: 'Comic Commander.app',
        windowsExeNames: ['Comic Commander.exe', 'comic-commander-tauri.exe'],
        linuxBinaryNames: ['comic-commander-tauri', 'Comic.Commander'],
        assetPrefixes: ['Comic.Commander', 'Comic-Commander'],
        iconKey: 'app-icons/comic-commander.svg',
        appDataDirNames: ['io.github.krocon.comiccommander'],
        defaultCliAlias: 'comic-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/comic-commander-tauri',
        parentToolId: null,
        supportsCliOpenPath: true,
      },
      preference: makePref('comic-commander', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: comicRel,
      updateStatus: { status: 'notInstalled', latest: '1.6.1' },
      availableReleaseCount: 1,
      hasChecksum: false,
    },
    {
      tool: {
        id: 'flac-commander',
        name: 'FLAC Commander',
        tagline: 'Musikplayer mit austauschbaren Skins & nativer Audio-Engine',
        taglineI18n: {
          de: 'Musikplayer mit austauschbaren Skins & nativer Audio-Engine',
          en: 'Music player with interchangeable skins & native audio engine',
          fr: 'Lecteur de musique avec skins interchangeables et moteur audio natif',
          es: 'Reproductor de música con skins intercambiables y motor de audio nativo',
          pl: 'Odtwarzacz muzyki z wymiennymi skórkami i natywnym silnikiem audio',
          ru: 'Музыкальный плеер со сменными скинами и нативным аудиодвижком',
        },
        description:
          'Musikplayer für lokale Musikbibliotheken (FLAC, MP3, Opus, ALAC u. a.) mit lückenloser Wiedergabe, 10-Band-Equalizer, 47 Skins und eigenen Fenstern für Playlist und Bibliothek.',
        descriptionI18n: {
          de: 'Musikplayer für lokale Musikbibliotheken (FLAC, MP3, Opus, ALAC u. a.) mit lückenloser Wiedergabe, 10-Band-Equalizer, 47 Skins und eigenen Fenstern für Playlist und Bibliothek.',
          en: 'Music player for local libraries (FLAC, MP3, Opus, ALAC, and more) with gapless playback, 10-band equalizer, 47 skins, and separate playlist and library windows.',
          fr: 'Lecteur pour bibliothèques musicales locales (FLAC, MP3, Opus, ALAC, etc.) avec lecture sans blanc, égaliseur 10 bandes, 47 skins et fenêtres séparées pour la playlist et la bibliothèque.',
          es: 'Reproductor para bibliotecas de música locales (FLAC, MP3, Opus, ALAC y más) con reproducción sin pausas, ecualizador de 10 bandas, 47 skins y ventanas propias para lista y biblioteca.',
          pl: 'Odtwarzacz lokalnych bibliotek muzycznych (FLAC, MP3, Opus, ALAC i inne) z odtwarzaniem bez przerw, 10-pasmowym korektorem, 47 skórkami oraz osobnymi oknami playlisty i biblioteki.',
          ru: 'Плеер для локальной музыкальной библиотеки (FLAC, MP3, Opus, ALAC и др.) с воспроизведением без пауз, 10-полосным эквалайзером, 47 скинами и отдельными окнами плейлиста и библиотеки.',
        },
        category: 'media',
        githubOwner: 'krocon',
        githubRepo: 'flac-commander',
        bundleIdentifier: 'io.github.krocon.flac-commander',
        macAppName: 'FLAC Commander.app',
        windowsExeNames: ['FLAC Commander.exe', 'flac-commander.exe'],
        linuxBinaryNames: ['flac-commander', 'FLAC.Commander'],
        assetPrefixes: ['FLAC.Commander', 'FLAC-Commander'],
        iconKey: 'app-icons/flac-commander.svg',
        appDataDirNames: ['io.github.krocon.flac-commander'],
        defaultCliAlias: 'flac-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/flac-commander',
        parentToolId: null,
        supportsCliOpenPath: true,
      },
      preference: makePref('flac-commander', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: flacRel,
      updateStatus: { status: 'notInstalled', latest: '0.2.0' },
      availableReleaseCount: 1,
      hasChecksum: false,
    },
    {
      tool: {
        id: 'photo-commander',
        name: 'Photo Commander',
        tagline: 'Schneller Fotobetrachter, der deine Fotos nur liest',
        taglineI18n: {
          de: 'Schneller Fotobetrachter, der deine Fotos nur liest',
          en: 'Fast, read-only photo viewer for your folders',
          fr: 'Visionneuse de photos rapide, en lecture seule',
          es: 'Visor de fotos rápido y de solo lectura',
          pl: 'Szybka przeglądarka zdjęć działająca tylko do odczytu',
          ru: 'Быстрый просмотрщик фото в режиме «только чтение»',
        },
        description:
          'Zeigt die Fotos deiner Ordner als Raster und groß bis 400 %, auch RAW und HEIC, mit Kameradaten und Histogramm. Ohne Import, ohne Katalog, ohne Änderungen an deinen Dateien.',
        descriptionI18n: {
          de: 'Zeigt die Fotos deiner Ordner als Raster und groß bis 400 %, auch RAW und HEIC, mit Kameradaten und Histogramm. Ohne Import, ohne Katalog, ohne Änderungen an deinen Dateien.',
          en: 'Shows the photos in your folders as a grid and large up to 400%, including RAW and HEIC, with camera data and histogram. No import, no catalogue, no changes to your files.',
          fr: 'Affiche les photos de vos dossiers en grille et en grand jusqu’à 400 %, RAW et HEIC compris, avec données de prise de vue et histogramme. Sans import, sans catalogue, sans modifier vos fichiers.',
          es: 'Muestra las fotos de tus carpetas en cuadrícula y ampliadas hasta el 400 %, también RAW y HEIC, con datos de cámara e histograma. Sin importar, sin catálogo y sin modificar tus archivos.',
          pl: 'Pokazuje zdjęcia z folderów jako siatkę i w powiększeniu do 400%, także RAW i HEIC, z danymi aparatu i histogramem. Bez importu, bez katalogu, bez zmian w plikach.',
          ru: 'Показывает фото из ваших папок сеткой и крупно до 400 %, включая RAW и HEIC, с данными камеры и гистограммой. Без импорта, без каталога, без изменений в файлах.',
        },
        category: 'media',
        githubOwner: 'krocon',
        githubRepo: 'photo-commander',
        bundleIdentifier: 'io.github.krocon.photocommander',
        macAppName: 'Photo Commander.app',
        windowsExeNames: ['Photo Commander.exe', 'photo-commander.exe'],
        linuxBinaryNames: ['photo-commander', 'Photo.Commander'],
        assetPrefixes: ['Photo.Commander', 'Photo-Commander'],
        iconKey: 'app-icons/photo-commander.svg',
        appDataDirNames: ['io.github.krocon.photocommander'],
        defaultCliAlias: 'photo-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/photo-commander',
        parentToolId: null,
        supportsCliOpenPath: false,
      },
      preference: makePref('photo-commander', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: photoRel,
      updateStatus: { status: 'notInstalled', latest: '1.1.0' },
      availableReleaseCount: 1,
      hasChecksum: false,
    },
    {
      tool: {
        id: 'dev-commander-git-browser',
        name: 'Git-Browser',
        tagline: 'Dev-Commander-Begleit-App für Git-Historie & Diffs',
        taglineI18n: {
          de: 'Dev-Commander-Begleit-App für Git-Historie & Diffs',
          en: 'Dev Commander companion app for Git history & diffs',
          fr: 'Application compagnon Dev Commander pour historique Git et diffs',
          es: 'App complementaria de Dev Commander para historial Git y diffs',
          pl: 'Aplikacja towarzysząca Dev Commander do historii Git i diffów',
          ru: 'Приложение-компаньон Dev Commander для истории Git и diff',
        },
        description: 'Eigenständige Begleit-App aus dem Dev-Commander-Monorepo.',
        descriptionI18n: {
          de: 'Eigenständige Begleit-App aus dem Dev-Commander-Monorepo.',
          en: 'Standalone companion app from the Dev Commander monorepo.',
          fr: 'Application compagnon autonome issue du monorepo Dev Commander.',
          es: 'Aplicación complementaria independiente del monorepo de Dev Commander.',
          pl: 'Samodzielna aplikacja towarzysząca z monorepo Dev Commander.',
          ru: 'Автономное приложение-компаньон из монорепозитория Dev Commander.',
        },
        category: 'ide',
        githubOwner: 'krocon',
        githubRepo: 'dev-commander',
        bundleIdentifier: 'io.github.krocon.devcommander.gitbrowser',
        macAppName: 'Git-Browser.app',
        windowsExeNames: ['Git-Browser.exe'],
        linuxBinaryNames: ['git-browser'],
        assetPrefixes: ['Git-Browser'],
        iconKey: 'app-icons/dev-commander.svg',
        appDataDirNames: [],
        defaultCliAlias: 'git-browser',
        defaultLocalRepoPath: null,
        parentToolId: 'dev-commander',
        supportsCliOpenPath: true,
      },
      preference: makePref('dev-commander-git-browser', false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: dcRel,
      updateStatus: { status: 'notInstalled', latest: '1.0.0' },
      availableReleaseCount: 1,
      hasChecksum: true,
    },
  ];
}

@Injectable()
export class E2eMockBackendApi extends BackendApi {
  private settings: AppSettings = mergeSettings({
    ...DEFAULT_SETTINGS,
    theme: getE2eConfig().theme ?? 'dark',
    windowMode: getE2eConfig().windowMode ?? 'window',
  });
  private tools: ToolOverview[] = buildInitialTools();
  private projects: ProjectEntry[] = [
    {
      path: '/Users/marckronberg/dev.nosync/tool-commander',
      name: 'tool-commander',
      kind: 'gitRepo',
      gitBranch: 'main',
      sourceToolIds: ['dev-commander'],
      defaultToolId: 'dev-commander',
      pinned: true,
      lastAccessedAt: '2026-12-07T14:00:00Z',
    },
    {
      path: '/Users/marckronberg/dev.nosync/editlicious',
      name: 'editlicious',
      kind: 'workspace',
      gitBranch: 'main',
      sourceToolIds: ['editlicious'],
      defaultToolId: 'editlicious',
      pinned: false,
      lastAccessedAt: '2026-12-07T12:30:00Z',
    },
    {
      path: '/Users/marckronberg/dev.nosync/schema-commander',
      name: 'schema-commander',
      kind: 'gitRepo',
      gitBranch: 'feat/query-plan',
      sourceToolIds: ['dev-commander'],
      defaultToolId: 'dev-commander',
      pinned: false,
      lastAccessedAt: '2026-12-06T18:10:00Z',
    },
  ];
  private projectRoots: ProjectRoot[] = [
    {
      id: 1,
      path: '/Users/marckronberg/dev.nosync',
      maxDepth: 2,
      enabled: true,
      createdAt: '2026-12-01T09:00:00Z',
    },
  ];
  private downloads: DownloadJob[] = [];
  private activity: ActivityEvent[] = [
    {
      id: 1,
      ts: '2026-12-07T13:55:00Z',
      level: 'success',
      kind: 'releases_refreshed',
      toolId: null,
      title: 'Releases geprüft (8 Repos, 1 Update verfügbar)',
      detail: 'Neu geladen: 2, Cache (304): 6',
    },
    {
      id: 2,
      ts: '2026-12-07T13:10:00Z',
      level: 'error',
      kind: 'download_failed',
      toolId: 'network-commander',
      title: 'Download unterbrochen',
      detail: 'Zeitüberschreitung bei GitHub-CDN',
    },
  ];
  private cacheBytes = 18_500_000;
  private inactiveBytes = 118_000_000;
  private tokenConfigured = false;
  private settingsListeners = new Set<(s: AppSettings) => void>();
  private catalogListeners = new Set<() => void>();

  override async getAppInfo(): Promise<AppInfo> {
    return {
      name: 'Tool Commander',
      version: '0.1.0',
      os: 'macos',
      arch: 'aarch64',
      appDataDir: '/Users/marckronberg/Library/Application Support/io.github.krocon.toolcommander',
      defaultInstallDir:
        '/Users/marckronberg/Library/Application Support/io.github.krocon.toolcommander/apps',
    };
  }

  override async getSettings(): Promise<AppSettings> {
    return { ...this.settings };
  }

  override async updateSettings(patch: AppSettings): Promise<AppSettings> {
    this.settings = mergeSettings(patch);
    for (const fn of this.settingsListeners) {
      fn({ ...this.settings });
    }
    return { ...this.settings };
  }

  override async listActivity(): Promise<ActivityEvent[]> {
    return structuredClone(this.activity);
  }

  override async setWindowMode(mode: WindowMode): Promise<WindowMode> {
    await this.updateSettings({ ...this.settings, windowMode: mode });
    return mode;
  }

  override async hideWindow(): Promise<void> {
    return;
  }

  override async quitApp(): Promise<void> {
    return;
  }

  override async setPopoverPinned(pinned: boolean): Promise<boolean> {
    return pinned;
  }

  override async getAutostartStatus(): Promise<boolean> {
    return this.settings.autostart;
  }

  override async setAutostart(enabled: boolean): Promise<boolean> {
    await this.updateSettings({ ...this.settings, autostart: enabled });
    return enabled;
  }

  override async setGlobalShortcut(shortcut: string | null): Promise<ShortcutStatus> {
    await this.updateSettings({ ...this.settings, globalShortcut: shortcut });
    return { shortcut, registered: Boolean(shortcut), message: null };
  }

  override async listTools(): Promise<ToolOverview[]> {
    return structuredClone(this.tools);
  }

  override async rescanTools(): Promise<ToolOverview[]> {
    return structuredClone(this.tools);
  }

  override async launchTool(toolId: string): Promise<LaunchResult> {
    if (getE2eConfig().failLaunchToolIds?.includes(toolId)) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} konnte nicht gestartet werden.`);
    }
    return { toolId, launchedPath: `/Applications/${toolId}.app`, pid: 5510 };
  }

  override async toggleToolPin(toolId: string, pinned: boolean): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    found.preference.pinned = pinned;
    return structuredClone(found);
  }

  override async revealToolLocation(): Promise<void> {
    return;
  }

  override async openToolRepo(): Promise<void> {
    return;
  }

  override async openExternalUrl(): Promise<void> {
    return;
  }

  override async refreshReleases(): Promise<RefreshSummary> {
    return {
      checkedRepos: 8,
      updatedRepos: 1,
      cachedRepos: 7,
      updatesAvailable: this.tools.filter((t) => t.updateStatus.status === 'updateAvailable')
        .length,
      errors: [],
      checkedAt: new Date().toISOString(),
    };
  }

  override async listToolReleases(toolId: string): Promise<ToolRelease[]> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    return found?.latestRelease ? [structuredClone(found.latestRelease)] : [];
  }

  override async getGithubRateLimit(): Promise<RateLimitInfo | null> {
    return {
      limitTotal: this.tokenConfigured ? 5000 : 60,
      remaining: this.tokenConfigured ? 4980 : 54,
      resetAt: '2026-12-07T15:00:00Z',
      authenticated: this.tokenConfigured,
    };
  }

  override async getGithubTokenStatus(): Promise<TokenStatus> {
    return {
      configured: this.tokenConfigured,
      rateLimit: await this.getGithubRateLimit(),
    };
  }

  override async setGithubToken(token: string): Promise<TokenStatus> {
    if (!token.trim()) {
      throw new AppError('INVALID_INPUT', 'Token darf nicht leer sein.');
    }
    this.tokenConfigured = true;
    return this.getGithubTokenStatus();
  }

  override async clearGithubToken(): Promise<TokenStatus> {
    this.tokenConfigured = false;
    return this.getGithubTokenStatus();
  }

  override async enqueueDownload(toolId: string, version: string): Promise<DownloadJob> {
    const job: DownloadJob = {
      id: `dl-${this.downloads.length + 1}`,
      toolId,
      version,
      assetName: `${toolId}_${version}.app.tar.gz`,
      url: `https://github.com/krocon/${toolId}/releases/download/v${version}/${toolId}.app.tar.gz`,
      checksumUrl: null,
      expectedSize: 18_400_000,
      downloadedBytes: 18_400_000,
      speedBytesPerSec: 9_200_000,
      etaSeconds: 0,
      status: 'completed',
      verification: { state: 'verified', sha256: 'a'.repeat(64) },
      cachedPath: `/tmp/${toolId}-${version}.tar.gz`,
      error: null,
    };
    this.downloads.unshift(job);
    return structuredClone(job);
  }

  override async cancelDownload(): Promise<void> {
    return;
  }

  override async retryDownload(jobId: string): Promise<DownloadJob> {
    return this.enqueueDownload(jobId, '1.0.0');
  }

  override async listDownloads(): Promise<DownloadJob[]> {
    return structuredClone(this.downloads);
  }

  override async clearFinishedDownloads(): Promise<void> {
    this.downloads = [];
  }

  override async installTool(
    toolId: string,
    version?: string,
    makeActive = true,
  ): Promise<InstallJobResult> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    const ver = version ?? found.latestRelease?.version ?? '1.0.0';
    const inst = {
      toolId,
      version: ver,
      installPath: `/Users/marc/Library/Application Support/tool-commander/apps/${toolId}/${ver}/${found.tool.macAppName}`,
      executablePath: `/Users/marc/Library/Application Support/tool-commander/apps/${toolId}/${ver}/${found.tool.macAppName}/Contents/MacOS/app`,
      source: 'managed' as const,
      isActive: makeActive,
      installedAt: new Date().toISOString(),
      sizeBytes: 25_000_000,
      sha256: 'a'.repeat(64),
    };
    if (makeActive) {
      for (const item of found.installations) {
        item.isActive = false;
      }
      found.activeInstallation = inst;
      found.updateStatus = { status: 'upToDate' };
    }
    found.installations = [inst, ...found.installations.filter((i) => i.version !== ver)];
    return {
      toolId,
      version: ver,
      installPath: inst.installPath,
      executablePath: inst.executablePath,
      sha256: inst.sha256,
      activated: makeActive,
    };
  }

  override async updateTool(toolId: string): Promise<InstallJobResult> {
    return this.installTool(toolId, undefined, true);
  }

  override async updateAllTools(): Promise<BatchUpdateResult> {
    const updated = [];
    for (const entry of this.tools) {
      if (entry.updateStatus.status === 'updateAvailable') {
        const res = await this.installTool(entry.tool.id, entry.updateStatus.latest, true);
        updated.push({
          toolId: entry.tool.id,
          toolName: entry.tool.name,
          version: res.version,
          reason: null,
        });
      }
    }
    return { updated, skippedRunning: [], failed: [] };
  }

  override async switchToolVersion(toolId: string, version: string): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    for (const inst of found.installations) {
      inst.isActive = inst.version === version;
      if (inst.isActive) {
        found.activeInstallation = inst;
      }
    }
    return structuredClone(found);
  }

  override async uninstallTool(toolId: string, version?: string): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    const target = version ?? found.activeInstallation?.version;
    found.installations = found.installations.filter((i) => i.version !== target);
    found.activeInstallation = found.installations[0] ?? null;
    if (found.activeInstallation) {
      found.activeInstallation.isActive = true;
    } else if (found.latestRelease) {
      found.updateStatus = { status: 'notInstalled', latest: found.latestRelease.version };
    }
    return structuredClone(found);
  }

  override async syncExternalTool(toolId: string, externalPath: string): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found || !found.activeInstallation) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    const active = found.activeInstallation;
    found.installations = found.installations.map((i) =>
      i.source === 'external' && i.installPath === externalPath
        ? { ...i, version: active.version, codeSigned: active.codeSigned }
        : i,
    );
    return structuredClone(found);
  }

  override async removeExternalTool(toolId: string, externalPath: string): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    found.installations = found.installations.filter(
      (i) => !(i.source === 'external' && i.installPath === externalPath),
    );
    return structuredClone(found);
  }

  override async listProjects(): Promise<ProjectEntry[]> {
    return structuredClone(this.projects);
  }

  override async rescanProjects(): Promise<ProjectEntry[]> {
    return structuredClone(this.projects);
  }

  override async openProject(path: string, toolId: string): Promise<LaunchResult> {
    return { toolId, launchedPath: path, pid: 7777 };
  }

  override async toggleProjectPin(path: string, pinned: boolean): Promise<void> {
    const found = this.projects.find((p) => p.path === path);
    if (found) {
      found.pinned = pinned;
    }
  }

  override async setProjectPreferredTool(path: string, toolId: string): Promise<void> {
    const found = this.projects.find((p) => p.path === path);
    if (found) {
      found.defaultToolId = toolId;
    }
  }

  override async hideProject(path: string): Promise<void> {
    this.projects = this.projects.filter((p) => p.path !== path);
  }

  override async revealProjectInFinder(): Promise<void> {
    return;
  }

  override async listProjectRoots(): Promise<ProjectRoot[]> {
    return structuredClone(this.projectRoots);
  }

  override async addProjectRoot(path: string, maxDepth = 2): Promise<ProjectRoot> {
    const root: ProjectRoot = {
      id: this.projectRoots.length + 1,
      path,
      maxDepth,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    this.projectRoots.push(root);
    return structuredClone(root);
  }

  override async removeProjectRoot(id: number): Promise<void> {
    this.projectRoots = this.projectRoots.filter((r) => r.id !== id);
  }

  override async pickFolderDialog(): Promise<string | null> {
    return '/Users/marckronberg/dev.nosync/extra';
  }

  override async getShellScriptsStatus(): Promise<ShellScriptsStatus> {
    return {
      enabled: this.settings.shellScriptsEnabled,
      dir: '/Users/marckronberg/.local/bin',
      exists: true,
      writable: true,
      inPath: true,
      shellHint: 'export PATH="/Users/marckronberg/.local/bin:$PATH"',
      managedScripts: ['dev-commander', 'editlicious'],
      dcCliInstalled: true,
    };
  }

  override async configureShellScripts(enabled: boolean): Promise<ShellScriptsStatus> {
    await this.updateSettings({ ...this.settings, shellScriptsEnabled: enabled });
    return this.getShellScriptsStatus();
  }

  override async syncShellScripts(): Promise<ShellSyncReport> {
    return {
      written: ['dev-commander', 'editlicious'],
      removed: [],
      conflicts: [{ alias: 'dc', existingPath: '/Users/marckronberg/.local/bin/dc' }],
    };
  }

  override async installDcCli(): Promise<CliInstallResult> {
    return { binaryPath: '/Users/marckronberg/.local/bin/dc', version: '1.0.0' };
  }

  override async scanDevWorkspaceBase(baseDir: string): Promise<DevWorkspaceBinding[]> {
    await this.updateSettings({ ...this.settings, devModeEnabled: true, devBaseDir: baseDir });
    return [{ toolId: 'dev-commander', repoPath: `${baseDir}/dev-commander` }];
  }

  override async listDevWorkspaces(): Promise<DevWorkspaceInfo[]> {
    return [
      {
        toolId: 'dev-commander',
        repoPath: '/Users/marckronberg/dev.nosync/dev-commander',
        branch: 'main',
        localVersion: '1.0.0',
        localBundlePath: null,
        localAheadOfRelease: false,
      },
    ];
  }

  override async launchLocalDevBuild(toolId: string): Promise<LaunchResult> {
    return { toolId, launchedPath: `/tmp/dev/${toolId}.app`, pid: 8888 };
  }

  override async getSchedulerStatus(): Promise<SchedulerStatus> {
    return {
      running: true,
      lastCheckAt: '2026-12-07T13:55:00Z',
      nextCheckAt: '2026-12-07T14:55:00Z',
      pendingAutoUpdates: [],
    };
  }

  override async triggerSchedulerNow(): Promise<RefreshSummary> {
    return this.refreshReleases();
  }

  override async queryActivity(filter: {
    level?: string;
    toolId?: string;
    query?: string;
  }): Promise<ActivityEvent[]> {
    return this.activity.filter((ev) => {
      if (filter.level && ev.level !== filter.level) return false;
      if (filter.toolId && ev.toolId !== filter.toolId) return false;
      if (filter.query && !ev.title.toLowerCase().includes(filter.query.toLowerCase())) {
        return false;
      }
      return true;
    });
  }

  override async clearActivityOlderThan(): Promise<number> {
    return 0;
  }

  override async exportActivityJson(): Promise<string | null> {
    return '/tmp/activity.json';
  }

  override async sendTestNotification(): Promise<void> {
    return;
  }

  override async updateToolPreference(pref: ToolPreference): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === pref.toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${pref.toolId} nicht gefunden.`);
    }
    found.preference = structuredClone(pref);
    return structuredClone(found);
  }

  override async openToolAppDataDir(): Promise<void> {
    return;
  }

  override async analyzeStorage(): Promise<StorageBreakdown> {
    return {
      downloadCacheBytes: this.cacheBytes,
      downloadCacheFileCount: this.cacheBytes > 0 ? 1 : 0,
      activeAppsBytes: 148_000_000,
      inactiveVersionsBytes: this.inactiveBytes,
      totalManagedBytes: 148_000_000 + this.cacheBytes + this.inactiveBytes,
      perTool: [
        {
          toolId: 'dev-commander',
          toolName: 'Dev Commander',
          activeBytes: 124_000_000,
          inactiveBytes: this.inactiveBytes,
          inactiveVersionCount: this.inactiveBytes > 0 ? 1 : 0,
          appDataBytes: 4_800_000,
        },
      ],
    };
  }

  override async clearDownloadCache(): Promise<CleanupResult> {
    const freed = this.cacheBytes;
    this.cacheBytes = 0;
    return { removedItems: freed > 0 ? 1 : 0, freedBytes: freed };
  }

  override async pruneInactiveVersions(): Promise<CleanupResult> {
    const freed = this.inactiveBytes;
    this.inactiveBytes = 0;
    return { removedItems: freed > 0 ? 1 : 0, freedBytes: freed };
  }

  override async addCustomTool(input: AddCustomToolInput): Promise<CatalogTool> {
    const tool: CatalogTool = {
      id: `custom-${input.repo.toLowerCase()}`,
      name: input.name,
      tagline: input.tagline || `GitHub-App ${input.owner}/${input.repo}`,
      description: `Benutzerdefinierte App aus https://github.com/${input.owner}/${input.repo}`,
      category: input.category,
      githubOwner: input.owner,
      githubRepo: input.repo,
      bundleIdentifier: `io.github.${input.owner}.${input.repo}`,
      macAppName: input.macAppName || `${input.name}.app`,
      windowsExeNames: [`${input.name}.exe`],
      linuxBinaryNames: [input.repo.toLowerCase()],
      assetPrefixes: [input.assetPrefix || input.name],
      iconKey: 'icon.svg',
      appDataDirNames: [],
      defaultCliAlias: input.repo.toLowerCase(),
      defaultLocalRepoPath: null,
      parentToolId: null,
      supportsCliOpenPath: false,
      isCustom: true,
    };
    this.tools.push({
      tool,
      preference: makePref(tool.id, false),
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: null,
      updateStatus: { status: 'noReleasePublished' },
      availableReleaseCount: 0,
      hasChecksum: false,
    });
    for (const fn of this.catalogListeners) {
      fn();
    }
    return structuredClone(tool);
  }

  override async deleteCustomTool(toolId: string): Promise<void> {
    this.tools = this.tools.filter((t) => t.tool.id !== toolId);
    for (const fn of this.catalogListeners) {
      fn();
    }
  }

  override async probeCustomToolGithub(owner: string, repo: string): Promise<CustomToolProposal> {
    const cleanName = repo
      .split(/[-_.]/)
      .filter(Boolean)
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' ');
    return {
      owner,
      repo,
      name: cleanName,
      tagline: `Desktop-App aus ${owner}/${repo}`,
      assetPrefix: cleanName.replace(/ /g, '.'),
      macAppName: `${cleanName}.app`,
      detectedAssetCount: 4,
    };
  }

  override async exportCustomCatalogJson(): Promise<string> {
    return JSON.stringify(
      this.tools.filter((t) => t.tool.isCustom).map((t) => t.tool),
      null,
      2,
    );
  }

  override async importCustomCatalogJson(): Promise<number> {
    return 0;
  }

  override async checkSelfUpdate(): Promise<SelfUpdateInfo> {
    if (getE2eConfig().showSelfUpdate) {
      return {
        currentVersion: '0.1.0',
        latestVersion: '0.2.0',
        updateAvailable: true,
        releaseNotesAst: [],
        assetName: 'Tool.Commander_0.2.0_universal.dmg',
        assetDownloadUrl:
          'https://github.com/krocon/tool-commander/releases/download/v0.2.0/Tool.Commander_0.2.0_universal.dmg',
        assetSize: 12_500_000,
        checksumUrl: null,
        hasChecksum: true,
        releaseUrl: 'https://github.com/krocon/tool-commander/releases/tag/v0.2.0',
      };
    }
    return {
      currentVersion: '0.1.0',
      latestVersion: '0.1.0',
      updateAvailable: false,
      releaseNotesAst: [],
      assetName: null,
      assetDownloadUrl: null,
      assetSize: 0,
      checksumUrl: null,
      hasChecksum: false,
      releaseUrl: null,
    };
  }

  override async downloadSelfUpdate(): Promise<DownloadJob> {
    return this.enqueueDownload('tool-commander', '0.2.0');
  }

  override async collectDiagnostics(): Promise<SystemDiagnostics> {
    return {
      appVersion: '0.1.0',
      os: 'macos',
      arch: 'aarch64',
      sqliteSchemaVersion: 6,
      dbSizeBytes: 65_536,
      githubRateLimit: await this.getGithubRateLimit(),
      githubTokenConfigured: this.tokenConfigured,
      managedPaths: [
        {
          label: 'App-Daten',
          path: '~/Library/Application Support/tool-commander',
          exists: true,
          writable: true,
        },
        {
          label: 'Installationsordner',
          path: '~/Library/Application Support/tool-commander/apps',
          exists: true,
          writable: true,
        },
      ],
      shellDirInPath: true,
      recentErrors: [],
    };
  }

  override async formatDiagnosticsMarkdown(anonymizeHome: boolean): Promise<string> {
    return `# Tool Commander – System-Diagnose\n\n- Version: v0.1.0\n- Home anonymisiert: ${anonymizeHome}`;
  }

  override async openLogsDir(): Promise<void> {
    return;
  }

  override async exportConfigDialog(): Promise<string | null> {
    return '/tmp/tool-commander-backup.json';
  }

  override async previewConfigImportDialog(): Promise<ConfigImportDialogSelection | null> {
    return {
      path: '/tmp/tool-commander-backup.json',
      preview: {
        schemaVersion: 1,
        exportedAt: '2026-12-07T12:00:00Z',
        appVersion: '0.1.0',
        toolPreferenceCount: 2,
        customToolCount: 1,
        projectRootCount: 1,
      },
    };
  }

  override async applyConfigImport(): Promise<ConfigImportResult> {
    return { importedPreferences: 2, importedCustomTools: 1, importedProjectRoots: 1 };
  }

  override async onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn> {
    this.settingsListeners.add(handler);
    return () => {
      this.settingsListeners.delete(handler);
    };
  }

  override async onWindowVisibility(): Promise<UnlistenFn> {
    return () => {
      /* noop */
    };
  }

  override async onTrayCheckUpdates(): Promise<UnlistenFn> {
    return () => {
      /* noop */
    };
  }

  override async onReleasesUpdated(): Promise<UnlistenFn> {
    return () => {
      /* noop */
    };
  }

  override async onDownloadProgress(): Promise<UnlistenFn> {
    return () => {
      /* noop */
    };
  }

  override async onInstallProgress(): Promise<UnlistenFn> {
    return () => {
      /* noop */
    };
  }

  override async onCatalogChanged(handler: () => void): Promise<UnlistenFn> {
    this.catalogListeners.add(handler);
    return () => {
      this.catalogListeners.delete(handler);
    };
  }
}
