# Tool Commander

Zentrale Desktop- & Tray-Anwendung (analog zur **JetBrains Toolbox App**) für deine Commander- und Krocon-Desktop-Apps – gebaut mit **Tauri 2**, **Rust (Edition 2024)** und **Angular 22 (zoneless, Signals)**.

## Eingebundene Apps

- **Dev Commander** (`krocon/dev-commander`) inkl. Begleit-Suite (_Super-Editor_, _File-Compare_, _Git-Browser_, _Shell Console_, `dc` CLI)
- **Log Commander** (`krocon/log-commander`)
- **Schema Commander** (`krocon/schema-commander`)
- **Color Commander** (`krocon/color-commander`)
- **AppIconic** (`krocon/app-iconic`)
- **Network Commander** (`krocon/network-commander`)
- **Files and Folders** (`krocon/files-and-folders-tauri`)
- **editlicious** (`krocon/editlicious`)

## Entwicklung

```bash
pnpm install
pnpm check       # Format, Lint, Kontrast, Vitest, Angular Build, Cargo fmt/clippy/test
pnpm tauri:dev   # Desktop-App im Dev-Modus starten
```

## Tastenkürzel

- `⌘1` / `Ctrl+1` – Tools
- `⌘2` / `Ctrl+2` – Projekte
- `⌘3` / `Ctrl+3` – Aktivität
- `⌘,` / `Ctrl+,` – Einstellungen
- `⌘K` / `Ctrl+K` – Suche fokussieren
- `⌘R` / `Ctrl+R` – Neu laden / prüfen

## Roadmap

Siehe [`prompts/README.md`](prompts/README.md).
