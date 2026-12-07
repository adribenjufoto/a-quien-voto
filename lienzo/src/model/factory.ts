import { newId } from '../lib/ids'
import type { AnyElement, Board, BoardElement, BoardKind, Connection, ElementDataMap, ElementType, ScriptSection, VideoStatus } from './types'

/** Default script structure (storytelling arc). Hints are guidance only; the user's text goes in `html`. */
export const defaultScriptSections = (): ScriptSection[] =>
  (
    [
      ['Hook · 0–15 s', 'La primera frase decide si se quedan. Abre con una pregunta, un dato que sorprenda, una imagen o un conflicto.'],
      ['Planteamiento', 'Sitúa al espectador: de qué va, por qué importa y qué va a descubrir si se queda (la promesa).'],
      ['Desarrollo', 'Los bloques del contenido, de menos a más. Cada bloque responde a una pregunta y abre la siguiente.'],
      ['Giro / clímax', 'La revelación, la comparación o el momento por el que vale la pena el vídeo.'],
      ['Cierre y llamada a la acción', 'Cierra la promesa del principio y propone un solo siguiente paso.'],
    ] as const
  ).map(([title, hint]) => ({ id: newId(), title, hint, html: '' }))

export const DEFAULT_WIDTH: Record<ElementType, number> = {
  note: 260,
  todo: 260,
  image: 300,
  video: 380,
  link: 280,
  youtube: 320,
  file: 260,
  column: 300,
  board: 168,
  heading: 520,
  divider: 520,
  code: 380,
  swatch: 150,
  videoProject: 300,
  script: 320,
  doc: 320,
}

export const defaultData = <T extends ElementType>(type: T): ElementDataMap[T] => {
  const d: { [K in ElementType]: ElementDataMap[K] } = {
    note: { html: '' },
    todo: { title: '', items: [] },
    image: { assetId: '', caption: '' },
    video: { assetId: '', caption: '' },
    link: { url: '', title: '', description: '' },
    youtube: { url: '', videoId: '', title: '', notes: '' },
    file: { assetId: '', name: '', size: 0, mime: '' },
    column: { title: '', collapsed: false },
    board: { boardId: '' },
    heading: { text: '', level: 1 },
    divider: { label: '' },
    code: { code: '', language: 'text' },
    swatch: { hex: '#d4b27f', name: '' },
    videoProject: {
      title: '',
      status: 'idea',
      altTitles: [],
      hooks: [],
      notes: '',
      publishDate: null,
      thumbnailAssetId: null,
      links: [],
      tasks: [],
      boardId: null,
    },
    script: { draft: '', sections: defaultScriptSections() },
    doc: { title: '', html: '' },
  }
  return structuredClone(d[type])
}

export function makeElement<T extends ElementType>(
  type: T,
  boardId: string,
  x: number,
  y: number,
  data: Partial<ElementDataMap[T]> = {},
  extra: Partial<AnyElement> = {},
): BoardElement<T> {
  const now = Date.now()
  return {
    id: newId(),
    boardId,
    type,
    x: Math.round(x),
    y: Math.round(y),
    w: DEFAULT_WIDTH[type],
    h: null,
    z: 0,
    parentId: null,
    order: 0,
    color: null,
    groupId: null,
    locked: false,
    data: { ...defaultData(type), ...data },
    createdAt: now,
    updatedAt: now,
    ...(extra as object),
  } as BoardElement<T>
}

export function makeBoard(title: string, parentId: string | null, kind: BoardKind = 'board', extra: Partial<Board> = {}): Board {
  const now = Date.now()
  return {
    id: newId(),
    parentId,
    kind,
    title,
    color: null,
    icon: null,
    favorite: false,
    archived: false,
    trashedAt: null,
    createdAt: now,
    updatedAt: now,
    openedAt: null,
    sort: now,
    viewport: null,
    role: null,
    ...extra,
  }
}

export function makeConnection(boardId: string, from: Connection['from'], to: Connection['to'], extra: Partial<Connection> = {}): Connection {
  const now = Date.now()
  return {
    id: newId(),
    boardId,
    from,
    to,
    label: '',
    color: null,
    curve: 0,
    headStart: 'none',
    headEnd: 'arrow',
    dashed: false,
    createdAt: now,
    updatedAt: now,
    ...extra,
  }
}

export const STATUS_META: Record<VideoStatus, { label: string; hex: string; index: string }> = {
  idea: { label: 'Idea', hex: '#d4b27f', index: '01' },
  research: { label: 'Investigación', hex: '#7b95a6', index: '02' },
  script: { label: 'Guion', hex: '#8a85a3', index: '03' },
  recording: { label: 'Grabación', hex: '#b4684a', index: '04' },
  editing: { label: 'Edición', hex: '#c3958a', index: '05' },
  thumbnail: { label: 'Miniatura', hex: '#9c9161', index: '06' },
  scheduled: { label: 'Programado', hex: '#6d6e72', index: '07' },
  published: { label: 'Publicado', hex: '#8b9a7c', index: '08' },
}

export const TYPE_LABEL: Record<ElementType, string> = {
  note: 'Nota',
  todo: 'Tareas',
  image: 'Imagen',
  video: 'Vídeo',
  link: 'Enlace',
  youtube: 'YouTube',
  file: 'Archivo',
  column: 'Columna',
  board: 'Tablero',
  heading: 'Encabezado',
  divider: 'Separador',
  code: 'Código',
  swatch: 'Color',
  videoProject: 'Proyecto de vídeo',
  script: 'Guion',
  doc: 'Documento',
}
