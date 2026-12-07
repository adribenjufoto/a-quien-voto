import { TemplateBuilder, h, p, ul } from './builder'
import { STATUS_META } from '../model/factory'
import { VIDEO_STATUSES, type BoardRole } from '../model/types'

export interface Template {
  id: string
  name: string
  description: string
  category: 'YouTube' | 'General'
  accent: string
  /** Builds the template under `parentId`; returns the root board id. */
  build(tb: TemplateBuilder, parentId: string | null, title: string, opts?: TemplateOptions): string
}

export interface TemplateOptions {
  /** Skip the video project card (used when the card already exists elsewhere). */
  withoutProjectCard?: boolean
}

const COL = 340

const ideaBank: Template = {
  id: 'idea-bank',
  name: 'Banco de ideas',
  description: 'Captura ideas de vídeo y hazlas avanzar de la bandeja a producción.',
  category: 'YouTube',
  accent: '#d4b27f',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'sand')
    tb.heading(b, 0, -150, 'Banco de ideas', 1, 900)
    tb.note(b, 0, -70, p('Cada idea es un <strong>proyecto de vídeo</strong>: ábrelo para guardar títulos alternativos, hooks y referencias. Muévelo entre columnas a medida que madura.'), { w: 640 })
    const cols = ['Bandeja de entrada', 'Prometedoras', 'En desarrollo', 'Aparcadas']
    cols.forEach((c, i) => tb.column(b, i * COL, 40, c, i === 0 ? [['videoProject', { title: 'Mi próxima idea', status: 'idea' }]] : []))
    tb.column(b, cols.length * COL, 40, 'Cómo evaluar una idea', [
      ['note', { html: h(3, 'Filtro rápido') + ul('¿Quién lo va a ver y por qué ahora?', '¿Cabe en un título de menos de 60 caracteres?', '¿Puedo imaginar la miniatura?', '¿Qué aprendo o qué siento al final?') }],
      ['note', { html: h(3, 'Plantilla de idea') + p('<strong>Ángulo:</strong> ', '<strong>Promesa:</strong> ', '<strong>Público:</strong> ', '<strong>Formato:</strong> ') }],
    ], { color: 'slate' })
    return b
  },
}

const scriptTpl: Template = {
  id: 'script',
  name: 'Escritura de guion',
  description: 'Estructura de guion en bloques: hook, promesa, desarrollo, clímax y llamada a la acción.',
  category: 'YouTube',
  accent: '#8a85a3',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'violet')
    tb.heading(b, 0, -140, 'Guion', 1, 900)
    tb.note(b, 0, -60, p('Escribe cada bloque en su tarjeta. Las flechas marcan el recorrido del espectador. Reordena libremente.'), { w: 560 })
    const blocks: [string, string, string][] = [
      ['Hook · 0–15 s', 'Abre con la pregunta, la imagen o el conflicto que haga imposible no seguir mirando.', 'coral'],
      ['Promesa', 'Qué va a obtener el espectador si se queda hasta el final.', 'sand'],
      ['Desarrollo · 1', 'Primer punto. Una idea por bloque; ejemplo concreto.', 'sky'],
      ['Desarrollo · 2', 'Segundo punto. Sube la apuesta respecto al anterior.', 'sky'],
      ['Desarrollo · 3', 'Tercer punto. Prepara el clímax.', 'sky'],
      ['Clímax / Revelación', 'El momento por el que valía la pena el vídeo.', 'rose'],
      ['Llamada a la acción', 'Una sola acción clara (suscribirse, ver el siguiente vídeo…).', 'sage'],
      ['Cierre', 'Remata la promesa inicial y despide con personalidad.', 'slate'],
    ]
    const els = blocks.map(([t, d, color], i) =>
      tb.note(b, (i % 4) * 320, 60 + Math.floor(i / 4) * 300, h(3, t) + p(`<em>${d}</em>`, ''), { color, w: 280 }),
    )
    for (let i = 0; i < els.length - 1; i++) tb.arrow(b, els[i], els[i + 1])
    tb.column(b, 4 * 320 + 40, 60, 'Banco de frases', [['note', { html: p('Frases, chistes o transiciones que quieras colocar.') }]], { w: 280 })
    return b
  },
}

const researchTpl: Template = {
  id: 'research',
  name: 'Investigación y documentación',
  description: 'Fuentes, datos clave, citas y preguntas abiertas en un solo tablero.',
  category: 'YouTube',
  accent: '#7b95a6',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'sky')
    tb.heading(b, 0, -140, 'Investigación', 1, 900)
    tb.note(b, 0, -60, p('Pega enlaces (Ctrl+V) para crear tarjetas de referencia. Arrastra imágenes y PDFs desde tu ordenador.'), { w: 600 })
    tb.column(b, 0, 40, 'Fuentes', [])
    tb.column(b, COL, 40, 'Datos clave', [['note', { html: p('<strong>Dato:</strong> ', '<strong>Fuente:</strong> ') }]])
    tb.column(b, COL * 2, 40, 'Citas', [])
    tb.column(b, COL * 3, 40, 'Preguntas abiertas', [['todo', { title: 'Por resolver', items: [] }]])
    tb.mosaic(b, COL * 4, 40, 'Referencias visuales', 700)
    return b
  },
}

const storyboardTpl: Template = {
  id: 'storyboard',
  name: 'Storyboard',
  description: 'Secuencia de planos con descripción, audio y duración; añade imágenes a cada plano.',
  category: 'YouTube',
  accent: '#b4684a',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'coral')
    tb.heading(b, 0, -140, 'Storyboard', 1, 900)
    tb.note(b, 0, -60, p('Arrastra un fotograma o boceto dentro de cada columna. Duplica columnas con Ctrl+D para añadir planos.'), { w: 600 })
    const shots = []
    for (let i = 0; i < 8; i++) {
      const n = String(i + 1).padStart(2, '0')
      shots.push(
        tb.column(b, (i % 4) * 320, 40 + Math.floor(i / 4) * 420, `Plano ${n}`, [
          ['note', { html: p('<strong>Imagen:</strong> ', '<strong>Audio / VO:</strong> ', '<strong>Duración:</strong> ') }],
        ], { w: 280 }),
      )
    }
    for (let i = 0; i < shots.length - 1; i++) if (i !== 3) tb.arrow(b, shots[i], shots[i + 1])
    return b
  },
}

const thumbnailTpl: Template = {
  id: 'thumbnail',
  name: 'Diseño de miniaturas',
  description: 'Referencias, conceptos, texto y paleta para diseñar miniaturas que se lean en el móvil.',
  category: 'YouTube',
  accent: '#9c9161',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'olive')
    tb.heading(b, 0, -140, 'Miniatura', 1, 900)
    tb.mosaic(b, 0, 0, 'Moodboard · referencias', 700)
    tb.column(b, 740, 0, 'Conceptos', [['note', { html: p('<strong>Emoción:</strong> ', '<strong>Elemento principal:</strong> ', '<strong>Contraste:</strong> ') }]])
    tb.column(b, 740 + COL, 0, 'Texto (≤ 4 palabras)', [])
    tb.mosaic(b, 740 + COL * 2, 0, 'Versiones', 540)
    const sw = ['#131316', '#e4e2dd', '#d4b27f', '#b4684a']
    sw.forEach((hex, i) => tb.el(b, 'swatch', 740 + COL * 2 + 580 + (i % 2) * 160, (i >> 1) * 170, { hex, name: '' }))
    tb.todo(b, 740 + COL * 2 + 580, 360, 'Revisión final', ['Se lee a 160 px de ancho', 'Una sola idea visual', 'Contraste con la interfaz de YouTube (claro y oscuro)', 'Coherente con el título, sin repetirlo', 'Cara/expresión visible si aplica'], { w: 300 })
    return b
  },
}

const calendarTpl: Template = {
  id: 'calendar',
  name: 'Calendario editorial',
  description: 'Las próximas cuatro semanas en columnas. Combínalo con la vista Calendario del Estudio.',
  category: 'YouTube',
  accent: '#6d6e72',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'slate')
    tb.heading(b, 0, -140, 'Calendario editorial', 1, 900)
    tb.note(b, 0, -60, p('Asigna una fecha de publicación a cada proyecto de vídeo y aparecerá en <strong>Estudio → Calendario</strong>.'), { w: 640 })
    const monday = new Date()
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    for (let i = 0; i < 4; i++) {
      const d = new Date(monday)
      d.setDate(d.getDate() + i * 7)
      const label = `Semana del ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`
      tb.column(b, i * COL, 40, label, [])
    }
    tb.column(b, 4 * COL, 40, 'Sin fecha', [], { color: 'slate' })
    return b
  },
}

const pipelineTpl: Template = {
  id: 'production',
  name: 'Seguimiento de producción',
  description: 'Una columna por estado: Idea → Publicado. Mueve proyectos de vídeo entre columnas.',
  category: 'YouTube',
  accent: '#c3958a',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'rose')
    tb.heading(b, 0, -140, 'Producción', 1, 900)
    tb.note(b, 0, -60, p('El estado real de cada vídeo se cambia en su tarjeta o desde <strong>Estudio → Pipeline</strong>; estas columnas te ayudan a ordenarlos visualmente.'), { w: 680 })
    VIDEO_STATUSES.forEach((s, i) => tb.column(b, i * 320, 40, `${STATUS_META[s].index} · ${STATUS_META[s].label}`, [], { w: 290 }))
    return b
  },
}

const strategyTpl: Template = {
  id: 'strategy',
  name: 'Estrategia de contenido',
  description: 'Audiencia, pilares, formatos, objetivos y métricas del canal.',
  category: 'YouTube',
  accent: '#8b9a7c',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'sage')
    tb.heading(b, 0, -160, 'Estrategia de contenido', 1, 1000)
    tb.heading(b, 0, -40, 'Audiencia', 3, 300)
    tb.note(b, 0, 20, p('<strong>Quién es:</strong> ', '<strong>Qué le preocupa:</strong> ', '<strong>Qué ve además de mi canal:</strong> '), { w: 300 })
    tb.heading(b, 360, -40, 'Pilares', 3, 980)
    tb.column(b, 360, 20, 'Pilar 1', [['note', { html: p('Tema, promesa y ejemplo de vídeo.') }]], { color: 'sand', w: 300 })
    tb.column(b, 700, 20, 'Pilar 2', [['note', { html: p('Tema, promesa y ejemplo de vídeo.') }]], { color: 'sky', w: 300 })
    tb.column(b, 1040, 20, 'Pilar 3', [['note', { html: p('Tema, promesa y ejemplo de vídeo.') }]], { color: 'rose', w: 300 })
    tb.heading(b, 0, 420, 'Objetivos', 3, 300)
    tb.todo(b, 0, 480, 'Este trimestre', [], { w: 300 })
    tb.heading(b, 360, 420, 'Formatos', 3, 300)
    tb.note(b, 360, 480, ul('Vídeo largo', 'Short', 'Directo', 'Colaboración'), { w: 300 })
    tb.heading(b, 700, 420, 'Métricas que miro', 3, 300)
    tb.note(b, 700, 480, ul('CTR de miniatura', 'Retención a 30 s', 'Duración media de visualización', 'Suscriptores por vídeo'), { w: 300 })
    return b
  },
}

/** Moodboard block (direction note, references, textures, palette) placed at `y` on a board. */
function moodboard(tb: TemplateBuilder, b: string, y: number, label: string) {
  tb.el(b, 'divider', 0, y, { label }, { w: 1660 })
  tb.note(b, 0, y + 60, h(3, 'Dirección') + p('<strong>Tono:</strong> ', '<strong>Palabras clave:</strong> ', '<strong>Evitar:</strong> '), { w: 280 })
  tb.mosaic(b, 320, y + 60, 'Referencias', 700)
  tb.column(b, 1060, y + 60, 'Encuadres, luz y texturas', [], { w: 260 })
  ;['#131316', '#e4e2dd', '#d4b27f', '#8b9a7c'].forEach((hex, i) => tb.el(b, 'swatch', 1360 + (i % 2) * 160, y + 60 + (i >> 1) * 170, { hex, name: '' }))
}

/** Sections of a video project, in production order. Each one is a sub-board with a role. */
export const PROJECT_SECTIONS: { role: BoardRole; title: string; color: string }[] = [
  { role: 'video:idea', title: 'Idea', color: 'sand' },
  { role: 'video:research', title: 'Investigación', color: 'sky' },
  { role: 'video:script', title: 'Guion', color: 'violet' },
  { role: 'video:storyboard', title: 'Storyboard', color: 'coral' },
  { role: 'video:recording', title: 'Grabación', color: 'slate' },
  { role: 'video:editing', title: 'Edición', color: 'sage' },
  { role: 'video:thumbnail', title: 'Miniatura', color: 'olive' },
]

function buildSection(tb: TemplateBuilder, parentId: string, role: BoardRole, title: string, color: string): string {
  switch (role) {
    case 'video:research': {
      const id = researchTpl.build(tb, parentId, title)
      tb.setRole(id, role)
      return id
    }
    case 'video:thumbnail': {
      const id = thumbnailTpl.build(tb, parentId, title)
      tb.setRole(id, role)
      return id
    }
    case 'video:storyboard': {
      const id = storyboardTpl.build(tb, parentId, title)
      tb.setRole(id, role)
      moodboard(tb, id, 900, 'Moodboard del storyboard')
      return id
    }
    case 'video:script': {
      const b = tb.board(title, parentId, color, role)
      tb.el(b, 'script', 0, 0, {}, { w: 360 })
      return b
    }
    case 'video:idea': {
      const b = tb.board(title, parentId, color, role)
      tb.heading(b, 0, -140, 'Idea', 1, 900)
      // the summary comes first: a full document to put everything in
      tb.el(b, 'doc', 0, 0, { title: 'Resumen', html: '' }, { w: 580 })
      ;['La idea en una frase', 'Para quién es', 'Por qué ahora · por qué yo', 'Qué lo hace diferente'].forEach((q, i) =>
        tb.note(b, (i % 2) * 300, 290 + Math.floor(i / 2) * 190, h(3, q) + p(''), { w: 280 }),
      )
      tb.column(b, 640, 0, 'Ideas sueltas y datos curiosos', [], { w: 300 })
      tb.column(b, 980, 0, 'Vídeos parecidos', [], { w: 300 })
      return b
    }
    case 'video:recording': {
      const b = tb.board(title, parentId, color, role)
      tb.heading(b, 0, -140, 'Grabación', 1, 900)
      tb.todo(b, 0, 0, 'Material', ['Cámara y baterías cargadas', 'Tarjetas de memoria vacías', 'Micrófono', 'Iluminación', 'Trípode / estabilizador'], { w: 280 })
      tb.column(b, 320, 0, 'Lista de planos', [], { w: 300 })
      tb.note(b, 660, 0, h(3, 'Localizaciones, fechas y permisos') + p(''), { w: 300 })
      tb.todo(b, 660, 200, 'Plan de rodaje', [], { w: 300 })
      return b
    }
    case 'video:editing': {
      const b = tb.board(title, parentId, color, role)
      tb.heading(b, 0, -140, 'Edición', 1, 900)
      tb.todo(b, 0, 0, 'Montaje', ['Selección de tomas', 'Montaje en bruto', 'Ritmo y cortes', 'Música y efectos de sonido', 'Rótulos y gráficos', 'Corrección de color', 'Mezcla de audio', 'Subtítulos', 'Exportación y revisión'], { w: 300 })
      tb.column(b, 340, 0, 'Notas de montaje', [], { w: 300 })
      tb.column(b, 680, 0, 'Música y recursos', [], { w: 300 })
      return b
    }
    default:
      return tb.board(title, parentId, color, role)
  }
}

const videoPlanTpl: Template = {
  id: 'video-plan',
  name: 'Proyecto de vídeo',
  description: 'Un vídeo como proyecto: ficha con su fase, y secciones de idea, investigación, guion, storyboard, grabación, edición y miniatura (con moodboards).',
  category: 'YouTube',
  accent: '#d4b27f',
  build(tb, parentId, title, opts) {
    const b = tb.board(title, parentId, 'sand', 'video')
    tb.heading(b, 0, -160, title, 1, 900)
    if (!opts?.withoutProjectCard) tb.el(b, 'videoProject', 0, -60, { title, status: 'idea', boardId: b }, { w: 320 })
    else tb.note(b, 0, -60, p('La ficha de este vídeo vive en el tablero padre.'), { w: 320 })
    tb.note(
      b,
      360,
      -60,
      h(3, 'Cómo funciona') +
        p('Este tablero es el proyecto del vídeo. Cada sección de abajo es un espacio propio; entra desde aquí o desde las pestañas de arriba.', 'La <strong>fase</strong> de la ficha dice en qué punto está el vídeo (Idea → Publicado). Cámbiala cuando avances.'),
      { w: 420 },
    )
    tb.heading(b, 0, 240, 'Secciones', 3, 600)
    PROJECT_SECTIONS.forEach(({ role, title: name, color }, i) => {
      const id = buildSection(tb, b, role, name, color)
      tb.el(b, 'board', i * 190, 300, { boardId: id })
    })
    return b
  },
}

const channelTpl: Template = {
  id: 'channel',
  name: 'Canal de YouTube (completo)',
  description: 'Proyecto raíz con estrategia, banco de ideas, calendario y producción conectados.',
  category: 'YouTube',
  accent: '#131316',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, null)
    tb.heading(b, 0, -160, title, 1, 900)
    tb.note(b, 0, -70, p('Centro de operaciones del canal. Cada tarjeta abre un tablero.'), { w: 520 })
    const parts: Template[] = [strategyTpl, ideaBank, calendarTpl, pipelineTpl]
    parts.forEach((t, i) => {
      const id = t.build(tb, b, t.name)
      tb.el(b, 'board', i * 200, 20, { boardId: id })
    })
    return b
  },
}

const moodboardTpl: Template = {
  id: 'moodboard',
  name: 'Moodboard',
  description: 'Lienzo editorial para referencias visuales, paleta y notas de dirección de arte.',
  category: 'General',
  accent: '#c3958a',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'rose')
    tb.heading(b, 0, -140, title, 1, 900)
    tb.el(b, 'divider', 0, -50, { label: 'Dirección' }, { w: 1400 })
    tb.note(b, 0, 0, p('<strong>Tono:</strong> ', '<strong>Palabras clave:</strong> ', '<strong>Evitar:</strong> '), { w: 280 })
    tb.mosaic(b, 320, 0, 'Referencias', 940)
    tb.column(b, 1300, 0, 'Texturas y tipografía', [], { w: 240 })
    ;['#131316', '#e4e2dd', '#c3958a', '#8b9a7c'].forEach((hex, i) => tb.el(b, 'swatch', 1580 + (i % 2) * 160, (i >> 1) * 170, { hex, name: '' }))
    return b
  },
}

const personalTpl: Template = {
  id: 'personal-project',
  name: 'Proyecto personal',
  description: 'Objetivo, próximos pasos, notas e inspiración para cualquier proyecto.',
  category: 'General',
  accent: '#7b95a6',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'sky')
    tb.heading(b, 0, -140, title, 1, 900)
    tb.note(b, 0, -40, h(3, 'Objetivo') + p('¿Cómo sabré que he terminado?'), { w: 320 })
    tb.todo(b, 360, -40, 'Próximos pasos', [], { w: 300 })
    tb.column(b, 700, -40, 'Notas', [])
    tb.column(b, 1040, -40, 'Inspiración', [])
    return b
  },
}

export const TEMPLATES: Template[] = [videoPlanTpl, ideaBank, researchTpl, scriptTpl, storyboardTpl, thumbnailTpl, calendarTpl, pipelineTpl, strategyTpl, channelTpl, moodboardTpl, personalTpl]
