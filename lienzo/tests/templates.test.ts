import { describe, expect, it } from 'vitest'
import { TEMPLATES } from '../src/templates/youtube'
import { TemplateBuilder } from '../src/templates/builder'
import { memoryRepo } from './helpers'

describe('templates', () => {
  for (const t of TEMPLATES) {
    it(`${t.name} builds a consistent structure`, async () => {
      const tb = new TemplateBuilder()
      const root = t.build(tb, null, t.name)
      const s = tb.snapshot()
      const boards = new Set(s.boards.map((b) => b.id))
      const els = new Map(s.elements.map((e) => [e.id, e]))
      expect(boards.has(root)).toBe(true)
      for (const b of s.boards) if (b.id !== root) expect(boards.has(b.parentId!)).toBe(true)
      for (const e of s.elements) {
        expect(boards.has(e.boardId)).toBe(true)
        if (e.parentId) expect(els.get(e.parentId)?.type).toBe('column')
        if (e.type === 'board') expect(boards.has((e.data as { boardId: string }).boardId)).toBe(true)
      }
      // every sub-board has exactly one card on its parent
      for (const b of s.boards.filter((x) => x.id !== root)) {
        const cards = s.elements.filter((e) => e.type === 'board' && (e.data as { boardId: string }).boardId === b.id)
        expect(cards).toHaveLength(1)
        expect(cards[0].boardId).toBe(b.parentId)
      }
      for (const c of s.connections) {
        expect(els.has(c.from.elementId!)).toBe(true)
        expect(els.has(c.to.elementId!)).toBe(true)
      }
      const { repo } = await memoryRepo()
      await repo.insertAll(s)
      expect((await repo.listBoards()).length).toBe(s.boards.length)
    })
  }
})
