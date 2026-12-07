import { describe, expect, it } from 'vitest'
import initSqlJs from 'sql.js'
import { memoryRepo } from './helpers'
import { SqlJsDriver } from '../src/db/sqljsDriver'
import { Repo } from '../src/db/repo'
import { makeBoard, makeElement } from '../src/model/factory'
import { TEMPLATES, PROJECT_SECTIONS } from '../src/templates/youtube'
import { TemplateBuilder } from '../src/templates/builder'
import { projectRootOf, sectionsOf } from '../src/youtube/project'
import type { Board } from '../src/model/types'

describe('video projects', () => {
  it('stores board roles (schema v2) and upgrades a v1 database in place', async () => {
    const SQL = await initSqlJs()
    // a database as v0.1 left it: schema v1, no role column
    const old = new SQL.Database()
    old.run(`CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)`)
    old.run(`CREATE TABLE boards (id TEXT PRIMARY KEY, parent_id TEXT, kind TEXT NOT NULL, title TEXT NOT NULL, color TEXT, icon TEXT, favorite INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0, trashed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, opened_at INTEGER, sort REAL NOT NULL DEFAULT 0, viewport TEXT)`)
    old.run(`INSERT INTO boards (id,kind,title,created_at,updated_at) VALUES ('b1','board','Antiguo',1,1)`)
    old.run(`INSERT INTO meta VALUES ('schema_version','1')`)
    const repo = new Repo(new SqlJsDriver(SQL, old.export(), null, 0))
    await repo.migrate()
    const [b] = await repo.listBoards()
    expect(b).toMatchObject({ id: 'b1', title: 'Antiguo', role: null })
    await repo.saveBoard({ ...b, role: 'video' })
    expect((await repo.listBoards())[0].role).toBe('video')
  })

  it('builds a project with the seven sections, moodboards and a script', async () => {
    const tb = new TemplateBuilder()
    const root = TEMPLATES.find((t) => t.id === 'video-plan')!.build(tb, null, 'Lucha canaria en Suiza')
    const snap = tb.snapshot()
    const boards = Object.fromEntries(snap.boards.map((b) => [b.id, b])) as Record<string, Board>
    expect(boards[root].role).toBe('video')
    const secs = sectionsOf(boards, root)
    expect(secs.map((s) => s.role)).toEqual(PROJECT_SECTIONS.map((s) => s.role))
    // every section resolves to the project root
    for (const s of secs) expect(projectRootOf(boards, s.id)?.id).toBe(root)
    const script = secs.find((s) => s.role === 'video:script')!
    expect(snap.elements.filter((e) => e.boardId === script.id && e.type === 'script')).toHaveLength(1)
    for (const role of ['video:storyboard', 'video:thumbnail'] as const) {
      const id = secs.find((s) => s.role === role)!.id
      expect(snap.elements.some((e) => e.boardId === id && e.type === 'swatch')).toBe(true)
    }
    const card = snap.elements.find((e) => e.type === 'videoProject')!
    expect(card.boardId).toBe(root)
    expect((card.data as { boardId: string }).boardId).toBe(root)
    const { repo } = await memoryRepo()
    await repo.insertAll(snap)
    expect((await repo.listBoards()).filter((b) => b.role).length).toBe(8)
  })

  it('finds text written in a script, in the draft and in its sections', async () => {
    const { repo } = await memoryRepo()
    const b = makeBoard('Guion', null)
    await repo.saveBoard(b)
    const s = makeElement('script', b.id, 0, 0, { draft: '<p>Abrir con la lucha suiza</p>' })
    s.data.sections[0].html = '<p>¿Cuál fue primero, el Schwingen o la lucha canaria?</p>'
    await repo.applyChanges({ upsertElements: [s] })
    expect((await repo.search('suiza')).length).toBe(1)
    expect((await repo.search('Schwingen')).length).toBe(1)
  })
})
