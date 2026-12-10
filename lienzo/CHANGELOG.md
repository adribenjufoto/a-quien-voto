# Changelog

## [0.4.1] — 2026-12-10

### Añadido
- **Eliminar ideas** desde el Estudio: menú «⋯» o clic derecho en la idea → «Eliminar idea…». La idea y todas sus secciones van a la Papelera y se pueden restaurar.
- **Eliminar una serie con sus vídeos** (menú «⋯» de la serie). «Deshacer serie» sigue quitando solo la agrupación.
- Diálogos de confirmación propios de la app (el de cambiar el nombre de una serie ya no depende del navegador).

## [0.4.0] — 2026-12-07

### Añadido
- **Documento** (tecla `D` o barra de herramientas): una tarjeta que muestra el título y el inicio del texto; al abrirla es una página completa tipo Google Docs/Word con barra de formato, título grande, contador de palabras, tiempo de lectura e **índice** lateral generado con los títulos (para capítulos de un libro o de una serie). Se busca con la búsqueda global.
- La sección **Idea** de los proyectos nuevos empieza con un documento **Resumen** antes de «La idea en una frase», «Para quién es», etc.

### Cambiado
- En documentos y en la hoja en blanco del guion, el tercer nivel de título es un subtítulo normal (ya no una etiqueta entre paréntesis).

## [0.3.1] — 2026-12-07

### Añadido
- **PDF con vista previa**: al añadir un PDF (soltarlo, pegarlo o con el botón de archivo) la tarjeta muestra la página y se puede pasar de página con las flechas que aparecen al pasar el ratón. Recuerda la página en la que te quedaste y se ve nítido al hacer zoom. Funciona sin conexión (pdf.js incluido en la app). Los PDF que ya tenías también se previsualizan.
- **Vídeos en bucle**: botón «En bucle» al pasar el ratón por un vídeo: se reproduce sin sonido todo el rato, como un GIF (ideal para moodboards). «Fotograma» vuelve al modo normal.

### Corregido
- Los vídeos ya no se ven en negro antes de reproducirlos: muestran su primer fotograma (también en macOS).

- **Ideas ordenables y con prioridad** (Estudio → Proyectos): arrastra cada idea por el asa para ordenarlas y ponles prioridad — colores de semáforo: *Ya* (rojo), *Pronto* (naranja), *Próximos meses* (amarillo), *Más adelante* (verde) y *Algún día* (azul claro). Filtros por prioridad y «Ordenar por prioridad». El orden y el color se reflejan en la carpeta «Vídeos» de la barra lateral.
- **Series**: agrupa vídeos con continuidad («21 días comiendo sano») en un desplegable marcado como serie, con sus episodios en orden. Botón «Nueva serie», «+ Vídeo» dentro de la serie, arrastrar una idea sobre la serie para meterla, menú «⋯» para añadir a una serie o sacarla, prioridad propia, renombrar y deshacer la serie (los vídeos se conservan). En la barra lateral la serie es una carpeta dentro de «Vídeos».
- Descarga fija de la última versión: https://github.com/adribenjufoto/a-quien-voto/releases/latest

## [0.3.0] — 2026-12-07

### Añadido
- **Proyectos de vídeo con secciones**: cada idea es un proyecto («Lucha canaria en Suiza») con sus propias secciones — Idea, Investigación, Guion, Storyboard, Grabación, Edición y Miniatura — en una barra de pestañas encima del lienzo. «Nueva idea» en el Estudio crea el proyecto completo dentro de la carpeta «Vídeos».
- **Editor de guion** (elemento `script`, tecla `G`): una página en blanco tipo documento para volcar ideas y, después, una vista de *Estructura* con las partes del guion (Hook, Promesa, Contexto, Desarrollo, Giro, Cierre…). Selecciona texto del borrador y «Llévalo a sección». Contador de palabras y duración estimada.
- **Guía de storytelling** editable al lado del guion (se guarda como ajuste; pega la tuya).
- **Mosaico** (tecla `M` o «+» en cualquier columna): moodboard estilo Pinterest/Tumblr con imágenes, vídeos, notas y enlaces que se colocan solos en carriles; se pueden reordenar arrastrando o sacar al lienzo. Soltar archivos encima los mete en el mosaico. Las columnas pueden cambiar entre «pila» y «mosaico».
- Moodboards en las secciones Idea, Investigación, Storyboard y Miniatura.
- Escritorio: los vídeos de YouTube se reproducen en una ventana propia de la app (YouTube bloquea su reproductor embebido dentro de apps de escritorio).
- Migración de esquema v2: columna `role` en `boards`.

### Cambiado
- Texto nítido con cualquier zoom: el lienzo solo se rasteriza mientras se mueve y se vuelve a pintar como vector al parar.
- Letra más grande en toda la interfaz; todo en sans (estilo Helvética), sin monoespaciada salvo en bloques de código.
- Tema claro con fondo blanco limpio; el oscuro se mantiene.
- Tarjetas, columnas, botones y paneles flotantes con esquinas redondeadas (token `--radius-card`, 16 px).
- Estudio: pestañas «Proyectos», «Por fase» y «Calendario»; desaparece la «Bandeja de vídeos» mezclada.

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
