# Tool Commander

> [English](README.md) · [Deutsch](README-de.md) · [Français](README-fr.md) · [Español](README-es.md) · **[Polski](README-pl.md)** · [Русский](README-ru.md)

**Tool Commander** to natywny menedżer aplikacji desktopowych w zasobniku systemowym — inspirowany [JetBrains Toolbox App](https://www.jetbrains.com/toolbox-app/) — do wykrywania, instalowania, aktualizowania, przywracania starszych wersji (rollback) i uruchamiania pakietu aplikacji Commander / Krocon oraz lokalnych projektów z jednego miejsca.

Zbudowany w oparciu o **Tauri 2 (Rust, Edycja 2024)**, **Angular 22 (Signals bez Zone.js i komponenty Standalone `OnPush`)** oraz **SQLite**.

<p align="center">
  <img src="docs/screenshots/tools-dark.png" alt="Tool Commander — Widok narzędzi w trybie ciemnym" width="880" />
</p>

<details>
<summary>Więcej zrzutów ekranu (Tryb jasny, Popover w zasobniku &amp; Projects Hub)</summary>

<p align="center">
  <img src="docs/screenshots/tools-light.png" alt="Tool Commander — Widok narzędzi w trybie jasnym" width="820" />
</p>

<p align="center">
  <img src="docs/screenshots/popover-dark.png" alt="Tool Commander — Kompaktowy popover zasobnika (440x680)" width="360" />
  <img src="docs/screenshots/projects-dark.png" alt="Tool Commander — Projects Hub z gałęziami Git" width="520" />
</p>

</details>

---

## Zawarte aplikacje

Tool Commander zawiera wstępnie skonfigurowany katalog wszystkich 13 aplikacji desktopowych Commander / Krocon (plus 4 opcjonalne aplikacje towarzyszące Dev Commander) i umożliwia dodanie dowolnej własnej aplikacji z GitHuba w czasie działania:

| Aplikacja                | Repozytorium                                                                          | Kategoria      | Najważniejsze cechy                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Dev Commander**        | [`krocon/dev-commander`](https://github.com/krocon/dev-commander)                     | IDE i kod      | Wieloplatformowe IDE + 4 aplikacje towarzyszące (`Super-Editor`, `File-Compare`, `Git-Browser`, `Shell Console`) i CLI `dc` |
| **Log Commander**        | [`krocon/log-commander`](https://github.com/krocon/log-commander)                     | Diagnostyka    | Przeglądarka logów na żywo z potokami filtrów i sidecarem MCP                                                               |
| **Schema Commander**     | [`krocon/schema-commander`](https://github.com/krocon/schema-commander)               | Bazy danych    | Nowoczesny klient SQL (wydania weryfikowane przez `SHA256SUMS.txt`)                                                         |
| **Color Commander**      | [`krocon/color-commander`](https://github.com/krocon/color-commander)                 | Projektowanie  | Studio kolorów, palet i kontrastu WCAG                                                                                      |
| **Screenshot Commander** | [`krocon/screenshot-commander`](https://github.com/krocon/screenshot-commander)       | Projektowanie  | Szybki pomocnik do zrzutów ekranu i adnotacji z tekstem, zakreśleniami, strzałkami i liniami odręcznymi                     |
| **AppIconic**            | [`krocon/app-iconic`](https://github.com/krocon/app-iconic)                           | Projektowanie  | Wielowarstwowy kompozytor Apple `.icon` (wsparcie lokalnego trybu Dev-Workspace)                                            |
| **Network Commander**    | [`krocon/network-commander`](https://github.com/krocon/network-commander)             | Sieć           | Skaner LAN, test prędkości i analizator pakietów                                                                            |
| **Files and Folders**    | [`krocon/files-and-folders-tauri`](https://github.com/krocon/files-and-folders-tauri) | Pliki i edytor | Dwupanelowy menedżer plików (FnF) nastawiony na klawiaturę                                                                  |
| **Editlicious**          | [`krocon/editlicious`](https://github.com/krocon/editlicious)                         | Pliki i edytor | Minimalistyczny edytor tekstu stworzony do wielogigabajtowych plików                                                        |
| **Task Commander**       | [`krocon/task-commander`](https://github.com/krocon/task-commander)                   | Diagnostyka    | Monitor CPU, GPU, RAM, dysku, sieci i procesów w czasie rzeczywistym z 17 motywami                                          |
| **Comic Commander**      | [`krocon/comic-commander-tauri`](https://github.com/krocon/comic-commander-tauri)     | Multimedia     | Przeglądarka komiksów z siatką okładek, półką i wbudowanym czytnikiem (CBZ, CBR, CB7, CBT, PDF)                             |
| **FLAC Commander**       | [`krocon/flac-commander`](https://github.com/krocon/flac-commander)                   | Multimedia     | Odtwarzacz muzyki z 47 skórkami, odtwarzaniem bez przerw i natywnym silnikiem audio                                         |
| **Photo Commander**      | [`krocon/photo-commander`](https://github.com/krocon/photo-commander)                 | Multimedia     | Szybka przeglądarka zdjęć tylko do odczytu z RAW/HEIC, danymi aparatu i histogramem                                         |

---

## Główne funkcje

- **Zasobnik systemowy i dwa tryby okna:** Działa dyskretnie w pasku menu / zasobniku systemowym z menu szybkiego uruchamiania. Płynnie przełączaj między kompaktowym **Popoverem (`460×680`)** a pełnym **Oknem desktopowym (`1000×700`)**, z opcjonalnym autostartem i konfigurowalnym skrótem globalnym.
- **Lokalne wykrywanie i status na żywo:** Automatycznie wykrywa lokalnie zainstalowane aplikacje (`/Applications`, `~/Applications`, Windows `%LOCALAPPDATA%` / Program Files, Linux `.AppImage` / PATH) i wyświetla działające instancje bez odpytywania w tle, gdy okno jest ukryte.
- **Kanał GitHub Releases i bezpieczne notatki wydań:** Sprawdzanie wydań z cache ETag (`304 Not Modified`) i opcjonalnym tokenem GitHub przechowywanym wyłącznie w pęku kluczy systemu (`5 000 zapytań/h`). Notatki wydań są parsowane do bezpiecznego drzewa Markdown AST w Rust — zero `innerHTML`, zero XSS.
- **Weryfikowana kolejka pobierania i instalatory wieloplatformowe:** Równoległe pobieranie strumieniowe z prędkością/ETA, ścisłą listą dozwolonych hostów HTTPS i automatyczną weryfikacją `SHA256SUMS.txt`. Obsługuje macOS (`.app.tar.gz`, `.app.zip`, `.dmg`), Windows (NSIS / MSI) i Linux (`.AppImage` + `.desktop`).
- **Aktualizacja jednym kliknięciem, wersje równoległe i rollback:** Zachowuje poprzednie wersje do natychmiastowego przywrócenia, obsługuje instalację wielu wersji obok siebie i blokuje nadpisywanie aktualnie uruchomionych aplikacji.
- **Projects Hub:** Agreguje ostatnie przestrzenie robocze z `dev-commander`, `editlicious`, `app-iconic` i `files-and-folders`, a także skaner repozytoriów Git w systemie plików z etykietami gałęzi, przypinaniem i wyborem _„Otwórz w…”_.
- **Skrypty powłoki, CLI `dc` i tryb Dev-Workspace:** Generuje bezpieczne wrappery w `PATH` (chroniąc obce pliki znacznikiem własności), instaluje binarkę CLI `dc` i łączy lokalne repozytoria źródłowe (odznaka `DEV`, gałąź Git, lokalna wersja i uruchamianie lokalnych buildów).
- **Autoaktualizacje w tle, menedżer pamięci i własne aplikacje:** Ciche harmonogramowe sprawdzanie z natywnymi powiadomieniami OS, kanały wydań na narzędzie (`Stable` / `Pre-release`), własne argumenty uruchomieniowe i walidowane zmienne środowiskowe, czyszczenie pamięci podręcznej jednym kliknięciem oraz kreator _„Wykryj z GitHub”_.
- **Self-Update, zanonimizowana diagnostyka i kopia konfiguracji:** Sprawdza aktualizacje `krocon/tool-commander`, generuje raporty diagnostyczne Markdown bez sekretów i transakcyjnie eksportuje/importuje kopie zapasowe konfiguracji bez tokenów.
- **Pełna lokalizacja w 6 językach:** Obsługuje język polski, angielski, niemiecki, francuski, hiszpański i rosyjski (oraz automatyczne wykrywanie języka systemu) w interfejsie, natywnym menu zasobnika, powiadomieniach systemowych, katalogu aplikacji, dokumentacji i na stronie internetowej.

---

## Skróty klawiszowe

| Skrót                           | Akcja                                                     |
| ------------------------------- | --------------------------------------------------------- |
| `Cmd/Ctrl + K`                  | Fokus na pole wyszukiwania                                |
| `Cmd/Ctrl + 1 / 2 / 3`          | Przełączanie między Narzędziami, Projektami i Aktywnością |
| `Cmd/Ctrl + ,`                  | Otwórz Ustawienia                                         |
| `Strzałka w górę / w dół`       | Nawigacja po liście narzędzi                              |
| `Enter`                         | Otwórz / uruchom wybrany element                          |
| `Escape`                        | Zamknij okno dialogowe lub ukryj popover zasobnika        |
| Skrót globalny (konfigurowalny) | Pokaż / ukryj Tool Commander z dowolnego miejsca          |

---

## Instalacja

Pobierz najnowszy pakiet dla swojej platformy z [GitHub Releases](https://github.com/krocon/tool-commander/releases/latest) i zweryfikuj sumę kontrolną w `SHA256SUMS.txt`:

- **macOS (Apple Silicon i Intel):** `.dmg` lub `.app.tar.gz`
- **Windows (x64):** `-setup.exe` (NSIS) lub `.msi`
- **Linux (x64):** `.AppImage`, `.deb` lub `.rpm`

> **Uwaga dotycząca podpisywania kodu:** Aplikacja dla macOS jest podpisana certyfikatem Apple Developer ID i notaryzowana przez Apple, więc otwiera się jak każda inna aplikacja. Instalatory dla Windows nie są jeszcze podpisane: użytkownicy Windows powinni wybrać **Więcej informacji → Uruchom mimo to** w SmartScreen.

---

## Rozwój projektu

### Wymagania wstępne

- **Node.js 24+** i **pnpm 10+**
- **Rust stable** (Edycja 2024) + wymagania systemowe Tauri 2 (Xcode CLT na macOS; WebView2 na Windows; `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `libxdo-dev`, `libssl-dev` na Linuxie)

### Popularne polecenia

```bash
pnpm install              # Zainstaluj zależności frontendu
pnpm tauri:dev            # Uruchom Tool Commander w trybie deweloperskim
pnpm check                # Pełna bramka jakości: Prettier, ESLint, kontrast WCAG, Vitest, ng build, rustfmt, clippy, cargo test
pnpm e2e                  # Zestaw testów Playwright E2E (Popover i Okno, Ciemny i Jasny)
pnpm versions:check       # Sprawdź zgodność wersji w package.json i Cargo.toml
pnpm licenses:report      # Wygeneruj ponownie THIRD-PARTY-NOTICES.txt
pnpm tauri:build          # Zbuduj natywne instalatory wydania
```

---

## Dokumentacja

- [Architektura i model bezpieczeństwa](docs/pl/architecture.md)
- [Tokeny motywów i kontrast WCAG AA](docs/pl/themes.md)
- [Lista kontrolna wydania i podpisywanie](docs/pl/release.md)
- [Wytyczne dla programistów (`CLAUDE.md`)](CLAUDE.md)

## Licencja

MIT © Marc Kronberg — zobacz [LICENSE](LICENSE) oraz [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
