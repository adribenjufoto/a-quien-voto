# Changelog

## [0.2.0] — 2026-12-07

Rediseño visual completo inspirado en el lenguaje de catálogo de taller (referencia: proyecto «Severn» en Behance), reinterpretado para una herramienta creativa.

### Cambiado
- Paleta mineral: papel gris piedra, tinta casi negra, paneles oscuros que se invierten en modo oscuro y tonos de madera (arce y roble) como acento. El color de señal pasa de bermellón a nogal (#9a5a2a; arce claro en oscuro).
- Tipografía: titulares en grotesca compacta seminegra (Inter Tight, tracking negativo) y wordmark extendido muy pesado (Archivo Variable, `font-stretch: 125%`). Se retira Instrument Serif.
- Esquinas rectas en toda la interfaz, filetes finos, sombras planas (contorno de 1 px), selección con marco negro de 1 px.
- Convenciones de catálogo: índices entre corchetes `[06]`, etiquetas entre paréntesis `(Tablero)`, numeración `01 /`, `T_01`, `F_03`.
- Inicio: banda oscura con el wordmark a todo el ancho, fila de datos con filetes, piezas en retícula con guías de planta y alzado, plantillas en cuadrícula de filetes.
- Lienzo: paleta de herramientas como panel oscuro, tarjetas de subtablero con miniatura en «plano», ficha de vídeo como ficha de producto (índice de fase, regla de 8 pasos, estado en bloque negro), columnas con filete superior y contador entre corchetes; H3 de notas como `(etiqueta)`.
- Estudio: cabeceras de fase con filete negro y contador entre corchetes.
- Acentos de color recalibrados (arce, terracota, arcilla, lavanda, acero, salvia, oliva, pizarra) y estados de vídeo con los mismos tonos. Los ids no cambian: los datos existentes se ven con la nueva paleta.
- Icono de la app nuevo (bloque oscuro, «L» de piedra y pieza de arce).
- La versión de la barra lateral se lee de `package.json`.

## [0.1.0] — 2026-12-06

Primera versión funcional.

### Añadido
- Lienzo infinito propio (DOM + transform + SVG): zoom con rueda/pellizco, desplazamiento con rueda, espacio o botón central, selección por área y múltiple, arrastrar y soltar, guías de alineación inteligente (Alt para desactivar), agrupar/desagrupar, bloquear, orden Z, alinear y distribuir, ordenar en cuadrícula, minimapa, culling por viewport.
- 14 tipos de elemento: nota enriquecida (Tiptap), tareas, imagen, vídeo local, archivo, enlace, referencia de YouTube, columna, tablero anidado, encabezado, separador, código, color y proyecto de vídeo. Etiquetas de color en todos.
- Flechas y conexiones: ligadas a tarjetas o con extremos libres, curvas, etiquetas, puntas, discontinuas, color; reconexión arrastrando extremos.
- Deshacer/rehacer por tablero con agrupación de pulsaciones y gestos; copiar/cortar/pegar (también entre tableros), duplicar; pegar imágenes, URLs y texto; soltar archivos del sistema.
- Proyectos, carpetas, subtableros ilimitados, favoritos, recientes, archivo, papelera recuperable, duplicar tableros con todo su contenido, mover tableros arrastrando en la barra lateral, breadcrumbs, búsqueda global.
- Sistema YouTube: ficha de vídeo con 8 estados, títulos alternativos, hooks, notas, referencias, miniatura, tareas, fecha y tablero de producción; Estudio con Pipeline y Calendario editorial arrastrables; 12 plantillas.
- Persistencia SQLite (Tauri nativo en escritorio; sql.js + IndexedDB en navegador), guardado automático, exportar/importar `.lienzo`, exportación completa, copias automáticas diarias y manuales, restauración con copia previa.
- Modo claro/oscuro/sistema, dirección de arte editorial (Instrument Serif, Inter Tight, JetBrains Mono empaquetadas localmente).
- App de escritorio Tauri 2 (`.deb` verificado en Linux), CSP estricta y permisos mínimos.
- Pruebas: 32 unitarias/integración (Vitest) y recorrido E2E con Playwright.
