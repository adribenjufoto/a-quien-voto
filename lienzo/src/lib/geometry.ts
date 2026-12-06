export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const rectsIntersect = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

export const pointInRect = (px: number, py: number, r: Rect): boolean =>
  px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h

export const normalizeRect = (x1: number, y1: number, x2: number, y2: number): Rect => ({
  x: Math.min(x1, x2),
  y: Math.min(y1, y2),
  w: Math.abs(x2 - x1),
  h: Math.abs(y2 - y1),
})

export const unionRects = (rects: Rect[]): Rect | null => {
  if (!rects.length) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const r of rects) {
    minX = Math.min(minX, r.x)
    minY = Math.min(minY, r.y)
    maxX = Math.max(maxX, r.x + r.w)
    maxY = Math.max(maxY, r.y + r.h)
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

export const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })

/** Point where the segment from rect centre towards (tx,ty) leaves the rect. */
export const rectEdgePoint = (r: Rect, tx: number, ty: number, pad = 6) => {
  const c = center(r)
  const dx = tx - c.x
  const dy = ty - c.y
  if (dx === 0 && dy === 0) return c
  const hw = r.w / 2 + pad
  const hh = r.h / 2 + pad
  const sx = dx !== 0 ? hw / Math.abs(dx) : Infinity
  const sy = dy !== 0 ? hh / Math.abs(dy) : Infinity
  const s = Math.min(sx, sy)
  return { x: c.x + dx * s, y: c.y + dy * s }
}

export interface Guide {
  axis: 'x' | 'y'
  pos: number
  from: number
  to: number
}

/**
 * Smart alignment: given the moving rect and static rects, returns a snap delta
 * and guides to draw. Compares left/centre/right and top/middle/bottom.
 */
export const computeSnap = (moving: Rect, others: Rect[], threshold: number) => {
  const xs = [moving.x, moving.x + moving.w / 2, moving.x + moving.w]
  const ys = [moving.y, moving.y + moving.h / 2, moving.y + moving.h]
  let bestDx: number | null = null
  let bestDy: number | null = null
  for (const o of others) {
    const oxs = [o.x, o.x + o.w / 2, o.x + o.w]
    const oys = [o.y, o.y + o.h / 2, o.y + o.h]
    for (const a of xs)
      for (const b of oxs) {
        const d = b - a
        if (Math.abs(d) <= threshold && (bestDx === null || Math.abs(d) < Math.abs(bestDx))) bestDx = d
      }
    for (const a of ys)
      for (const b of oys) {
        const d = b - a
        if (Math.abs(d) <= threshold && (bestDy === null || Math.abs(d) < Math.abs(bestDy))) bestDy = d
      }
  }
  const dx = bestDx ?? 0
  const dy = bestDy ?? 0
  const snapped = { x: moving.x + dx, y: moving.y + dy, w: moving.w, h: moving.h }
  const guides: Guide[] = []
  const sxs = [snapped.x, snapped.x + snapped.w / 2, snapped.x + snapped.w]
  const sys = [snapped.y, snapped.y + snapped.h / 2, snapped.y + snapped.h]
  for (const o of others) {
    const oxs = [o.x, o.x + o.w / 2, o.x + o.w]
    const oys = [o.y, o.y + o.h / 2, o.y + o.h]
    if (bestDx !== null)
      for (const a of sxs)
        if (oxs.some((b) => Math.abs(b - a) < 0.5))
          guides.push({ axis: 'x', pos: a, from: Math.min(snapped.y, o.y), to: Math.max(snapped.y + snapped.h, o.y + o.h) })
    if (bestDy !== null)
      for (const a of sys)
        if (oys.some((b) => Math.abs(b - a) < 0.5))
          guides.push({ axis: 'y', pos: a, from: Math.min(snapped.x, o.x), to: Math.max(snapped.x + snapped.w, o.x + o.w) })
  }
  return { dx, dy, guides }
}
