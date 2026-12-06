import { center, rectEdgePoint, type Rect } from '../lib/geometry'
import type { Connection } from '../model/types'

export interface ConnGeom {
  a: { x: number; y: number }
  b: { x: number; y: number }
  ctrl: { x: number; y: number }
  mid: { x: number; y: number }
  path: string
  headEnd: string | null
  headStart: string | null
}

const head = (tip: { x: number; y: number }, from: { x: number; y: number }, size = 10) => {
  const dx = tip.x - from.x
  const dy = tip.y - from.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const bx = tip.x - ux * size
  const by = tip.y - uy * size
  const w = size * 0.5
  return `M${tip.x},${tip.y} L${bx - uy * w},${by + ux * w} L${bx + uy * w},${by - ux * w} Z`
}

const quad = (a: { x: number; y: number }, b: { x: number; y: number }, curve: number) => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  return { x: (a.x + b.x) / 2 + nx * curve * 2, y: (a.y + b.y) / 2 + ny * curve * 2 }
}

/** Geometry of a connection; null when an attached card is not visible (e.g. collapsed column). */
export function connectionGeometry(c: Pick<Connection, 'from' | 'to' | 'curve' | 'headStart' | 'headEnd'>, rects: Map<string, Rect>): ConnGeom | null {
  const ra = c.from.elementId ? rects.get(c.from.elementId) : null
  const rb = c.to.elementId ? rects.get(c.to.elementId) : null
  if ((c.from.elementId && !ra) || (c.to.elementId && !rb)) return null
  const ca = ra ? center(ra) : { x: c.from.x, y: c.from.y }
  const cb = rb ? center(rb) : { x: c.to.x, y: c.to.y }
  const ctrl0 = quad(ca, cb, c.curve)
  const aim = c.curve ? ctrl0 : null
  const a = ra ? rectEdgePoint(ra, (aim ?? cb).x, (aim ?? cb).y) : ca
  const b = rb ? rectEdgePoint(rb, (aim ?? ca).x, (aim ?? ca).y) : cb
  const ctrl = quad(a, b, c.curve)
  const mid = { x: 0.25 * a.x + 0.5 * ctrl.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * ctrl.y + 0.25 * b.y }
  return {
    a,
    b,
    ctrl,
    mid,
    path: `M${a.x},${a.y} Q${ctrl.x},${ctrl.y} ${b.x},${b.y}`,
    headEnd: c.headEnd === 'arrow' ? head(b, c.curve ? ctrl : a) : null,
    headStart: c.headStart === 'arrow' ? head(a, c.curve ? ctrl : b) : null,
  }
}
