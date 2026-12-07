import { makeBoard, makeConnection, makeElement } from '../model/factory'
import type { AnyElement, Board, BoardRole, Connection, ElementDataMap, ElementType } from '../model/types'
import type { Snapshot } from '../db/repo'

/** Small DSL used by templates to describe boards, cards, columns and arrows. */
export class TemplateBuilder {
  boards: Board[] = []
  elements: AnyElement[] = []
  connections: Connection[] = []
  private z = 1

  board(title: string, parentId: string | null, color: string | null = null, role: BoardRole | null = null) {
    const b = makeBoard(title, parentId, 'board', { color, role })
    this.boards.push(b)
    return b.id
  }

  el<T extends ElementType>(boardId: string, type: T, x: number, y: number, data: Partial<ElementDataMap[T]> = {}, extra: Partial<AnyElement> = {}) {
    const e = makeElement(type, boardId, x, y, data, { z: this.z++, ...extra })
    this.elements.push(e)
    return e
  }

  note(boardId: string, x: number, y: number, html: string, extra: Partial<AnyElement> = {}) {
    return this.el(boardId, 'note', x, y, { html }, extra)
  }

  heading(boardId: string, x: number, y: number, text: string, level: 1 | 2 | 3 = 1, w = 640) {
    return this.el(boardId, 'heading', x, y, { text, level }, { w })
  }

  todo(boardId: string, x: number, y: number, title: string, items: string[], extra: Partial<AnyElement> = {}) {
    return this.el(boardId, 'todo', x, y, { title, items: items.map((text, i) => ({ id: `t${i}${Math.random().toString(36).slice(2, 8)}`, text, done: false })) }, extra)
  }

  /** A column with stacked children (each child: [type, data, extra?]). */
  column(boardId: string, x: number, y: number, title: string, children: [ElementType, Record<string, unknown>, Partial<AnyElement>?][] = [], extra: Partial<AnyElement> = {}) {
    const col = this.el(boardId, 'column', x, y, { title }, extra)
    children.forEach(([type, data, ex], i) => {
      this.el(boardId, type, 0, 0, data as Partial<ElementDataMap[typeof type]>, { parentId: col.id, order: i, ...ex })
    })
    return col
  }

  /** A Pinterest-style mosaic (a column laid out as masonry lanes). */
  mosaic(boardId: string, x: number, y: number, title: string, w = 760) {
    return this.el(boardId, 'column', x, y, { title, layout: 'masonry' }, { w })
  }

  /** A child board plus its card on the parent canvas. */
  subBoard(parentId: string, x: number, y: number, title: string, color: string | null = null) {
    const id = this.board(title, parentId, color)
    this.el(parentId, 'board', x, y, { boardId: id })
    return id
  }

  arrow(boardId: string, from: AnyElement, to: AnyElement, label = '', extra: Partial<Connection> = {}) {
    const c = makeConnection(boardId, { elementId: from.id, x: 0, y: 0 }, { elementId: to.id, x: 0, y: 0 }, { label, ...extra })
    this.connections.push(c)
    return c
  }

  setRole(boardId: string, role: BoardRole) {
    const b = this.boards.find((x) => x.id === boardId)
    if (b) b.role = role
  }

  snapshot(): Snapshot {
    return { boards: this.boards, elements: this.elements, connections: this.connections, assets: [] }
  }
}

export const p = (...lines: string[]) => lines.map((l) => (l.startsWith('<') ? l : `<p>${l}</p>`)).join('')
export const ul = (...items: string[]) => `<ul>${items.map((i) => `<li><p>${i}</p></li>`).join('')}</ul>`
export const h = (level: 1 | 2 | 3, t: string) => `<h${level}>${t}</h${level}>`
