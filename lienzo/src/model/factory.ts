import { newId } from '../lib/ids'
import type { AnyElement, Board, BoardElement, BoardKind, Connection, ElementDataMap, ElementType, VideoStatus } from './types'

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
    swatch: { hex: '#e8b04b', name: '' },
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
  idea: { label: 'Idea', hex: '#e8b04b', index: '01' },
  research: { label: 'Investigación', hex: '#5fa8d3', index: '02' },
  script: { label: 'Guion', hex: '#9a86d6', index: '03' },
  recording: { label: 'Grabación', hex: '#e07a5f', index: '04' },
  editing: { label: 'Edición', hex: '#d67ba8', index: '05' },
  thumbnail: { label: 'Miniatura', hex: '#a3a65b', index: '06' },
  scheduled: { label: 'Programado', hex: '#7d8590', index: '07' },
  published: { label: 'Publicado', hex: '#7fb08a', index: '08' },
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
}
