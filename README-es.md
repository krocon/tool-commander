# Tool Commander

> [English](README.md) · [Deutsch](README-de.md) · [Français](README-fr.md) · **[Español](README-es.md)** · [Polski](README-pl.md) · [Русский](README-ru.md)

**Tool Commander** es una caja de herramientas nativa de escritorio y bandeja del sistema — inspirada en [JetBrains Toolbox App](https://www.jetbrains.com/toolbox-app/) — para descubrir, instalar, actualizar, revertir (rollback) y abrir la suite de aplicaciones de escritorio Commander / Krocon y tus proyectos locales desde un único lugar.

Desarrollado con **Tauri 2 (Rust, Edición 2024)**, **Angular 22 (Signals sin Zone.js y componentes Standalone `OnPush`)** y **SQLite**.

<p align="center">
  <img src="docs/screenshots/tools-dark.png" alt="Tool Commander — Vista de herramientas en modo oscuro" width="880" />
</p>

<details>
<summary>Más capturas de pantalla (Modo claro, Popover de bandeja &amp; Projects Hub)</summary>

<p align="center">
  <img src="docs/screenshots/tools-light.png" alt="Tool Commander — Vista de herramientas en modo claro" width="820" />
</p>

<p align="center">
  <img src="docs/screenshots/popover-dark.png" alt="Tool Commander — Popover compacto de bandeja del sistema (440x680)" width="360" />
  <img src="docs/screenshots/projects-dark.png" alt="Tool Commander — Projects Hub con ramas Git" width="520" />
</p>

</details>

---

## Aplicaciones incluidas

Tool Commander incluye un catálogo preconfigurado con las 13 aplicaciones de escritorio Commander / Krocon (más 4 apps complementarias opcionales de Dev Commander) y te permite añadir cualquier aplicación de escritorio en GitHub en tiempo de ejecución:

| Aplicación               | Repositorio                                                                           | Categoría         | Destacados                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Dev Commander**        | [`krocon/dev-commander`](https://github.com/krocon/dev-commander)                     | IDE & Código      | IDE multiplataforma + 4 apps complementarias (`Super-Editor`, `File-Compare`, `Git-Browser`, `Shell Console`) y CLI `dc` |
| **Log Commander**        | [`krocon/log-commander`](https://github.com/krocon/log-commander)                     | Diagnóstico       | Visor de registros en vivo con pipelines de filtros y sidecar MCP                                                        |
| **Schema Commander**     | [`krocon/schema-commander`](https://github.com/krocon/schema-commander)               | Bases de datos    | Cliente SQL moderno (lanzamientos verificados con `SHA256SUMS.txt`)                                                      |
| **Color Commander**      | [`krocon/color-commander`](https://github.com/krocon/color-commander)                 | Diseño            | Estudio de colores, paletas y contraste WCAG                                                                             |
| **Screenshot Commander** | [`krocon/screenshot-commander`](https://github.com/krocon/screenshot-commander)       | Diseño            | Herramienta rápida de capturas y anotaciones con texto, resaltados, flechas y líneas a mano alzada                       |
| **AppIconic**            | [`krocon/app-iconic`](https://github.com/krocon/app-iconic)                           | Diseño            | Compositor Apple `.icon` multicapa (compatible con modo Dev-Workspace local)                                             |
| **Network Commander**    | [`krocon/network-commander`](https://github.com/krocon/network-commander)             | Red               | Escáner LAN, prueba de velocidad y analizador de paquetes                                                                |
| **Files and Folders**    | [`krocon/files-and-folders-tauri`](https://github.com/krocon/files-and-folders-tauri) | Archivos & Editor | Gestor de archivos de doble panel (FnF) centrado en el teclado                                                           |
| **Editlicious**          | [`krocon/editlicious`](https://github.com/krocon/editlicious)                         | Archivos & Editor | Editor de texto minimalista diseñado para archivos de varios gigabytes                                                   |
| **Task Commander**       | [`krocon/task-commander`](https://github.com/krocon/task-commander)                   | Diagnóstico       | Monitor en tiempo real de CPU, GPU, RAM, disco, red y procesos con 17 temas                                              |
| **Comic Commander**      | [`krocon/comic-commander-tauri`](https://github.com/krocon/comic-commander-tauri)     | Multimedia        | Explorador de cómics con cuadrícula de portadas, estantería y lector integrado (CBZ, CBR, CB7, CBT, PDF)                 |
| **FLAC Commander**       | [`krocon/flac-commander`](https://github.com/krocon/flac-commander)                   | Multimedia        | Reproductor de música con 47 skins, reproducción sin pausas y motor de audio nativo                                      |
| **Photo Commander**      | [`krocon/photo-commander`](https://github.com/krocon/photo-commander)                 | Multimedia        | Visor de fotos rápido de solo lectura con RAW/HEIC, datos de cámara e histograma                                         |

---

## Características principales

- **Bandeja del sistema y doble modo de ventana:** Funciona discretamente en la barra de menús / bandeja del sistema con menú de inicio rápido. Cambia sin esfuerzo entre el **Popover compacto (`460×680`)** y la **Ventana completa (`1000×700`)**, con inicio automático y atajo global configurable.
- **Detección local e indicadores en vivo:** Detecta automáticamente apps instaladas (`/Applications`, `~/Applications`, Windows `%LOCALAPPDATA%` / Program Files, Linux `.AppImage` / PATH) y muestra las instancias en ejecución sin sondeo cuando la ventana está oculta.
- **Feed de GitHub Releases y notas seguras:** Comprobación con caché ETag (`304 Not Modified`) y token personal opcional de GitHub guardado estrictamente en el llavero del sistema (`5 000 req/h`). Las notas de versión se analizan como un AST Markdown seguro en Rust — sin `innerHTML`, sin XSS.
- **Cola de descargas verificada e instaladores multiplataforma:** Descargas en streaming concurrentes con velocidad/ETA en vivo, lista blanca HTTPS estricta y verificación automática de `SHA256SUMS.txt`. Compatible con macOS (`.app.tar.gz`, `.app.zip`, `.dmg`), Windows (NSIS / MSI) y Linux (`.AppImage` + `.desktop`).
- **Actualizar todo en un clic, versiones paralelas y rollback:** Conserva versiones anteriores para revertir con un clic, instala varias versiones en paralelo y evita sobrescribir aplicaciones en ejecución.
- **Projects Hub:** Reúne espacios de trabajo recientes de `dev-commander`, `editlicious`, `app-iconic` y `files-and-folders`, además de un escáner Git en sistema de archivos con etiquetas de rama, fijado y selección _«Abrir con…»_.
- **Scripts de shell, CLI `dc` y modo Dev-Workspace:** Genera wrappers seguros en `PATH` (protegiendo archivos externos mediante marcadores de propiedad), instala el binario CLI `dc` y conecta repositorios locales (insignia `DEV`, rama Git, versión local y ejecución de builds locales).
- **Actualizaciones automáticas, gestor de almacenamiento y apps personalizadas:** Comprobaciones programadas silenciosas con notificaciones nativas del sistema, canales por herramienta (`Stable` / `Pre-release`), argumentos de inicio y variables de entorno validadas, limpieza de caché/rollbacks en un clic y asistente _«Detectar desde GitHub»_.
- **Autoactualización, diagnóstico sin secretos y respaldo de configuración:** Comprueba nuevas versiones de `krocon/tool-commander`, genera informes de diagnóstico Markdown con secretos redactados y exporta/importa copias de configuración de forma transaccional sin tokens.
- **Localización completa en 6 idiomas:** Compatible con español, inglés, alemán, francés, polaco y ruso (más detección automática del idioma del sistema) en la interfaz, menú nativo de bandeja, notificaciones del sistema, catálogo de apps, documentación y sitio web.

---

## Atajos de teclado

| Atajo                       | Acción                                                 |
| --------------------------- | ------------------------------------------------------ |
| `Cmd/Ctrl + K`              | Enfocar la barra de búsqueda                           |
| `Cmd/Ctrl + 1 / 2 / 3`      | Cambiar entre Herramientas, Proyectos y Actividad      |
| `Cmd/Ctrl + ,`              | Abrir Ajustes                                          |
| `Flecha arriba / abajo`     | Navegar por la lista de herramientas                   |
| `Enter`                     | Abrir / lanzar el elemento seleccionado                |
| `Escape`                    | Cerrar diálogo u ocultar el popover de la bandeja      |
| Atajo global (configurable) | Mostrar u ocultar Tool Commander desde cualquier lugar |

---

## Instalación

Descarga el paquete más reciente para tu plataforma desde [GitHub Releases](https://github.com/krocon/tool-commander/releases/latest) y verifica su suma de comprobación con `SHA256SUMS.txt`:

- **macOS (Apple Silicon e Intel):** `.dmg` o `.app.tar.gz`
- **Windows (x64):** `-setup.exe` (NSIS) o `.msi`
- **Linux (x64):** `.AppImage`, `.deb` o `.rpm`

> **Aviso sobre la firma de código:** La app de macOS está firmada con un Apple Developer ID y notarizada por Apple, así que se abre como cualquier otra app. Los instaladores de Windows aún no están firmados: en Windows selecciona **Más información → Ejecutar de todas formas** en SmartScreen.

---

## Desarrollo

### Requisitos previos

- **Node.js 24+** y **pnpm 10+**
- **Rust stable** (Edición 2024) + requisitos de sistema de Tauri 2 (Xcode CLT en macOS; WebView2 en Windows; `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `libxdo-dev`, `libssl-dev` en Linux)

### Comandos habituales

```bash
pnpm install              # Instalar dependencias del frontend
pnpm tauri:dev            # Iniciar Tool Commander en modo desarrollo de escritorio
pnpm check                # Validación completa: Prettier, ESLint, contraste WCAG, Vitest, ng build, rustfmt, clippy, cargo test
pnpm e2e                  # Suite E2E con Playwright (Popover y Ventana, Oscuro y Claro)
pnpm versions:check       # Verificar que las versiones de package.json y Cargo.toml coincidan
pnpm licenses:report      # Regenerar THIRD-PARTY-NOTICES.txt
pnpm tauri:build          # Compilar instaladores nativos de lanzamiento
```

---

## Documentación

- [Arquitectura y modelo de seguridad](docs/es/architecture.md)
- [Tokens de tema y contraste WCAG AA](docs/es/themes.md)
- [Lista de verificación de release y firma](docs/es/release.md)
- [Guía de desarrollo (`CLAUDE.md`)](CLAUDE.md)

## Licencia

MIT © Marc Kronberg — consulta [LICENSE](LICENSE) y [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
