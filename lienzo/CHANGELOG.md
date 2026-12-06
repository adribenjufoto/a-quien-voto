# Changelog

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
