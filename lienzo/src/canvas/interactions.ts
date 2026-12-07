import type React from 'react'
import { useBoard } from '../store/boardStore'
import { connect, nextZ, updateConnection } from '../store/actions'
import { computeRects, isMasonry } from './layout'
import { computeSnap, normalizeRect, rectsIntersect, unionRects, type Rect } from '../lib/geometry'
import type { AnyElement, Endpoint } from '../model/types'

const B = () => useBoard.getState()

export const canvasEl = () => document.querySelector('[data-canvas-root]') as HTMLElement | null

export const toWorld = (clientX: number, clientY: number) => {
  const r = canvasEl()?.getBoundingClientRect() ?? { left: 0, top: 0 }
  const v = B().viewport
  return { x: (clientX - r.left - v.x) / v.zoom, y: (clientY - r.top - v.y) / v.zoom }
}

const isInteractiveTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement && !!t.closest('input, textarea, select, button, a, [contenteditable="true"], [data-no-drag]')

/** Runs a pointer-drag session on window; returns nothing. */
function track(
  e: { clientX: number; clientY: number; pointerId?: number },
  onMove: (ev: PointerEvent, started: boolean) => void,
  onUp: (ev: PointerEvent, started: boolean) => void,
  threshold = 3,
) {
  const sx = e.clientX
  const sy = e.clientY
  let started = threshold === 0
  const move = (ev: PointerEvent) => {
    if (!started && Math.hypot(ev.clientX - sx, ev.clientY - sy) < threshold) return
    const first = !started
    started = true
    onMove(ev, !first)
  }
  const up = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('keydown', key, true)
    onUp(ev, started)
  }
  const key = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.stopPropagation()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', key, true)
      B().cancelGesture()
      B().set({ dragging: false, guides: [], dropTarget: null, connectDraft: null })
    }
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('keydown', key, true)
}

const elementUnder = (clientX: number, clientY: number, exclude: Set<string>) => {
  const stack = document.elementsFromPoint(clientX, clientY)
  for (const node of stack) {
    const host = (node as HTMLElement).closest?.('[data-el-id]') as HTMLElement | null
    const id = host?.dataset.elId
    if (id && !exclude.has(id)) return id
  }
  return null
}

// ---------------------------------------------------------------- element drag
export function startElementDrag(e: React.PointerEvent, id: string) {
  if (e.button !== 0) return
  const s = B()
  const el = s.elements[id]
  if (!el) return
  e.stopPropagation()
  if (s.editingId === id && isInteractiveTarget(e.target)) return
  const additive = e.shiftKey || e.metaKey || e.ctrlKey
  const wasSelected = s.selected.includes(id)
  if (additive) {
    s.select([id], true)
    return
  }
  if (!wasSelected) s.select([id])
  if (s.editingId && s.editingId !== id) s.setEditing(null)
  if (isInteractiveTarget(e.target)) return

  const start = toWorld(e.clientX, e.clientY)
  let origin = new Map<string, { x: number; y: number }>()
  let originRects: Rect[] = []
  let statics: Rect[] = []
  let movingIds: string[] = []
  let hasColumn = false

  const begin = () => {
    const st = B()
    const selected = st.selected.filter((sid) => st.elements[sid] && !st.elements[sid].locked)
    const selSet = new Set(selected)
    movingIds = selected.filter((sid) => {
      const p = st.elements[sid].parentId
      return !(p && selSet.has(p))
    })
    if (!movingIds.length) return false
    st.beginGesture()
    // Detach cards that live inside columns: they become free cards at their visual position.
    const rects = computeRects(st.elements, st.measured)
    const detach: Record<string, AnyElement> = {}
    let z = nextZ()
    for (const mid of movingIds) {
      const m = st.elements[mid]
      if (m.parentId) {
        const r = rects.get(mid)
        if (r) detach[mid] = { ...m, parentId: null, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), z: z++ }
      }
    }
    if (Object.keys(detach).length) st.apply({ elements: detach })
    const now = B()
    const rects2 = computeRects(now.elements, now.measured)
    origin = new Map(movingIds.map((mid) => [mid, { x: now.elements[mid].x, y: now.elements[mid].y }]))
    originRects = movingIds.map((mid) => rects2.get(mid)!).filter(Boolean)
    hasColumn = movingIds.some((mid) => now.elements[mid].type === 'column')
    const vp = now.viewport
    const cv = canvasEl()
    const view: Rect = { x: -vp.x / vp.zoom - 400, y: -vp.y / vp.zoom - 400, w: (cv?.clientWidth ?? 1600) / vp.zoom + 800, h: (cv?.clientHeight ?? 1000) / vp.zoom + 800 }
    const moving = new Set(movingIds)
    statics = []
    for (const [rid, r] of rects2) {
      const re = now.elements[rid]
      if (!re || moving.has(rid) || re.parentId) continue
      if (rectsIntersect(r, view)) statics.push(r)
      if (statics.length > 400) break
    }
    now.set({ dragging: true, editingId: null })
    return true
  }

  let active = false
  track(
    e,
    (ev, started) => {
      if (!started) active = begin()
      if (!active) return
      const st = B()
      const w = toWorld(ev.clientX, ev.clientY)
      let dx = w.x - start.x
      let dy = w.y - start.y
      let guides = st.guides
      const u = unionRects(originRects)
      if (u && !ev.altKey) {
        const snap = computeSnap({ ...u, x: u.x + dx, y: u.y + dy }, statics, 6 / st.viewport.zoom)
        dx += snap.dx
        dy += snap.dy
        guides = snap.guides
      } else guides = []
      const patch: Record<string, AnyElement> = {}
      for (const [mid, o] of origin) {
        const m = st.elements[mid]
        if (m) patch[mid] = { ...m, x: Math.round(o.x + dx), y: Math.round(o.y + dy) }
      }
      st.apply({ elements: patch })
      // Column drop target under the pointer.
      let dropTarget = null
      if (!hasColumn) {
        const now = B()
        const rects = computeRects(now.elements, now.measured)
        const moving = new Set(movingIds)
        const cols = Object.values(now.elements)
          .filter((c) => c.type === 'column' && !c.parentId && !moving.has(c.id) && !(c.data as { collapsed: boolean }).collapsed)
          .sort((a, b) => b.z - a.z)
        for (const c of cols) {
          const r = rects.get(c.id)
          if (r && w.x >= r.x && w.x <= r.x + r.w && w.y >= r.y && w.y <= r.y + r.h) {
            const kids = Object.values(now.elements)
              .filter((k) => k.parentId === c.id && !moving.has(k.id))
              .sort((a, b) => a.order - b.order)
            let index = kids.length
            if (isMasonry(c)) {
              // nearest card; before it if the pointer is on its upper half
              let best = Infinity
              kids.forEach((k, i) => {
                const kr = rects.get(k.id)
                if (!kr) return
                const d = Math.hypot(w.x - (kr.x + kr.w / 2), w.y - (kr.y + kr.h / 2))
                if (d < best) {
                  best = d
                  index = w.y < kr.y + kr.h / 2 ? i : i + 1
                }
              })
            } else
              for (let i = 0; i < kids.length; i++) {
                const kr = rects.get(kids[i].id)
                if (kr && w.y < kr.y + kr.h / 2) {
                  index = i
                  break
                }
              }
            dropTarget = { columnId: c.id, index }
            guides = []
            break
          }
        }
      }
      st.set({ guides, dropTarget })
    },
    (_ev, started) => {
      const st = B()
      if (!started || !active) {
        // Plain click on an already selected element of a multi-selection: narrow to it.
        if (wasSelected && st.selected.length > 1 && !st.elements[id]?.groupId) st.select([id])
        return
      }
      const dt = st.dropTarget
      if (dt) {
        const moving = new Set(movingIds)
        const kids = Object.values(st.elements)
          .filter((k) => k.parentId === dt.columnId && !moving.has(k.id))
          .sort((a, b) => a.order - b.order)
        const incoming = movingIds.map((mid) => st.elements[mid]).sort((a, b) => a.y - b.y || a.x - b.x)
        const ordered = [...kids.slice(0, dt.index), ...incoming, ...kids.slice(dt.index)]
        const patch: Record<string, AnyElement> = {}
        ordered.forEach((k, i) => {
          if (k.parentId !== dt.columnId || k.order !== i || moving.has(k.id)) patch[k.id] = { ...k, parentId: dt.columnId, order: i, groupId: null }
        })
        st.apply({ elements: patch })
      }
      st.endGesture()
      st.set({ dragging: false, guides: [], dropTarget: null })
    },
  )
}

// ---------------------------------------------------------------- resize
export function startResize(e: React.PointerEvent, id: string) {
  e.stopPropagation()
  e.preventDefault()
  const s = B()
  const el = s.elements[id]
  if (!el) return
  const startW = el.w
  const start = toWorld(e.clientX, e.clientY)
  s.beginGesture()
  s.set({ dragging: true })
  track(
    e,
    (ev) => {
      const st = B()
      const cur = st.elements[id]
      if (!cur) return
      const w = toWorld(ev.clientX, ev.clientY)
      const min = cur.type === 'swatch' || cur.type === 'board' ? 110 : 140
      st.apply({ elements: { [id]: { ...cur, w: Math.max(min, Math.round(startW + (w.x - start.x))) } } })
    },
    () => {
      B().endGesture()
      B().set({ dragging: false })
    },
    0,
  )
}

// ---------------------------------------------------------------- connect
export function startConnect(e: React.PointerEvent, fromId: string) {
  e.stopPropagation()
  e.preventDefault()
  const s = B()
  const p = toWorld(e.clientX, e.clientY)
  s.set({ connectDraft: { fromId, x: p.x, y: p.y, overId: null } })
  track(
    e,
    (ev) => {
      const w = toWorld(ev.clientX, ev.clientY)
      const over = elementUnder(ev.clientX, ev.clientY, new Set([fromId]))
      B().set({ connectDraft: { fromId, x: w.x, y: w.y, overId: over } })
    },
    (ev, started) => {
      B().set({ connectDraft: null })
      if (!started) return
      const w = toWorld(ev.clientX, ev.clientY)
      const over = elementUnder(ev.clientX, ev.clientY, new Set([fromId]))
      connect(fromId, over ? { elementId: over, x: 0, y: 0 } : { elementId: null, x: Math.round(w.x), y: Math.round(w.y) })
    },
    0,
  )
}

/** Drag one end of an existing connection; dropping on a card attaches it. */
export function startEndpointDrag(e: React.PointerEvent, connId: string, end: 'from' | 'to') {
  e.stopPropagation()
  e.preventDefault()
  const s = B()
  s.beginGesture()
  track(
    e,
    (ev) => {
      const st = B()
      const c = st.connections[connId]
      if (!c) return
      const w = toWorld(ev.clientX, ev.clientY)
      const ep: Endpoint = { elementId: null, x: Math.round(w.x), y: Math.round(w.y) }
      st.apply({ connections: { [connId]: { ...c, [end]: ep } } })
    },
    (ev, started) => {
      const st = B()
      const c = st.connections[connId]
      if (started && c) {
        const other = end === 'from' ? c.to.elementId : c.from.elementId
        const over = elementUnder(ev.clientX, ev.clientY, new Set(other ? [other] : []))
        if (over) st.apply({ connections: { [connId]: { ...c, [end]: { elementId: over, x: 0, y: 0 } } } })
      }
      st.endGesture()
    },
    2,
  )
}

/** Drag the midpoint handle to bend a connection. */
export function startCurveDrag(e: React.PointerEvent, connId: string, a: { x: number; y: number }, b: { x: number; y: number }) {
  e.stopPropagation()
  e.preventDefault()
  B().beginGesture()
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  track(
    e,
    (ev) => {
      const w = toWorld(ev.clientX, ev.clientY)
      let curve = (w.x - mx) * nx + (w.y - my) * ny
      if (Math.abs(curve) < 8) curve = 0
      const c = B().connections[connId]
      if (c) B().apply({ connections: { [connId]: { ...c, curve: Math.round(curve) } } })
    },
    () => B().endGesture(),
    0,
  )
}

// ---------------------------------------------------------------- canvas background
export function startMarquee(e: React.PointerEvent, setBox: (r: Rect | null) => void) {
  const s = B()
  const additive = e.shiftKey || e.metaKey || e.ctrlKey
  const base = additive ? s.selected : []
  if (!additive) s.set({ selected: [], selectedConn: null, editingId: null })
  const start = toWorld(e.clientX, e.clientY)
  track(
    e,
    (ev) => {
      const w = toWorld(ev.clientX, ev.clientY)
      const box = normalizeRect(start.x, start.y, w.x, w.y)
      setBox(box)
      const st = B()
      const rects = computeRects(st.elements, st.measured)
      const hit: string[] = []
      for (const [id, r] of rects) if (!st.elements[id]?.parentId && rectsIntersect(r, box)) hit.push(id)
      const ids = [...new Set([...base, ...hit])]
      if (ids.length !== st.selected.length || ids.some((id, i) => st.selected[i] !== id)) st.select(ids)
    },
    () => setBox(null),
  )
}

export function startPan(e: { clientX: number; clientY: number }, setCursor?: (grabbing: boolean) => void) {
  const v0 = B().viewport
  const sx = e.clientX
  const sy = e.clientY
  setCursor?.(true)
  track(
    e,
    (ev) => B().setViewport({ ...v0, x: v0.x + ev.clientX - sx, y: v0.y + ev.clientY - sy }),
    () => setCursor?.(false),
    0,
  )
}

export const updateConnectionLabel = (id: string, label: string) => updateConnection(id, { label }, `label:${id}`)
