// Core domain model. Everything persisted lives here.

export type BoardKind = 'board' | 'folder'

export interface Viewport {
  x: number // screen offset of world origin (px)
  y: number
  zoom: number
}

export interface Board {
  id: string
  parentId: string | null
  kind: BoardKind
  title: string
  color: string | null
  icon: string | null
  favorite: boolean
  archived: boolean
  trashedAt: number | null
  createdAt: number
  updatedAt: number
  openedAt: number | null
  sort: number
  viewport: Viewport | null
  /** What the board is for inside a structure, e.g. 'video' (project root) or 'video:script'. */
  role: BoardRole | null
}

export type VideoPriority = 'now' | 'soon' | 'months' | 'later' | 'someday'

export type BoardRole = 'series' | 'video' | 'video:idea' | 'video:research' | 'video:script' | 'video:storyboard' | 'video:recording' | 'video:editing' | 'video:thumbnail'

export type ElementType =
  | 'note'
  | 'todo'
  | 'image'
  | 'video'
  | 'link'
  | 'youtube'
  | 'file'
  | 'column'
  | 'board'
  | 'heading'
  | 'divider'
  | 'code'
  | 'swatch'
  | 'videoProject'
  | 'script'
  | 'doc'

export const VIDEO_STATUSES = [
  'idea',
  'research',
  'script',
  'recording',
  'editing',
  'thumbnail',
  'scheduled',
  'published',
] as const
export type VideoStatus = (typeof VIDEO_STATUSES)[number]

export interface TodoItem {
  id: string
  text: string
  done: boolean
}

export interface LinkRef {
  id: string
  url: string
  label: string
}

/** Per-type payloads. Kept loose (Record) at the storage layer, typed here for UI. */
export interface ElementDataMap {
  note: { html: string }
  todo: { title: string; items: TodoItem[] }
  image: { assetId: string; caption: string; naturalW?: number; naturalH?: number }
  video: { assetId: string; caption: string; /** Plays muted on a loop, like a GIF. */ loop?: boolean }
  link: { url: string; title: string; description: string }
  youtube: { url: string; videoId: string; title: string; notes: string }
  file: { assetId: string; name: string; size: number; mime: string; /** PDF: page shown in the preview (1-based). */ page?: number }
  column: { title: string; collapsed: boolean; layout?: 'stack' | 'masonry' }
  board: { boardId: string }
  heading: { text: string; level: 1 | 2 | 3 }
  divider: { label: string }
  code: { code: string; language: string }
  swatch: { hex: string; name: string }
  videoProject: {
    title: string
    status: VideoStatus
    altTitles: string[]
    hooks: string[]
    notes: string
    publishDate: string | null // ISO yyyy-mm-dd
    thumbnailAssetId: string | null
    links: LinkRef[]
    tasks: TodoItem[]
    boardId: string | null // optional linked workspace board
    /** When to make it: ya, pronto, próximos meses, más adelante, algún día. */
    priority?: VideoPriority | null
    /** Manual position in the Studio's project list (lower first). */
    order?: number
  }
  /** Long-form document (Google Docs-like); the card shows its beginning, it opens full-page. */
  doc: { title: string; html: string }
  /** Long-form script: a free draft ("blank page") plus an ordered structure of sections. */
  script: {
    draft: string // html
    sections: ScriptSection[]
  }
}

export interface ScriptSection {
  id: string
  title: string
  hint: string
  html: string
}

export interface BoardElement<T extends ElementType = ElementType> {
  id: string
  boardId: string
  type: T
  x: number
  y: number
  w: number
  h: number | null // null = auto height (content driven)
  z: number
  parentId: string | null // column that contains this element
  order: number // order within column
  color: string | null // accent / label colour
  groupId: string | null
  locked: boolean
  data: ElementDataMap[T]
  createdAt: number
  updatedAt: number
}

export type AnyElement = BoardElement<ElementType>

export type ArrowHead = 'none' | 'arrow'

export interface Endpoint {
  elementId: string | null
  x: number // used when elementId is null (free end)
  y: number
}

export interface Connection {
  id: string
  boardId: string
  from: Endpoint
  to: Endpoint
  label: string
  color: string | null
  curve: number // perpendicular bend offset in world px
  headStart: ArrowHead
  headEnd: ArrowHead
  dashed: boolean
  createdAt: number
  updatedAt: number
}

export interface SearchHit {
  kind: 'board' | 'element'
  id: string
  boardId: string
  title: string
  snippet: string
  type?: ElementType
}

export interface AssetMeta {
  id: string
  name: string
  mime: string
  size: number
  createdAt: number
}
