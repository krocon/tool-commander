# Tool Commander

> [English](README.md) · [Deutsch](README-de.md) · [Français](README-fr.md) · [Español](README-es.md) · [Polski](README-pl.md) · **[Русский](README-ru.md)**

**Tool Commander** — это нативное настольное приложение и утилита системного трея, вдохновлённая [JetBrains Toolbox App](https://www.jetbrains.com/toolbox-app/), для обнаружения, установки, обновления, отката версий и запуска настольных приложений линейки Commander / Krocon и локальных проектов из одного окна.

Создано на **Tauri 2 (Rust, Edition 2024)**, **Angular 22 (Signals без Zone.js и Standalone `OnPush`)** и **SQLite**.

<p align="center">
  <img src="docs/screenshots/tools-dark.png" alt="Tool Commander — Экран инструментов в тёмной теме" width="880" />
</p>

<details>
<summary>Больше скриншотов (Светлая тема, Popover в трее &amp; Projects Hub)</summary>

<p align="center">
  <img src="docs/screenshots/tools-light.png" alt="Tool Commander — Экран инструментов в светлой теме" width="820" />
</p>

<p align="center">
  <img src="docs/screenshots/popover-dark.png" alt="Tool Commander — Компактный поповер системного трея (440x680)" width="360" />
  <img src="docs/screenshots/projects-dark.png" alt="Tool Commander — Projects Hub с ветками Git" width="520" />
</p>

</details>

---

## Встроенные приложения

Tool Commander поставляется с преднастроенным каталогом всех 13 настольных приложений Commander / Krocon (плюс 4 дополнительных приложения-компаньона Dev Commander) и позволяет добавлять любые собственные GitHub-приложения во время работы:

| Приложение               | Репозиторий                                                                           | Категория        | Особенности                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Dev Commander**        | [`krocon/dev-commander`](https://github.com/krocon/dev-commander)                     | IDE и код        | Кроссплатформенная IDE + 4 компаньона (`Super-Editor`, `File-Compare`, `Git-Browser`, `Shell Console`) и CLI `dc` |
| **Log Commander**        | [`krocon/log-commander`](https://github.com/krocon/log-commander)                     | Диагностика      | Просмотрщик логов в реальном времени с конвейерами фильтров и MCP-сайдкаром                                       |
| **Schema Commander**     | [`krocon/schema-commander`](https://github.com/krocon/schema-commander)               | Базы данных      | Современный SQL-клиент (релизы проверяются по `SHA256SUMS.txt`)                                                   |
| **Color Commander**      | [`krocon/color-commander`](https://github.com/krocon/color-commander)                 | Дизайн           | Студия цветов, палитр и контрастности WCAG                                                                        |
| **Screenshot Commander** | [`krocon/screenshot-commander`](https://github.com/krocon/screenshot-commander)       | Дизайн           | Быстрый инструмент для снимков экрана и пометок с текстом, маркером, стрелками и линиями от руки                  |
| **AppIconic**            | [`krocon/app-iconic`](https://github.com/krocon/app-iconic)                           | Дизайн           | Многослойный редактор Apple `.icon` (с поддержкой локального режима Dev-Workspace)                                |
| **Network Commander**    | [`krocon/network-commander`](https://github.com/krocon/network-commander)             | Сеть             | LAN-сканер, тест скорости и анализатор пакетов                                                                    |
| **Files and Folders**    | [`krocon/files-and-folders-tauri`](https://github.com/krocon/files-and-folders-tauri) | Файлы и редактор | Двухпанельный файловый менеджер (FnF) с управлением с клавиатуры                                                  |
| **Editlicious**          | [`krocon/editlicious`](https://github.com/krocon/editlicious)                         | Файлы и редактор | Минималистичный текстовый редактор для многогигабайтных файлов                                                    |
| **Task Commander**       | [`krocon/task-commander`](https://github.com/krocon/task-commander)                   | Диагностика      | Монитор CPU, GPU, RAM, дисков, сети и процессов в реальном времени с 17 темами                                    |
| **Comic Commander**      | [`krocon/comic-commander-tauri`](https://github.com/krocon/comic-commander-tauri)     | Медиа            | Браузер комиксов с сеткой обложек, полкой и встроенной читалкой (CBZ, CBR, CB7, CBT, PDF)                         |
| **FLAC Commander**       | [`krocon/flac-commander`](https://github.com/krocon/flac-commander)                   | Медиа            | Музыкальный плеер с 47 скинами, воспроизведением без пауз и нативным аудиодвижком                                 |
| **Photo Commander**      | [`krocon/photo-commander`](https://github.com/krocon/photo-commander)                 | Медиа            | Быстрый просмотрщик фото только для чтения с RAW/HEIC, данными камеры и гистограммой                              |

---

## Ключевые возможности

- **Системный трей и два режима окна:** Незаметно работает в строке меню / трее с меню быстрого запуска. Мгновенное переключение между компактным **Поповером (`460×680`)** и полным **Окном (`1000×700`)**, с автозапуском и настраиваемым глобальным хоткеем.
- **Локальное обнаружение и индикаторы работы:** Автоматически находит установленные приложения (`/Applications`, `~/Applications`, Windows `%LOCALAPPDATA%` / Program Files, Linux `.AppImage` / PATH) и отображает запущенные процессы без фонового опроса при скрытом окне.
- **Лента релизов GitHub и безопасные заметки о релизах:** Кэширование по ETag (`304 Not Modified`) и опциональный GitHub Personal Access Token строго в системном хранилище ключей (`5 000 зап/ч`). Заметки о релизах разбираются в безопасный Markdown AST на Rust — без `innerHTML` и XSS.
- **Проверенная очередь загрузок и кроссплатформенные установщики:** Параллельные потоковые загрузки с отображением скорости/ETA, строгий белый список HTTPS-хостов и автоматическая проверка `SHA256SUMS.txt`. Поддержка macOS (`.app.tar.gz`, `.app.zip`, `.dmg`), Windows (NSIS / MSI) и Linux (`.AppImage` + `.desktop`).
- **Обновление всех в один клик, параллельные версии и откат:** Сохраняет предыдущие версии для мгновенного отката, поддерживает параллельную установку нескольких версий и защищает запущенные приложения от перезаписи.
- **Projects Hub:** Объединяет недавние рабочие пространства `dev-commander`, `editlicious`, `app-iconic` и `files-and-folders`, а также сканирует локальные Git-репозитории с отображением веток, закреплением и выбором _«Открыть с помощью…»_.
- **Shell-скрипты, CLI `dc` и режим Dev-Workspace:** Генерирует безопасные обёртки в `PATH` (защищая сторонние файлы маркером владения), устанавливает бинарник CLI `dc` и подключает локальные исходные репозитории (бейдж `DEV`, ветка Git, локальная версия и запуск локальных сборок).
- **Фоновые автообновления, менеджер хранилища и пользовательские приложения:** Тихие проверки по расписанию с системными уведомлениями, каналы релизов для каждого инструмента (`Stable` / `Pre-release`), пользовательские аргументы запуска и проверенные переменные окружения, очистка кэша/откатов в один клик и мастер _«Определить с GitHub»_.
- **Самообновление, очищенная диагностика и резервное копирование настроек:** Проверяет обновления `krocon/tool-commander`, формирует диагностические отчёты в Markdown без секретов и транзакционно экспортирует/импортирует резервные копии конфигурации без токенов.
- **Полная локализация на 6 языках:** Поддерживает русский, английский, немецкий, французский, испанский и польский языки (плюс автоматическое определение языка системы) в интерфейсе, нативном меню трея, системных уведомлениях, каталоге приложений, документации и на сайте.

---

## Горячие клавиши

| Сочетание                         | Действие                                                  |
| --------------------------------- | --------------------------------------------------------- |
| `Cmd/Ctrl + K`                    | Фокус на строку поиска                                    |
| `Cmd/Ctrl + 1 / 2 / 3`            | Переключение между Инструментами, Проектами и Активностью |
| `Cmd/Ctrl + ,`                    | Открыть настройки                                         |
| `Стрелка вверх / вниз`            | Навигация по списку инструментов                          |
| `Enter`                           | Открыть / запустить выбранный элемент                     |
| `Escape`                          | Закрыть диалог или скрыть поповер трея                    |
| Глобальный хоткей (настраиваемый) | Показать / скрыть Tool Commander из любого окна           |

---

## Установка

Скачайте последний пакет для вашей платформы на странице [GitHub Releases](https://github.com/krocon/tool-commander/releases/latest) и сверьте контрольную сумму по файлу `SHA256SUMS.txt`:

- **macOS (Apple Silicon и Intel):** `.dmg` или `.app.tar.gz`
- **Windows (x64):** `-setup.exe` (NSIS) или `.msi`
- **Linux (x64):** `.AppImage`, `.deb` или `.rpm`

> **Примечание о подписи кода:** Приложение для macOS подписано сертификатом Apple Developer ID и нотаризовано Apple, поэтому открывается как любое другое приложение. Установщики для Windows пока не подписаны: в Windows выберите **Подробнее → Выполнить в любом случае** в окне SmartScreen.

---

## Разработка

### Требования

- **Node.js 24+** и **pnpm 10+**
- **Rust stable** (Edition 2024) + системные зависимости Tauri 2 (Xcode CLT на macOS; WebView2 на Windows; `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `libxdo-dev`, `libssl-dev` на Linux)

### Основные команды

```bash
pnpm install              # Установить зависимости фронтенда
pnpm tauri:dev            # Запустить Tool Commander в режиме разработки
pnpm check                # Полная проверка: Prettier, ESLint, контраст WCAG, Vitest, ng build, rustfmt, clippy, cargo test
pnpm e2e                  # E2E-тесты Playwright (Поповер и Окно, Тёмная и Светлая темы)
pnpm versions:check       # Проверить совпадение версий в package.json и Cargo.toml
pnpm licenses:report      # Перегенерировать THIRD-PARTY-NOTICES.txt
pnpm tauri:build          # Собрать нативные релизные установщики
```

---

## Документация

- [Архитектура и модель безопасности](docs/ru/architecture.md)
- [Токены тем и контраст WCAG AA](docs/ru/themes.md)
- [Чек-лист релиза и подпись кода](docs/ru/release.md)
- [Руководство разработчика (`CLAUDE.md`)](CLAUDE.md)

## Лицензия

MIT © Marc Kronberg — см. [LICENSE](LICENSE) и [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
