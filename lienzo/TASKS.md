# Tareas

Leyenda: ✅ hecho y probado · 🟡 hecho, prueba manual pendiente en hardware real · ⬜ pendiente

## Criterios de aceptación v0.1
| Criterio | Estado | Verificación |
| --- | --- | --- |
| Abrir la aplicación en el ordenador | ✅ | `.deb` compilado y arrancado (Xvfb); modo navegador con `npm run dev` |
| Crear proyectos y tableros | ✅ | E2E pasos 1, 6, 8 |
| Añadir notas, imágenes, enlaces y tareas | ✅ | E2E pasos 2–3; imágenes/enlaces vía pegar/soltar/selector |
| Mover y organizar libremente | ✅ | E2E pasos 5, 6b (columnas) |
| Conectar ideas con flechas | ✅ | E2E paso 4 |
| Crear subtableros | ✅ | E2E pasos 6, 8 |
| Plantillas de YouTube | ✅ | E2E paso 9; `tests/templates.test.ts` valida las 12 |
| Cerrar y recuperar todos los datos | ✅ | E2E paso 7 (recarga); escritorio: SQLite en disco verificado |
| Trabajar sin conexión | ✅ | Sin dependencias de red; fuentes locales; YouTube degrada a "sin conexión" |
| Exportar y restaurar proyectos | ✅ | E2E pasos 15–16; `tests/archive.test.ts`; copia automática verificada en escritorio |

## Hecho
- ✅ Capa de datos SQLite con migraciones, repo, búsqueda (`src/db`)
- ✅ Historial (deshacer/rehacer), gestos, autosave con reintento (`src/store/boardStore.ts`)
- ✅ Lienzo, interacciones, columnas, conexiones, minimapa, atajos (`src/canvas`)
- ✅ Barra lateral con árbol, arrastrar para mover, menús contextuales
- ✅ Inicio, carpetas, archivo, papelera
- ✅ Estudio YouTube (pipeline + calendario) y ficha de vídeo
- ✅ Exportar/importar/backups/restaurar
- ✅ Rediseño visual v0.2 (catálogo de taller, inspirado en «Severn»): tokens, tipografías, inicio, lienzo, ficha de vídeo, Estudio, icono; claro y oscuro revisados con capturas; E2E en verde
- ✅ Tauri: SQLite nativo, archivos en `$APPDATA`, CSP, iconos, `.deb`
- ✅ Instaladores macOS/Windows/Linux generados por GitHub Actions (`.github/workflows/lienzo-desktop.yml`)
- 🟡 Arrastrar archivos desde el escritorio en la app nativa (`dragDropEnabled: false` para usar el drop HTML5) — probado en navegador
- ✅ v0.3: proyectos de vídeo con secciones (E2E paso 9; `tests/videoProject.test.ts`), editor de guion con «Llevar a sección» (E2E paso 10b), mosaico, tema blanco y tarjetas redondeadas, texto nítido al hacer zoom
- ✅ v0.3.1: vista previa de PDF con paso de páginas (E2E paso 14b); vídeos con fotograma y modo bucle; ideas ordenables con prioridad y series de vídeos (E2E paso 11)
- ✅ v0.4: elemento Documento a página completa con índice; Resumen en la sección Idea (E2E paso 14c)
- 🟡 Reproducción de YouTube en ventana propia (escritorio) — compila; pendiente de probar en macOS

## Pendiente inmediato
- ⬜ Sustituir la guía de storytelling por defecto por la del usuario cuando la comparta
- ⬜ Previsualización de enlaces (metadatos) — ver ROADMAP v0.2
- ⬜ Limpieza de archivos huérfanos
- ⬜ Altura redimensionable
- ⬜ Plantillas personales

## Notas de rendimiento
Tablero sintético de 2000 elementos: inserción 20 ms, trabajo JS por paso de desplazamiento < 1 ms (Chromium sin GPU limitado por pintado). Reproducible con un script Playwright usando `window.__lienzo` (solo en desarrollo).
