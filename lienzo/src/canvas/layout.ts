import type { AnyElement } from '../model/types'
import type { Rect } from '../lib/geometry'

/** Column metrics: must match the CSS in ColumnCard. */
export const COLUMN = { header: 46, pad: 10, gap: 10, minBody: 64 }

export type Measured = Record<string, { w: number; h: number }>

const FALLBACK_H: Partial<Record<AnyElement['type'], number>> = {
  note: 72,
  heading: 60,
  divider: 32,
  board: 150,
  swatch: 150,
  image: 200,
}

export const heightOf = (el: AnyElement, measured: Measured): number =>
  el.h ?? measured[el.id]?.h ?? FALLBACK_H[el.type] ?? 96

export const childrenOf = (elements: Record<string, AnyElement>, columnId: string): AnyElement[] =>
  Object.values(elements)
    .filter((e) => e.parentId === columnId)
    .sort((a, b) => a.order - b.order)

let cache: { els: unknown; measured: unknown; rects: Map<string, Rect> } | null = null

/** World-space rectangles of every element, including ones stacked inside columns. */
export function computeRects(elements: Record<string, AnyElement>, measured: Measured): Map<string, Rect> {
  if (cache && cache.els === elements && cache.measured === measured) return cache.rects
  const rects = new Map<string, Rect>()
  const kids = new Map<string, AnyElement[]>()
  for (const e of Object.values(elements)) {
    if (e.parentId && elements[e.parentId]) {
      const list = kids.get(e.parentId) ?? []
      list.push(e)
      kids.set(e.parentId, list)
    }
  }
  for (const e of Object.values(elements)) {
    if (e.parentId && elements[e.parentId]) continue
    if (e.type === 'column') {
      const list = (kids.get(e.id) ?? []).sort((a, b) => a.order - b.order)
      const collapsed = (e.data as { collapsed: boolean }).collapsed
      let y = e.y + COLUMN.header + COLUMN.pad
      const cw = e.w - COLUMN.pad * 2
      for (const c of list) {
        const h = measured[c.id]?.h ?? FALLBACK_H[c.type] ?? 96
        if (!collapsed) rects.set(c.id, { x: e.x + COLUMN.pad, y, w: cw, h })
        y += h + COLUMN.gap
      }
      const bodyH = collapsed ? 0 : Math.max(COLUMN.minBody, y - (e.y + COLUMN.header + COLUMN.pad) - (list.length ? COLUMN.gap : 0)) + COLUMN.pad * 2
      rects.set(e.id, { x: e.x, y: e.y, w: e.w, h: measured[e.id]?.h ?? COLUMN.header + bodyH })
    } else {
      rects.set(e.id, { x: e.x, y: e.y, w: e.w, h: heightOf(e, measured) })
    }
  }
  cache = { els: elements, measured, rects }
  return rects
}
