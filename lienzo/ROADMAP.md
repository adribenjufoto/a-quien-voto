# Roadmap

Prioridades ordenadas por impacto para el uso diario. Ver `TASKS.md` para el estado fino.

## v0.2 — Pulido del lienzo
- [ ] Redimensionar también en altura (notas con scroll interno, imágenes recortadas).
- [ ] Previsualización de enlaces (título/imagen Open Graph) vía `tauri-plugin-http` en escritorio, con caché local y sin bloquear nada si no hay red.
- [ ] Recolector de archivos huérfanos (assets que ya no usa ningún elemento ni copia), con confirmación.
- [ ] Guardar cualquier tablero como plantilla personal.
- [ ] Mover tarjetas entre tableros arrastrándolas sobre una tarjeta de tablero.
- [ ] Deshacer también operaciones de barra lateral (renombrar, mover, archivar).

## v0.3 — Escritura y YouTube
- [ ] Vista de guion a pantalla completa (modo foco) con recuento de palabras y duración estimada.
- [ ] Teleprompter básico desde una nota de guion.
- [ ] Resaltado de sintaxis en bloques de código (Shiki/Lowlight, empaquetado local).
- [ ] Exportar guion/ficha de vídeo a Markdown y PDF.
- [ ] Filtros del Estudio por tablero/proyecto y vista "esta semana".

## v0.4 — Escala y robustez
- [ ] Búsqueda con SQLite FTS5 (ranking y resaltado).
- [ ] Virtualización de columnas muy largas.
- [ ] Copias programables (frecuencia y carpeta de destino configurables, p. ej. una carpeta de Dropbox/Syncthing).
- [ ] Bloqueo de instancia única y detección de cambios externos en `lienzo.db`.
- [ ] Firma de código y auto-actualización opcional (desactivada por defecto).

## Ideas
- Bocetos a mano alzada (capa SVG).
- Comentarios / anotaciones sobre imágenes.
- Plantillas de miniatura con retícula y zonas seguras.
- Sincronización opcional entre equipos mediante carpeta compartida (sin servidor).
