# CLAUDE.md — guía para continuar el desarrollo

Lienzo es una alternativa local a Milanote (React + TS + Vite + Tailwind v4 + Zustand + Tiptap + SQLite; escritorio con Tauri 2). Interfaz y textos en **español**.

## Comandos

```bash
npm install
npm run dev            # http://localhost:5173 (modo navegador: sql.js + IndexedDB)
npm test               # Vitest (node) — usa SQLite real vía sql.js
npm run typecheck      # tsc -b
npm run e2e            # requiere `npm run dev` en marcha; Playwright (Chromium preinstalado)
npm run desktop:dev    # ventana Tauri
npm run desktop:build  # instaladores en src-tauri/target/release/bundle/
```

Descarga de la última app compilada: https://github.com/adribenjufoto/a-quien-voto/releases/latest (lo publica `.github/workflows/lienzo-desktop.yml`).

Antes de dar algo por terminado: `npm run typecheck && npm test` y, si tocaste UI o interacción, `npm run e2e`.

## Reglas del proyecto

- **Toda mutación del tablero abierto pasa por `useBoard.getState().apply(patch)`** (o helpers de `store/actions.ts`). Así funcionan deshacer, autosave y efectos en cascada. No hagas `setState` de `elements`/`connections` directamente.
- Ediciones de texto: pasa `mergeKey` para que las pulsaciones se agrupen en un paso de deshacer.
- Interacciones de puntero largas (arrastres): `beginGesture()` … `endGesture()`.
- Datos fuera del tablero abierto: `useApp.getState().updateElementAnywhere()` o `repo.applyChanges()`; después `bump()` para refrescar vistas (Estudio, previsualizaciones).
- Cambios de esquema: añade una migración nueva en `MIGRATIONS` (`db/repo.ts`). Nunca edites una ya publicada.
- Nuevo tipo de elemento: `model/types.ts` (tipo + `ElementDataMap`), `model/factory.ts` (ancho, datos por defecto, etiqueta), `canvas/elements/*` (componente) y `registry.tsx`, `canvas/toolbarItems.tsx` (creación), `elementSearchText` en `repo.ts` si tiene texto, `assetRefs` en `archive.ts` si referencia archivos.
- Nada de datos ficticios ni botones sin función. Si algo no está implementado, no lo muestres.
- Nada de servicios externos obligatorios ni telemetría. Lo online debe degradar con elegancia (`useOnline`).
- Diseño: usa los tokens (`bg-paper`, `bg-surface`, `text-ink(-2,-3)`, `border-rule`, `text-signal`, `.display`, `.meta`). Grotesca seminegra con tracking negativo para titulares (`.display`), `.wordmark` (Archivo extendido) solo para la marca, `.meta` para etiquetas pequeñas, `.bracket` para índices `[06]`, etiquetas entre paréntesis `(Tablero)`, `.panel` para bloques oscuros (se invierten en modo oscuro). Tarjetas y elementos del lienzo con esquinas redondeadas (`.card` usa `--radius-card`; botones dentro de tarjetas en píldora `rounded-full`), tema claro de fondo blanco, filetes de 1 px, un único color de señal (nogal). Sin gradientes ni estética de dashboard.

## Mapa rápido

- Lienzo: `src/canvas/Canvas.tsx` (pan, zoom, culling, drop), `interactions.ts` (arrastre/columnas/conectar/marco), `layout.ts` (geometría de columnas — debe coincidir con `ColumnCard`).
- Estado: `src/store/boardStore.ts` (historial/autosave), `appStore.ts` (tableros, navegación, export/backup).
- Datos: `src/db/repo.ts`, `archive.ts`, `platform.ts`.
- Proyectos de vídeo: tablero raíz con `role: 'video'` y subtableros con `role: 'video:<sección>'` (`youtube/project.ts`, `components/ProjectBar.tsx`). Guion: `components/ScriptView.tsx`. Documento largo: `components/DocView.tsx` (se abre con `pageOpen`, igual que el guion). Mosaico: columna con `layout: 'masonry'` (`layout.ts`). Series: carpeta con `role: 'series'` dentro de «Vídeos»; un vídeo pertenece a la serie que contiene su tablero raíz (`seriesOf`). Prioridad y orden: `videoProject.data.priority/order`.
- YouTube: `canvas/elements/VideoProjectCard.tsx`, `components/ProjectDrawer.tsx`, `components/Studio.tsx`, `templates/youtube.ts`.

Consulta `ARCHITECTURE.md` para el porqué de cada decisión y `TASKS.md`/`ROADMAP.md` para lo pendiente. Actualiza `CHANGELOG.md` y `TASKS.md` al terminar cada bloque de trabajo.
