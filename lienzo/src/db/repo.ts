import type { SqlDriver, Statement } from './driver'
import type { AnyElement, AssetMeta, Board, Connection, SearchHit } from '../model/types'
import { htmlToText } from '../lib/text'

export const SCHEMA_VERSION = 1

const MIGRATIONS: string[][] = [
  // v1
  [
    `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`,
    `CREATE TABLE IF NOT EXISTS boards (
      id TEXT PRIMARY KEY, parent_id TEXT, kind TEXT NOT NULL, title TEXT NOT NULL,
      color TEXT, icon TEXT, favorite INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0,
      trashed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, opened_at INTEGER,
      sort REAL NOT NULL DEFAULT 0, viewport TEXT)`,
    `CREATE INDEX IF NOT EXISTS boards_parent ON boards(parent_id)`,
    `CREATE TABLE IF NOT EXISTS elements (
      id TEXT PRIMARY KEY, board_id TEXT NOT NULL, type TEXT NOT NULL,
      x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL, z REAL NOT NULL,
      parent_id TEXT, ord REAL NOT NULL DEFAULT 0, color TEXT, group_id TEXT, locked INTEGER NOT NULL DEFAULT 0,
      data TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS elements_board ON elements(board_id)`,
    `CREATE INDEX IF NOT EXISTS elements_type ON elements(type)`,
    `CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY, board_id TEXT NOT NULL, data TEXT NOT NULL,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS connections_board ON connections(board_id)`,
    `CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL)`,
  ],
  // v2 — board roles (video project structure)
  [`ALTER TABLE boards ADD COLUMN role TEXT`],
]

/** Plain text used for global search. */
export const elementSearchText = (el: AnyElement): string => {
  const d = el.data as unknown as Record<string, unknown>
  switch (el.type) {
    case 'note':
      return htmlToText(String(d.html ?? ''))
    case 'todo': {
      const t = el.data as { title: string; items: { text: string }[] }
      return [t.title, ...t.items.map((i) => i.text)].join('\n')
    }
    case 'doc': {
      const d = el.data as { title: string; html: string }
      return [d.title, htmlToText(d.html)].join('\n')
    }
    case 'script': {
      const s = el.data as { draft: string; sections: { title: string; html: string }[] }
      return [htmlToText(s.draft), ...s.sections.flatMap((x) => [x.title, htmlToText(x.html)])].join('\n')
    }
    case 'videoProject': {
      const v = el.data as AnyElement['data'] & Record<string, unknown>
      const p = v as unknown as { title: string; altTitles: string[]; hooks: string[]; notes: string; tasks: { text: string }[]; links: { label: string; url: string }[] }
      return [p.title, ...p.altTitles, ...p.hooks, p.notes, ...p.tasks.map((t) => t.text), ...p.links.map((l) => `${l.label} ${l.url}`)].join('\n')
    }
    case 'board':
      return ''
    default:
      return ['title', 'text', 'caption', 'name', 'description', 'url', 'notes', 'code', 'label', 'hex']
        .map((k) => d[k])
        .filter((v) => typeof v === 'string' && v)
        .join('\n')
  }
}

type Row = Record<string, unknown>
const num = (v: unknown) => Number(v)
const str = (v: unknown) => (v === null || v === undefined ? null : String(v))

const rowToBoard = (r: Row): Board => ({
  id: String(r.id),
  parentId: str(r.parent_id),
  kind: r.kind as Board['kind'],
  title: String(r.title),
  color: str(r.color),
  icon: str(r.icon),
  favorite: !!num(r.favorite),
  archived: !!num(r.archived),
  trashedAt: r.trashed_at === null || r.trashed_at === undefined ? null : num(r.trashed_at),
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
  openedAt: r.opened_at === null || r.opened_at === undefined ? null : num(r.opened_at),
  sort: num(r.sort),
  viewport: r.viewport ? JSON.parse(String(r.viewport)) : null,
  role: (str(r.role) as Board['role']) ?? null,
})

const rowToElement = (r: Row): AnyElement => ({
  id: String(r.id),
  boardId: String(r.board_id),
  type: r.type as AnyElement['type'],
  x: num(r.x),
  y: num(r.y),
  w: num(r.w),
  h: r.h === null || r.h === undefined ? null : num(r.h),
  z: num(r.z),
  parentId: str(r.parent_id),
  order: num(r.ord),
  color: str(r.color),
  groupId: str(r.group_id),
  locked: !!num(r.locked),
  data: JSON.parse(String(r.data)),
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
})

const rowToConnection = (r: Row): Connection => ({
  ...(JSON.parse(String(r.data)) as Omit<Connection, 'id' | 'boardId' | 'createdAt' | 'updatedAt'>),
  id: String(r.id),
  boardId: String(r.board_id),
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
})

export const boardUpsert = (b: Board): Statement => ({
  sql: `INSERT OR REPLACE INTO boards (id,parent_id,kind,title,color,icon,favorite,archived,trashed_at,created_at,updated_at,opened_at,sort,viewport,role)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  params: [b.id, b.parentId, b.kind, b.title, b.color, b.icon, b.favorite ? 1 : 0, b.archived ? 1 : 0, b.trashedAt, b.createdAt, b.updatedAt, b.openedAt, b.sort, b.viewport ? JSON.stringify(b.viewport) : null, b.role ?? null],
})

export const elementUpsert = (e: AnyElement): Statement => ({
  sql: `INSERT OR REPLACE INTO elements (id,board_id,type,x,y,w,h,z,parent_id,ord,color,group_id,locked,data,text,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  params: [e.id, e.boardId, e.type, e.x, e.y, e.w, e.h, e.z, e.parentId, e.order, e.color, e.groupId, e.locked ? 1 : 0, JSON.stringify(e.data), elementSearchText(e), e.createdAt, e.updatedAt],
})

export const connectionUpsert = (c: Connection): Statement => {
  const { id, boardId, createdAt, updatedAt, ...rest } = c
  return {
    sql: `INSERT OR REPLACE INTO connections (id,board_id,data,created_at,updated_at) VALUES (?,?,?,?,?)`,
    params: [id, boardId, JSON.stringify(rest), createdAt, updatedAt],
  }
}

const assetUpsert = (a: AssetMeta): Statement => ({
  sql: `INSERT OR REPLACE INTO assets (id,name,mime,size,created_at) VALUES (?,?,?,?,?)`,
  params: [a.id, a.name, a.mime, a.size, a.createdAt],
})

export interface Snapshot {
  boards: Board[]
  elements: AnyElement[]
  connections: Connection[]
  assets: AssetMeta[]
}

export interface ChangeSet {
  upsertElements?: AnyElement[]
  deleteElements?: string[]
  upsertConnections?: Connection[]
  deleteConnections?: string[]
}

export class Repo {
  constructor(readonly driver: SqlDriver) {}

  async migrate() {
    await this.driver.exec(MIGRATIONS[0][0])
    const rows = await this.driver.select<{ value: string }>(`SELECT value FROM meta WHERE key='schema_version'`)
    const current = rows.length ? Number(rows[0].value) : 0
    for (let v = current; v < MIGRATIONS.length; v++) {
      await this.driver.batch([
        ...MIGRATIONS[v].map((sql) => ({ sql })),
        { sql: `INSERT OR REPLACE INTO meta (key,value) VALUES ('schema_version', ?)`, params: [String(v + 1)] },
      ])
    }
  }

  // ---------- settings ----------
  async getSetting<T>(key: string, fallback: T): Promise<T> {
    const rows = await this.driver.select<{ value: string }>(`SELECT value FROM meta WHERE key=?`, [`setting:${key}`])
    if (!rows.length) return fallback
    try {
      return JSON.parse(rows[0].value) as T
    } catch {
      return fallback
    }
  }
  async setSetting(key: string, value: unknown) {
    await this.driver.exec(`INSERT OR REPLACE INTO meta (key,value) VALUES (?,?)`, [`setting:${key}`, JSON.stringify(value)])
  }

  // ---------- boards ----------
  async listBoards(): Promise<Board[]> {
    return (await this.driver.select<Row>(`SELECT * FROM boards ORDER BY sort, created_at`)).map(rowToBoard)
  }
  async saveBoard(b: Board) {
    await this.driver.exec(boardUpsert(b).sql, boardUpsert(b).params)
  }
  async saveBoards(bs: Board[]) {
    await this.driver.batch(bs.map(boardUpsert))
  }
  /** Permanently deletes boards and everything on them. */
  async purgeBoards(ids: string[]) {
    const st: Statement[] = []
    for (const id of ids) {
      st.push({ sql: `DELETE FROM elements WHERE board_id=?`, params: [id] })
      st.push({ sql: `DELETE FROM connections WHERE board_id=?`, params: [id] })
      st.push({ sql: `DELETE FROM boards WHERE id=?`, params: [id] })
    }
    await this.driver.batch(st)
  }

  // ---------- board content ----------
  async loadBoardContent(boardId: string) {
    const [els, conns] = await Promise.all([
      this.driver.select<Row>(`SELECT * FROM elements WHERE board_id=?`, [boardId]),
      this.driver.select<Row>(`SELECT * FROM connections WHERE board_id=?`, [boardId]),
    ])
    return { elements: els.map(rowToElement), connections: conns.map(rowToConnection) }
  }

  async applyChanges(c: ChangeSet) {
    const st: Statement[] = []
    for (const e of c.upsertElements ?? []) st.push(elementUpsert(e))
    for (const id of c.deleteElements ?? []) st.push({ sql: `DELETE FROM elements WHERE id=?`, params: [id] })
    for (const x of c.upsertConnections ?? []) st.push(connectionUpsert(x))
    for (const id of c.deleteConnections ?? []) st.push({ sql: `DELETE FROM connections WHERE id=?`, params: [id] })
    await this.driver.batch(st)
  }

  async elementsOfType(type: AnyElement['type']): Promise<AnyElement[]> {
    return (await this.driver.select<Row>(`SELECT * FROM elements WHERE type=?`, [type])).map(rowToElement)
  }

  async countElements(boardIds: string[]): Promise<Record<string, number>> {
    if (!boardIds.length) return {}
    const rows = await this.driver.select<{ board_id: string; n: number }>(
      `SELECT board_id, COUNT(*) AS n FROM elements WHERE board_id IN (${boardIds.map(() => '?').join(',')}) GROUP BY board_id`,
      boardIds,
    )
    return Object.fromEntries(rows.map((r) => [r.board_id, Number(r.n)]))
  }

  /** Small preview: first images and element types of a board (for board cards). */
  async boardPreview(boardId: string) {
    const rows = await this.driver.select<Row>(
      `SELECT type, data, color FROM elements WHERE board_id=? ORDER BY z LIMIT 40`,
      [boardId],
    )
    return rows.map((r) => ({ type: String(r.type), data: JSON.parse(String(r.data)), color: str(r.color) }))
  }

  // ---------- search ----------
  async search(query: string, limit = 60): Promise<SearchHit[]> {
    const q = query.trim()
    if (!q) return []
    const like = `%${q.replace(/[%_\\]/g, (m) => '\\' + m)}%`
    const boards = await this.driver.select<Row>(
      `SELECT id, title FROM boards WHERE trashed_at IS NULL AND title LIKE ? ESCAPE '\\' LIMIT ?`,
      [like, limit],
    )
    const els = await this.driver.select<Row>(
      `SELECT e.id, e.board_id, e.type, e.text FROM elements e JOIN boards b ON b.id=e.board_id
       WHERE b.trashed_at IS NULL AND e.text LIKE ? ESCAPE '\\' LIMIT ?`,
      [like, limit],
    )
    const lower = q.toLowerCase()
    const snip = (t: string) => {
      const i = t.toLowerCase().indexOf(lower)
      const s = Math.max(0, i - 40)
      return (s > 0 ? '…' : '') + t.slice(s, i + q.length + 80).replace(/\s+/g, ' ') + (i + q.length + 80 < t.length ? '…' : '')
    }
    return [
      ...boards.map((b) => ({ kind: 'board' as const, id: String(b.id), boardId: String(b.id), title: String(b.title), snippet: '' })),
      ...els.map((e) => {
        const text = String(e.text)
        return {
          kind: 'element' as const,
          id: String(e.id),
          boardId: String(e.board_id),
          type: e.type as AnyElement['type'],
          title: text.split('\n')[0].slice(0, 80),
          snippet: snip(text),
        }
      }),
    ]
  }

  // ---------- assets ----------
  async addAssetMeta(a: AssetMeta) {
    const s = assetUpsert(a)
    await this.driver.exec(s.sql, s.params)
  }
  async listAssets(): Promise<AssetMeta[]> {
    return (await this.driver.select<Row>(`SELECT * FROM assets`)).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      mime: String(r.mime),
      size: num(r.size),
      createdAt: num(r.created_at),
    }))
  }

  // ---------- whole database ----------
  async snapshot(): Promise<Snapshot> {
    const [boards, els, conns, assets] = await Promise.all([
      this.listBoards(),
      this.driver.select<Row>(`SELECT * FROM elements`),
      this.driver.select<Row>(`SELECT * FROM connections`),
      this.listAssets(),
    ])
    return { boards, elements: els.map(rowToElement), connections: conns.map(rowToConnection), assets }
  }

  /** Replaces the entire content with the snapshot (used by backup restore). */
  async replaceAll(s: Snapshot) {
    await this.driver.batch([
      { sql: `DELETE FROM elements` },
      { sql: `DELETE FROM connections` },
      { sql: `DELETE FROM boards` },
      { sql: `DELETE FROM assets` },
      ...s.boards.map(boardUpsert),
      ...s.elements.map(elementUpsert),
      ...s.connections.map(connectionUpsert),
      ...s.assets.map(assetUpsert),
    ])
  }

  /** Adds content without removing anything (used by project import). */
  async insertAll(s: Snapshot) {
    await this.driver.batch([
      ...s.boards.map(boardUpsert),
      ...s.elements.map(elementUpsert),
      ...s.connections.map(connectionUpsert),
      ...s.assets.map(assetUpsert),
    ])
  }
}
