# Lienzo

**Tu mesa de trabajo visual, privada y local.** Una alternativa personal a Milanote para organizar ideas, proyectos, guiones, referencias visuales y vídeos de YouTube en un lienzo infinito. Sin cuentas, sin servidores, sin telemetría: todo se guarda en tu ordenador.

> Identidad visual de catálogo de taller: papel gris piedra, tinta y paneles casi negros, tonos de madera (arce y roble), grotesca compacta para titulares (Inter Tight), wordmark extendido (Archivo), esquinas rectas, filetes finos e índices entre corchetes `[06]`. Inspirada en el proyecto «Severn» (Behance), el estilo suizo y el dibujo técnico de planta y alzado.


**Descargar la última versión:** https://github.com/adribenjufoto/a-quien-voto/releases/latest — Mac: [Lienzo-mac.dmg](https://github.com/adribenjufoto/a-quien-voto/releases/latest/download/Lienzo-mac.dmg) · Windows: [Lienzo-windows.exe](https://github.com/adribenjufoto/a-quien-voto/releases/latest/download/Lienzo-windows.exe) · Linux: [Lienzo-linux.AppImage](https://github.com/adribenjufoto/a-quien-voto/releases/latest/download/Lienzo-linux.AppImage)

## Qué puedes hacer

- **Lienzo infinito**: zoom fluido (Ctrl/⌘ + rueda o pellizco), desplazamiento libre (rueda, espacio + arrastrar, botón central), selección múltiple por área, arrastrar y soltar, alineación inteligente con guías, agrupar, bloquear, traer al frente/enviar al fondo, alinear y distribuir, minimapa, deshacer/rehacer ilimitado por tablero.
- **Elementos**: notas de texto enriquecido (Tiptap), listas de tareas, imágenes, vídeos locales, archivos adjuntos, enlaces, referencias de YouTube (miniatura y reproductor embebido opcionales), columnas (apilan tarjetas, se pliegan), subtableros anidados ilimitados, flechas y conexiones (etiquetas, curvas, puntas, discontinuas, color), encabezados tipográficos, separadores, bloques de código, muestras de color, etiquetas de color en cualquier tarjeta y **proyectos de vídeo**.
- **Organización**: proyectos y carpetas, jerarquía ilimitada, favoritos, recientes, archivo, papelera recuperable, duplicar tableros (con sus subtableros y archivos), mover tableros arrastrándolos en la barra lateral, breadcrumbs y búsqueda global (Ctrl/⌘ K).
- **Sistema YouTube**: ficha de vídeo con 8 estados (Idea → Investigación → Guion → Grabación → Edición → Miniatura → Programado → Publicado), títulos alternativos con contador, hooks, notas, referencias, miniatura, tareas, fecha de publicación y tablero de producción enlazado. **Estudio YouTube** con *Pipeline* (kanban arrastrable) y *Calendario editorial* (arrastra vídeos a un día). 12 plantillas: Planificación de vídeo, Banco de ideas, Investigación, Guion, Storyboard, Miniaturas, Calendario editorial, Seguimiento de producción, Estrategia de contenido, Canal completo, Moodboard y Proyecto personal.
- **Datos**: guardado automático continuo, exportar/importar proyectos (`.lienzo`), exportación completa, copias de seguridad automáticas diarias + manuales, restauración (con copia previa de seguridad automática).

## Cómo ejecutarla

Requisitos: Node.js 20+ (probado con 22).

```bash
cd lienzo
npm install
```

### En el navegador (desarrollo o uso rápido)

```bash
npm run dev
```

Abre <http://localhost:5173>. Los datos se guardan en el navegador (SQLite compilado a WebAssembly, persistido en IndexedDB). Funciona sin conexión.

### Como aplicación de escritorio (recomendado para uso diario)

Requisitos adicionales: [Rust](https://rustup.rs) y las dependencias de sistema de Tauri ([guía oficial](https://v2.tauri.app/start/prerequisites/)). En Ubuntu/Debian:

```bash
sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev libayatana-appindicator3-dev libssl-dev
```

Desarrollo con ventana nativa:

```bash
npm run desktop:dev
```

Instalable (`.deb`/`.AppImage` en Linux, `.msi`/`.exe` en Windows, `.dmg`/`.app` en macOS; cada sistema genera sus propios formatos):

```bash
npm run desktop:build
```

Los instaladores quedan en `src-tauri/target/release/bundle/`.

En escritorio los datos viven en la carpeta de datos de la aplicación (`app.lienzo.desktop`):

| Sistema | Carpeta |
| --- | --- |
| Linux | `~/.local/share/app.lienzo.desktop/` |
| macOS | `~/Library/Application Support/app.lienzo.desktop/` |
| Windows | `%APPDATA%\app.lienzo.desktop\` |

Dentro: `lienzo.db` (SQLite), `assets/` (imágenes, vídeos, archivos) y `backups/` (copias `.lienzo`). Puedes copiar esa carpeta entera como copia de seguridad manual.

## Pruebas

```bash
npm test             # pruebas unitarias e integración (Vitest + SQLite real vía sql.js)
npm run typecheck    # TypeScript estricto
npm run dev &        # y en otra terminal:
npm run e2e          # recorrido completo en Chromium (Playwright), incl. persistencia tras recargar
```

## Atajos principales

| Acción | Atajo |
| --- | --- |
| Nota / Tareas / Encabezado / Columna / Tablero | `N` / `T` / `H` / `C` / `B` |
| Imagen / Enlace / Archivo / YouTube / Proyecto de vídeo / Flecha | `I` / `K` / `U` / `Y` / `P` / `L` |
| Nota en un punto | doble clic en el lienzo |
| Deshacer / rehacer | `Ctrl/⌘ Z` / `Ctrl/⌘ ⇧ Z` |
| Copiar, cortar, pegar, duplicar | `Ctrl/⌘ C X V D` |
| Agrupar / desagrupar / bloquear | `Ctrl/⌘ G` / `Ctrl/⌘ ⇧ G` / `Ctrl/⌘ L` |
| Ver todo / ver selección | `⇧1` / `⇧2` |
| Buscar | `Ctrl/⌘ K` |
| Todos los atajos | `?` |

Pega (`Ctrl/⌘ V`) imágenes, URLs (se convierten en enlaces o referencias de YouTube) o texto (nota). También puedes arrastrar archivos desde tu escritorio al lienzo.

## Privacidad

Sin cuentas, sin analítica, sin servidores propios. Las únicas peticiones a Internet son opcionales y solo si hay conexión: miniaturas de YouTube (`i.ytimg.com`), título de un vídeo (`noembed.com`) y el reproductor (`youtube-nocookie.com` en navegador; en escritorio el vídeo se abre en una ventana propia de la app con `youtube.com`). Todo lo demás funciona sin conexión.

## Documentación

- [ARCHITECTURE.md](ARCHITECTURE.md) — decisiones técnicas, modelo de datos y estructura del código.
- [ROADMAP.md](ROADMAP.md) — qué viene después.
- [TASKS.md](TASKS.md) — estado detallado de las tareas.
- [CHANGELOG.md](CHANGELOG.md) — historial de versiones.
- [CLAUDE.md](CLAUDE.md) — guía para continuar el desarrollo con un agente.
