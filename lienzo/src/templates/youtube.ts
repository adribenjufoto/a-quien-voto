import { TemplateBuilder, h, p, ul } from './builder'
import { STATUS_META } from '../model/factory'
import { VIDEO_STATUSES } from '../model/types'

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
  accent: '#e8b04b',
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
  accent: '#9a86d6',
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
  accent: '#5fa8d3',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'sky')
    tb.heading(b, 0, -140, 'Investigación', 1, 900)
    tb.note(b, 0, -60, p('Pega enlaces (Ctrl+V) para crear tarjetas de referencia. Arrastra imágenes y PDFs desde tu ordenador.'), { w: 600 })
    tb.column(b, 0, 40, 'Fuentes', [])
    tb.column(b, COL, 40, 'Datos clave', [['note', { html: p('<strong>Dato:</strong> ', '<strong>Fuente:</strong> ') }]])
    tb.column(b, COL * 2, 40, 'Citas', [])
    tb.column(b, COL * 3, 40, 'Preguntas abiertas', [['todo', { title: 'Por resolver', items: [] }]])
    tb.column(b, COL * 4, 40, 'Referencias visuales', [])
    return b
  },
}

const storyboardTpl: Template = {
  id: 'storyboard',
  name: 'Storyboard',
  description: 'Secuencia de planos con descripción, audio y duración; añade imágenes a cada plano.',
  category: 'YouTube',
  accent: '#e07a5f',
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
  accent: '#a3a65b',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'olive')
    tb.heading(b, 0, -140, 'Miniatura', 1, 900)
    tb.column(b, 0, 0, 'Referencias', [])
    tb.column(b, COL, 0, 'Conceptos', [['note', { html: p('<strong>Emoción:</strong> ', '<strong>Elemento principal:</strong> ', '<strong>Contraste:</strong> ') }]])
    tb.column(b, COL * 2, 0, 'Texto (≤ 4 palabras)', [])
    tb.column(b, COL * 3, 0, 'Versiones', [])
    const sw = ['#1f1d1a', '#f4efe6', '#e8b04b', '#e07a5f']
    sw.forEach((hex, i) => tb.el(b, 'swatch', COL * 4 + (i % 2) * 160, (i >> 1) * 170, { hex, name: '' }))
    tb.todo(b, COL * 4, 360, 'Revisión final', ['Se lee a 160 px de ancho', 'Una sola idea visual', 'Contraste con la interfaz de YouTube (claro y oscuro)', 'Coherente con el título, sin repetirlo', 'Cara/expresión visible si aplica'], { w: 300 })
    return b
  },
}

const calendarTpl: Template = {
  id: 'calendar',
  name: 'Calendario editorial',
  description: 'Las próximas cuatro semanas en columnas. Combínalo con la vista Calendario del Estudio.',
  category: 'YouTube',
  accent: '#7d8590',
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
  accent: '#d67ba8',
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
  accent: '#7fb08a',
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

const videoPlanTpl: Template = {
  id: 'video-plan',
  name: 'Planificación de vídeo',
  description: 'Un vídeo completo: ficha de proyecto, títulos, hooks, recursos y subtableros de guion, investigación, storyboard y miniatura.',
  category: 'YouTube',
  accent: '#e8b04b',
  build(tb, parentId, title, opts) {
    const b = tb.board(title, parentId, 'sand')
    tb.heading(b, 0, -160, title, 1, 900)
    if (!opts?.withoutProjectCard) tb.el(b, 'videoProject', 0, -60, { title, status: 'idea', boardId: b }, { w: 320 })
    else tb.note(b, 0, -60, p('La ficha de este vídeo vive en el tablero padre.'), { w: 320 })
    tb.column(b, 380, -60, 'Títulos alternativos', [], { w: 280 })
    tb.column(b, 700, -60, 'Hooks', [], { w: 280 })
    tb.column(b, 1020, -60, 'Recursos y enlaces', [], { w: 280 })
    tb.heading(b, 0, 220, 'Espacios de trabajo', 3, 600)
    const sub: [string, Template][] = [['Investigación', researchTpl], ['Guion', scriptTpl], ['Storyboard', storyboardTpl], ['Miniatura', thumbnailTpl]]
    sub.forEach(([name, t], i) => {
      const id = t.build(tb, b, name)
      tb.el(b, 'board', i * 200, 280, { boardId: id })
    })
    tb.todo(b, 820, 280, 'Producción', ['Investigación cerrada', 'Guion final', 'Grabación', 'Edición', 'Miniatura', 'Título y descripción', 'Programar publicación'], { w: 300 })
    return b
  },
}

const channelTpl: Template = {
  id: 'channel',
  name: 'Canal de YouTube (completo)',
  description: 'Proyecto raíz con estrategia, banco de ideas, calendario y producción conectados.',
  category: 'YouTube',
  accent: '#1f1d1a',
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
  accent: '#d67ba8',
  build(tb, parentId, title) {
    const b = tb.board(title, parentId, 'rose')
    tb.heading(b, 0, -140, title, 1, 900)
    tb.el(b, 'divider', 0, -50, { label: 'Dirección' }, { w: 900 })
    tb.note(b, 0, 0, p('<strong>Tono:</strong> ', '<strong>Palabras clave:</strong> ', '<strong>Evitar:</strong> '), { w: 280 })
    tb.column(b, 320, 0, 'Referencias', [], { w: 300 })
    tb.column(b, 660, 0, 'Texturas y tipografía', [], { w: 240 })
    ;['#1f1d1a', '#f4efe6', '#d67ba8', '#7fb08a'].forEach((hex, i) => tb.el(b, 'swatch', 940 + (i % 2) * 160, (i >> 1) * 170, { hex, name: '' }))
    return b
  },
}

const personalTpl: Template = {
  id: 'personal-project',
  name: 'Proyecto personal',
  description: 'Objetivo, próximos pasos, notas e inspiración para cualquier proyecto.',
  category: 'General',
  accent: '#5fa8d3',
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
