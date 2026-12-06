import { beforeEach, describe, expect, it } from 'vitest'
import { memoryRepo } from './helpers'
import { setBoardDeps, useBoard } from '../src/store/boardStore'
import { makeBoard, makeConnection, makeElement } from '../src/model/factory'
import type { Repo } from '../src/db/repo'

let repo: Repo
const S = () => useBoard.getState()

beforeEach(async () => {
  ;({ repo } = await memoryRepo())
  setBoardDeps({ repo, onBoardCardsChanged: undefined })
  const b = makeBoard('B', null)
  await repo.saveBoard(b)
  await S().load(b.id, null)
})

describe('board store', () => {
  it('applies, undoes and redoes changes', () => {
    const e = makeElement('note', S().boardId!, 0, 0)
    S().apply({ elements: { [e.id]: e } })
    expect(S().elements[e.id]).toBeDefined()
    S().apply({ elements: { [e.id]: { ...e, x: 100 } } })
    S().undo()
    expect(S().elements[e.id].x).toBe(0)
    S().undo()
    expect(S().elements[e.id]).toBeUndefined()
    S().redo()
    S().redo()
    expect(S().elements[e.id].x).toBe(100)
  })

  it('records a drag gesture as a single undo step', () => {
    const e = makeElement('note', S().boardId!, 0, 0)
    S().apply({ elements: { [e.id]: e } })
    const before = S().undoStack.length
    S().beginGesture()
    for (let i = 1; i <= 10; i++) S().apply({ elements: { [e.id]: { ...S().elements[e.id], x: i * 10 } } })
    S().endGesture()
    expect(S().undoStack.length).toBe(before + 1)
    S().undo()
    expect(S().elements[e.id].x).toBe(0)
  })

  it('merges consecutive typing into one step', () => {
    const e = makeElement('note', S().boardId!, 0, 0)
    S().apply({ elements: { [e.id]: e } })
    for (const t of ['H', 'Ho', 'Hol', 'Hola']) S().apply({ elements: { [e.id]: { ...S().elements[e.id], data: { html: t } } } }, { mergeKey: 'txt' })
    S().undo()
    expect((S().elements[e.id].data as { html: string }).html).toBe('')
  })

  it('cascades deletes to connections and column children, and undo restores them', () => {
    const b = S().boardId!
    const col = makeElement('column', b, 0, 0)
    const child = makeElement('note', b, 0, 0, {}, { parentId: col.id })
    const other = makeElement('note', b, 500, 0)
    const c = makeConnection(b, { elementId: col.id, x: 0, y: 0 }, { elementId: other.id, x: 0, y: 0 })
    S().apply({ elements: { [col.id]: col, [child.id]: child, [other.id]: other }, connections: { [c.id]: c } })
    S().apply({ elements: { [col.id]: null } })
    expect(S().elements[child.id]).toBeUndefined()
    expect(S().connections[c.id]).toBeUndefined()
    S().undo()
    expect(S().elements[child.id]).toBeDefined()
    expect(S().connections[c.id]).toBeDefined()
  })

  it('autosaves to SQLite', async () => {
    const e = makeElement('todo', S().boardId!, 1, 2, { title: 'Persistir' })
    S().apply({ elements: { [e.id]: e } })
    await S().flush()
    const content = await repo.loadBoardContent(S().boardId!)
    expect(content.elements[0].data).toMatchObject({ title: 'Persistir' })
    S().apply({ elements: { [e.id]: null } })
    await S().flush()
    expect((await repo.loadBoardContent(S().boardId!)).elements).toHaveLength(0)
  })

  it('reports removed and restored board cards', () => {
    const calls: [string[], string[]][] = []
    setBoardDeps({ onBoardCardsChanged: (r, s) => calls.push([r, s]) })
    const card = makeElement('board', S().boardId!, 0, 0, { boardId: 'child' })
    S().apply({ elements: { [card.id]: card } })
    S().apply({ elements: { [card.id]: null } })
    S().undo()
    expect(calls).toEqual([[[], ['child']], [['child'], []], [[], ['child']]])
  })
})
