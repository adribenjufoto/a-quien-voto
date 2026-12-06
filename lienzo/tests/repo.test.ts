import { describe, expect, it } from 'vitest'
import { memoryRepo } from './helpers'
import { makeBoard, makeConnection, makeElement } from '../src/model/factory'

describe('Repo (SQLite)', () => {
  it('migrates idempotently and stores boards', async () => {
    const { repo } = await memoryRepo()
    await repo.migrate()
    const b = makeBoard('Ideas', null)
    await repo.saveBoard(b)
    const list = await repo.listBoards()
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: b.id, title: 'Ideas', favorite: false, parentId: null })
  })

  it('persists elements and connections and survives a reopen of the DB file', async () => {
    let image: Uint8Array | null = null
    const { repo, driver } = await memoryRepo(null, async (bytes) => void (image = bytes))
    const b = makeBoard('Canal', null)
    await repo.saveBoard(b)
    const n = makeElement('note', b.id, 10, 20, { html: '<p>Hola <strong>mundo</strong></p>' })
    const t = makeElement('todo', b.id, 300, 20, { title: 'Grabar', items: [{ id: 'a', text: 'Micro', done: true }] })
    const c = makeConnection(b.id, { elementId: n.id, x: 0, y: 0 }, { elementId: t.id, x: 0, y: 0 }, { label: 'luego' })
    await repo.applyChanges({ upsertElements: [n, t], upsertConnections: [c] })
    await driver.flush()
    expect(image).not.toBeNull()

    const { repo: reopened } = await memoryRepo(image)
    const content = await reopened.loadBoardContent(b.id)
    expect(content.elements.map((e) => e.id).sort()).toEqual([n.id, t.id].sort())
    expect(content.elements.find((e) => e.id === t.id)!.data).toEqual(t.data)
    expect(content.connections[0]).toMatchObject({ id: c.id, label: 'luego', from: { elementId: n.id } })
  })

  it('searches boards and element text', async () => {
    const { repo } = await memoryRepo()
    const b = makeBoard('Guion del vídeo', null)
    await repo.saveBoard(b)
    await repo.applyChanges({ upsertElements: [makeElement('note', b.id, 0, 0, { html: '<p>Un hook potente sobre cámaras</p>' })] })
    const hits = await repo.search('cámaras')
    expect(hits).toHaveLength(1)
    expect(hits[0].kind).toBe('element')
    expect((await repo.search('guion')).some((h) => h.kind === 'board')).toBe(true)
    expect(await repo.search('100%')).toEqual([])
  })

  it('deletes and purges', async () => {
    const { repo } = await memoryRepo()
    const b = makeBoard('X', null)
    await repo.saveBoard(b)
    const e = makeElement('note', b.id, 0, 0)
    await repo.applyChanges({ upsertElements: [e] })
    await repo.applyChanges({ deleteElements: [e.id] })
    expect((await repo.loadBoardContent(b.id)).elements).toHaveLength(0)
    await repo.purgeBoards([b.id])
    expect(await repo.listBoards()).toHaveLength(0)
  })

  it('stores settings', async () => {
    const { repo } = await memoryRepo()
    expect(await repo.getSetting('theme', 'system')).toBe('system')
    await repo.setSetting('theme', 'dark')
    expect(await repo.getSetting('theme', 'system')).toBe('dark')
  })
})
