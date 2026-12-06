import { describe, expect, it } from 'vitest'
import { memoryRepo } from './helpers'
import { MemoryBlobStore } from '../src/db/storage'
import { buildArchive, createBackup, importArchive, listBackups, readArchive, restoreArchive } from '../src/db/archive'
import { makeBoard, makeConnection, makeElement } from '../src/model/factory'

async function seed() {
  const { repo } = await memoryRepo()
  const assets = new MemoryBlobStore()
  const root = makeBoard('Proyecto', null)
  const child = makeBoard('Sub', root.id)
  await repo.saveBoards([root, child])
  await assets.put('img1.png', new Uint8Array([1, 2, 3]), 'image/png')
  await repo.addAssetMeta({ id: 'img1.png', name: 'a.png', mime: 'image/png', size: 3, createdAt: 1 })
  const card = makeElement('board', root.id, 0, 0, { boardId: child.id })
  const img = makeElement('image', child.id, 0, 0, { assetId: 'img1.png' })
  const col = makeElement('column', child.id, 400, 0, { title: 'Col' })
  const inCol = makeElement('note', child.id, 0, 0, { html: '<p>dentro</p>' }, { parentId: col.id })
  const conn = makeConnection(child.id, { elementId: img.id, x: 0, y: 0 }, { elementId: col.id, x: 0, y: 0 })
  await repo.applyChanges({ upsertElements: [card, img, col, inCol], upsertConnections: [conn] })
  return { repo, assets, root, child }
}

describe('archives', () => {
  it('exports a board subtree and imports it as an independent copy', async () => {
    const { repo, assets, root } = await seed()
    const bytes = await buildArchive(repo, assets, [root.id])
    const archive = readArchive(bytes)
    expect(archive.snapshot.boards).toHaveLength(2)
    expect(archive.files.get('img1.png')).toEqual(new Uint8Array([1, 2, 3]))

    const [newRoot] = await importArchive(repo, assets, archive, null)
    const boards = await repo.listBoards()
    expect(boards).toHaveLength(4)
    const newChild = boards.find((b) => b.parentId === newRoot)!
    const rootContent = await repo.loadBoardContent(newRoot)
    expect((rootContent.elements[0].data as { boardId: string }).boardId).toBe(newChild.id)
    const childContent = await repo.loadBoardContent(newChild.id)
    const newImg = childContent.elements.find((e) => e.type === 'image')!
    const newCol = childContent.elements.find((e) => e.type === 'column')!
    const assetId = (newImg.data as { assetId: string }).assetId
    expect(assetId).not.toBe('img1.png')
    expect(assetId.endsWith('.png')).toBe(true)
    expect(await assets.get(assetId)).toEqual(new Uint8Array([1, 2, 3]))
    expect(childContent.elements.find((e) => e.type === 'note')!.parentId).toBe(newCol.id)
    expect(childContent.connections[0].from.elementId).toBe(newImg.id)
  })

  it('restores a full backup, replacing current data', async () => {
    const { repo, assets } = await seed()
    const backups = new MemoryBlobStore()
    const key = await createBackup(repo, assets, backups, 'manual')
    expect((await listBackups(backups))[0].key).toBe(key)
    await repo.saveBoard(makeBoard('Creado después', null))
    expect(await repo.listBoards()).toHaveLength(3)
    await restoreArchive(repo, assets, readArchive((await backups.get(key))!))
    const titles = (await repo.listBoards()).map((b) => b.title).sort()
    expect(titles).toEqual(['Proyecto', 'Sub'])
  })

  it('rejects files that are not Lienzo archives', () => {
    expect(() => readArchive(new Uint8Array([1, 2, 3]))).toThrow()
  })

  it('prunes old automatic backups', async () => {
    const { repo, assets } = await seed()
    const backups = new MemoryBlobStore()
    for (let i = 0; i < 3; i++) {
      await backups.put(`lienzo-2020010${i + 1}-000000-auto.lienzo`, new Uint8Array([0]), 'application/zip')
    }
    await createBackup(repo, assets, backups, 'auto', 2)
    const list = await listBackups(backups)
    expect(list.filter((b) => b.reason === 'auto')).toHaveLength(2)
  })
})
