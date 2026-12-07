# Arquitectura de Lienzo

## 1. Análisis funcional de la referencia (Milanote)

Revisado a partir de información pública (web de producto, centro de ayuda, notas de versión). Patrones que Lienzo reimplementa desde cero:

| Patrón | Cómo funciona en la referencia | Cómo lo resuelve Lienzo |
| --- | --- | --- |
| Tableros anidados | Un tablero es a la vez una tarjeta en el tablero padre y un espacio propio | `boards.parent_id` + elemento `board` en el lienzo padre. Borrar la tarjeta envía el tablero a la papelera; deshacer lo recupera |
| Tarjetas libres | Notas, imágenes, enlaces, tareas… colocadas libremente | Elementos con `x, y, w` (alto automático según contenido) |
| Columnas | Contenedor vertical; se arrastran tarjetas dentro/fuera; se pliegan | Elementos con `parent_id` + `ord`; layout calculado (`canvas/layout.ts`) |
| Líneas y flechas | Se enganchan a tarjetas, se curvan, llevan etiqueta | `connections` con extremos ligados o libres, curva cuadrática, etiqueta, puntas, discontinua |
| Barra de herramientas lateral | Se arrastra un tipo al lienzo o se hace clic | `Toolbar` con HTML5 drag & drop + clic + atajo de una letra |
| Plantillas | Tableros prediseñados | DSL `TemplateBuilder` que genera tableros/elementos reales |
| Breadcrumbs | Ruta de tableros anidados | `breadcrumbOf()` sobre la jerarquía |
| Pegar/arrastrar contenido | Imágenes, URLs y texto se convierten en tarjetas | `pasteFromEvent`, `addFiles`, `addTextContent` |

Lienzo añade lo que la referencia no ofrece para un creador de YouTube: ficha de vídeo con estados, pipeline global entre tableros y calendario editorial.

## 2. Decisiones tecnológicas

| Necesidad | Elección | Por qué (y alternativas descartadas) |
| --- | --- | --- |
| UI | React 19 + TypeScript + Vite | Ecosistema maduro, tipado estricto, HMR rápido |
| Estilos | Tailwind CSS v4 + variables CSS | Tokens de diseño (`--paper`, `--ink`, `--signal`, `--panel`, `--maple`, `--oak`…) que cambian en modo oscuro sin duplicar clases. Fuentes: Inter Tight, Archivo (wordmark, eje de anchura) y JetBrains Mono |
| Estado | Zustand | Selectores finos: cada tarjeta se suscribe solo a su elemento → arrastrar 1 tarjeta no re-renderiza 1000 |
| Lienzo | **Motor propio DOM + transform CSS + SVG** | React Flow y Konva evaluados: React Flow modela grafos (nodos con *handles*), no columnas que apilan tarjetas ni flechas con extremos libres; Konva dibuja en `<canvas>` y obligaría a reimplementar texto enriquecido, inputs y accesibilidad. El DOM permite tarjetas con Tiptap, vídeo, inputs y selección de texto nativos |
| Texto enriquecido | Tiptap 3 | Se monta **solo mientras se edita** una nota; en reposo se pinta HTML estático → tableros grandes ligeros |
| Persistencia | **SQLite** en ambos entornos | Escritorio: `tauri-plugin-sql` (SQLite nativo, archivo `lienzo.db`). Navegador/pruebas: `sql.js` (SQLite WASM) persistido en IndexedDB. **Mismo SQL** en los dos, verificado por las pruebas |
| Escritorio | Tauri 2 | Binario ~10× más ligero que Electron, usa el WebView del sistema, permisos explícitos (capabilities) |
| Archivos | Archivos reales en `<appData>/assets` (escritorio) / IndexedDB (navegador) | Interfaz común `BlobStore` |
| Exportación | Zip (fflate) con `manifest.json`, `data.json` y `assets/` | Formato abierto y legible; importable siempre como copia |
| Fuentes | `@fontsource` empaquetadas | Sin CDN: funciona sin conexión |

## 3. Estructura del código

```
src/
  model/        types.ts (modelo de dominio), factory.ts (constructores, metadatos de estados)
  db/           driver.ts (interfaz SQL), sqljsDriver.ts, tauriDriver.ts,
                repo.ts (esquema, migraciones, consultas), archive.ts (export/import/backups),
                storage.ts / idbBlobStore.ts / tauriBlobStore.ts (binarios), platform.ts (detección)
  store/        boardStore.ts (tablero abierto, historial, autosave), appStore.ts (tableros, navegación,
                datos), actions.ts (operaciones del lienzo: crear, copiar, alinear, zoom…)
  canvas/       Canvas.tsx (pan/zoom/culling/drop), ElementView.tsx, interactions.ts (arrastre,
                redimensión, conexión, marco de selección), layout.ts (rects y columnas),
                ConnectionsLayer.tsx + connGeometry.ts, Minimap, Toolbar, ZoomControls, menus,
                shortcuts.ts, elements/* (un componente por tipo de tarjeta + registry)
  components/   Sidebar, Topbar, Home (inicio/carpeta/papelera/archivo), Studio (pipeline/calendario),
                ProjectDrawer (ficha de vídeo), Dialogs (búsqueda, plantillas, ajustes, atajos),
                RichText (Tiptap), ContextMenu, ui (primitivas)
  templates/    builder.ts (DSL), youtube.ts (12 plantillas), apply.ts
src-tauri/      shell de escritorio (Rust), permisos en capabilities/default.json
tests/          Vitest (repo, archivos, historial, plantillas, utilidades) + e2e/smoke.cjs (Playwright)
```

## 4. Modelo de datos (SQLite, esquema v1)

```sql
boards(id, parent_id, kind['board'|'folder'], title, color, icon, favorite, archived,
       trashed_at, created_at, updated_at, opened_at, sort, viewport JSON)
elements(id, board_id, type, x, y, w, h NULL=auto, z, parent_id (columna), ord, color,
         group_id, locked, data JSON, text (texto plano para búsqueda), created_at, updated_at)
connections(id, board_id, data JSON {from, to, label, color, curve, headStart, headEnd, dashed}, ...)
assets(id = "<nanoid>.<ext>", name, mime, size, created_at)
meta(key, value)   -- schema_version y ajustes ("setting:theme", "setting:lastView"…)
```

- `data` es JSON tipado por `ElementDataMap` en `model/types.ts`.
- La búsqueda usa `LIKE` sobre `elements.text` y `boards.title` (suficiente para miles de elementos; FTS5 está en el roadmap).
- v2 añade `boards.role`: marca el tablero raíz de un proyecto de vídeo (`video`) y sus secciones (`video:idea`, `video:research`, `video:script`, `video:storyboard`, `video:recording`, `video:editing`, `video:thumbnail`). La barra de secciones y el Estudio se basan en esos roles, no en los títulos.
- Mosaico: una columna con `layout: 'masonry'` reparte sus hijos en carriles (el más corto primero) en `computeRects`; el arrastre calcula el índice por la tarjeta más cercana.
- PDF: `lib/pdf.ts` carga pdf.js (build *legacy*, para WebKit antiguos de macOS) bajo demanda y lo cachea por `assetId`; `PdfCard` dibuja la página en un canvas fuera de pantalla a `ancho × DPR × calidad` (1–3 según el zoom). La página actual se guarda en `file.data.page`.
- Zoom nítido: `will-change: transform` solo mientras cambia el viewport (160 ms), para que el navegador repinte el texto a la escala real.
- Migraciones: array `MIGRATIONS` en `repo.ts`; cada versión se aplica una vez y actualiza `meta.schema_version`. **Nunca editar una migración publicada: añadir una nueva.**

## 5. Flujo de una edición

1. La UI llama a una acción (`actions.ts`) o directamente a `useBoard.apply(patch)`.
2. `apply` guarda los valores previos de cada entidad tocada (historial), aplica efectos en cascada (borrar una columna borra sus tarjetas; borrar una tarjeta borra sus flechas; quitar una tarjeta de tablero envía el tablero a la papelera) y marca los ids como sucios.
3. Escribir en un campo usa `mergeKey`: las pulsaciones consecutivas (<1,5 s) se agrupan en un único paso de deshacer.
4. Arrastres y redimensionados usan `beginGesture()/endGesture()`: decenas de actualizaciones = 1 paso de deshacer.
5. A los 350 ms se hace `flush()`: *upserts*/borrados en SQLite. En el navegador, el driver sql.js exporta la imagen de la base de datos a IndexedDB (también al ocultar o cerrar la ventana).

## 6. Rendimiento

- Culling por viewport (cuantizado a celdas de 300 px para no recalcular en cada píxel de desplazamiento).
- Un único `transform` en el contenedor del mundo; las tarjetas usan `translate` individual.
- `ResizeObserver` por tarjeta → medidas agrupadas en un solo `requestAnimationFrame`.
- `computeRects` memoizado por identidad de `elements`/`measured`.
- Editor Tiptap solo para la tarjeta en edición.

## 7. Seguridad y privacidad

- CSP estricta en escritorio (`tauri.conf.json`): solo `self`, `asset:`, `ipc:` y los tres dominios opcionales de YouTube/noembed.
- Permisos Tauri mínimos: sistema de archivos limitado a `$APPDATA/**` (los diálogos de abrir/guardar autorizan la ruta elegida).
- El HTML de las notas procede siempre de Tiptap (`getHTML()`), que solo emite nodos de su esquema.
- Restaurar una copia crea antes una copia `pre-restore`; importar nunca sobrescribe (re-identifica todo).

## 8. Archivo `.lienzo`

Zip con `manifest.json` (`app`, `format`, `scope`, `rootBoardIds`), `data.json` (snapshot completo o subárbol) y `assets/<id>`. `readArchive` valida antes de tocar datos. `remapSnapshot` asigna ids nuevos a tableros, elementos, grupos, conexiones y archivos, manteniendo todas las referencias.
