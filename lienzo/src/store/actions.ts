import { useBoard, type Patch } from './boardStore'
import { useApp } from './appStore'
import { makeConnection, makeElement } from '../model/factory'
import type { AnyElement, Connection, ElementDataMap, ElementType } from '../model/types'
import { newId } from '../lib/ids'
import { computeRects } from '../canvas/layout'
import { unionRects } from '../lib/geometry'
import { isUrl, textToHtml } from '../lib/text'
import { isPdf } from '../lib/pdf'
import { fetchYouTubeTitle, parseYouTubeId } from '../lib/youtube'

const B = () => useBoard.getState()

export const nextZ = () => {
  const zs = Object.values(B().elements).map((e) => e.z)
  return (zs.length ? Math.max(...zs) : 0) + 1
}

/** World coordinates of the visible centre of the canvas. */
export const viewportCenter = () => {
  const { viewport } = B()
  const el = document.querySelector('[data-canvas-root]') as HTMLElement | null
  const w = el?.clientWidth ?? 1200
  const h = el?.clientHeight ?? 800
  return { x: (w / 2 - viewport.x) / viewport.zoom, y: (h / 2 - viewport.y) / viewport.zoom }
}

/** Finds a free spot near (x,y) so new cards don't land exactly on top of each other. */
export const freeSpot = (x: number, y: number) => {
  const rects = [...computeRects(B().elements, B().measured).values()]
  let px = x
  let py = y
  for (let i = 0; i < 40; i++) {
    const hit = rects.some((r) => Math.abs(r.x - px) < 24 && Math.abs(r.y - py) < 24)
    if (!hit) break
    px += 28
    py += 28
  }
  return { x: px, y: py }
}

export function addElement<T extends ElementType>(
  type: T,
  pos?: { x: number; y: number },
  data: Partial<ElementDataMap[T]> = {},
  opts: { edit?: boolean; extra?: Partial<AnyElement>; center?: boolean } = {},
) {
  const s = B()
  if (!s.boardId) return null
  const c = pos ?? viewportCenter()
  const el = makeElement(type, s.boardId, c.x, c.y, data, { z: nextZ(), ...opts.extra })
  if (opts.center ?? !pos) {
    el.x = Math.round(c.x - el.w / 2)
    el.y = Math.round(c.y - 40)
    const p = freeSpot(el.x, el.y)
    el.x = p.x
    el.y = p.y
  }
  s.apply({ elements: { [el.id]: el } })
  s.select([el.id])
  if (opts.edit) s.setEditing(el.id)
  return el
}

export function updateElement(id: string, patch: Partial<AnyElement>, mergeKey?: string) {
  const el = B().elements[id]
  if (!el) return
  B().apply({ elements: { [id]: { ...el, ...patch, updatedAt: Date.now() } as AnyElement } }, { mergeKey })
}

export function updateData<T extends ElementType>(id: string, patch: Partial<ElementDataMap[T]>, mergeKey?: string) {
  const el = B().elements[id]
  if (!el) return
  B().apply(
    { elements: { [id]: { ...el, data: { ...(el.data as object), ...patch }, updatedAt: Date.now() } as unknown as AnyElement } },
    { mergeKey: mergeKey ? `${id}:${mergeKey}` : undefined },
  )
}

export function updateConnection(id: string, patch: Partial<Connection>, mergeKey?: string) {
  const c = B().connections[id]
  if (!c) return
  B().apply({ connections: { [id]: { ...c, ...patch, updatedAt: Date.now() } } }, { mergeKey })
}

export function deleteSelection() {
  const s = B()
  if (s.selectedConn) {
    s.apply({ connections: { [s.selectedConn]: null } })
    return
  }
  const ids = s.selected.filter((id) => !s.elements[id]?.locked)
  if (!ids.length) return
  s.apply({ elements: Object.fromEntries(ids.map((id) => [id, null])) })
  s.set({ selected: [], editingId: null })
}

// ---------------- clipboard ----------------
const CLIP_PREFIX = 'lienzo-clip:'
let memoryClip: { elements: AnyElement[]; connections: Connection[] } | null = null

const collectWithChildren = (ids: string[]) => {
  const s = B()
  const set = new Set(ids)
  for (const e of Object.values(s.elements)) if (e.parentId && set.has(e.parentId)) set.add(e.id)
  const elements = [...set].map((id) => s.elements[id]).filter(Boolean)
  const connections = Object.values(s.connections).filter(
    (c) => c.from.elementId && c.to.elementId && set.has(c.from.elementId) && set.has(c.to.elementId),
  )
  return { elements, connections }
}

export function copySelection(e?: ClipboardEvent) {
  const s = B()
  if (!s.selected.length) return false
  const clip = collectWithChildren(s.selected)
  // Elements in columns are copied as free cards at their visual position.
  const rects = computeRects(s.elements, s.measured)
  clip.elements = clip.elements.map((el) =>
    el.parentId && !s.selected.includes(el.parentId) ? { ...el, parentId: null, ...rects.get(el.id), h: el.h } : el,
  ) as AnyElement[]
  memoryClip = clip
  const text = CLIP_PREFIX + JSON.stringify(clip)
  if (e?.clipboardData) {
    e.clipboardData.setData('text/plain', text)
    e.preventDefault()
  } else void navigator.clipboard?.writeText(text).catch(() => {})
  return true
}

export function cutSelection(e?: ClipboardEvent) {
  if (copySelection(e)) deleteSelection()
}

/** Inserts clipboard content, re-identifying everything; board cards get their board duplicated. */
export async function pasteClip(clip: { elements: AnyElement[]; connections: Connection[] }, at?: { x: number; y: number }, offset = 24) {
  const s = B()
  if (!s.boardId || !clip.elements.length) return
  const idMap = new Map(clip.elements.map((e) => [e.id, newId()]))
  const groupMap = new Map<string, string>()
  const roots = clip.elements.filter((e) => !e.parentId || !idMap.has(e.parentId))
  const bounds = unionRects(roots.map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h ?? 80 })))!
  const dx = at ? at.x - bounds.x : offset
  const dy = at ? at.y - bounds.y : offset
  let z = nextZ()
  const out: AnyElement[] = []
  for (const e of clip.elements) {
    let data = structuredClone(e.data) as AnyElement['data']
    if (e.type === 'board') {
      const copy = await useApp.getState().duplicateBoard((data as { boardId: string }).boardId, { parentId: s.boardId, card: false })
      if (!copy) continue
      data = { boardId: copy }
    }
    const isRoot = !e.parentId || !idMap.has(e.parentId)
    let groupId = e.groupId
    if (groupId) {
      if (!groupMap.has(groupId)) groupMap.set(groupId, newId())
      groupId = groupMap.get(groupId)!
    }
    out.push({
      ...e,
      id: idMap.get(e.id)!,
      boardId: s.boardId,
      parentId: isRoot ? null : idMap.get(e.parentId!)!,
      x: isRoot ? Math.round(e.x + dx) : e.x,
      y: isRoot ? Math.round(e.y + dy) : e.y,
      z: isRoot ? z++ : e.z,
      groupId,
      data,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
  }
  const conns: Connection[] = clip.connections
    .filter((c) => idMap.has(c.from.elementId!) && idMap.has(c.to.elementId!))
    .map((c) => ({ ...c, id: newId(), boardId: s.boardId!, from: { ...c.from, elementId: idMap.get(c.from.elementId!)! }, to: { ...c.to, elementId: idMap.get(c.to.elementId!)! } }))
  const patch: Patch = {
    elements: Object.fromEntries(out.map((e) => [e.id, e])),
    connections: Object.fromEntries(conns.map((c) => [c.id, c])),
  }
  B().apply(patch)
  B().select(out.filter((e) => !e.parentId).map((e) => e.id))
}

export function duplicateSelection() {
  const s = B()
  if (!s.selected.length) return
  const clip = collectWithChildren(s.selected)
  const rects = computeRects(s.elements, s.measured)
  clip.elements = clip.elements.map((el) => (el.parentId && !s.selected.includes(el.parentId) ? { ...el, parentId: null, x: rects.get(el.id)!.x + 280, y: rects.get(el.id)!.y } : el)) as AnyElement[]
  void pasteClip(clip)
}

/** Handles a paste of external content (images, URLs, text) or internal clips. */
export async function pasteFromEvent(e: ClipboardEvent) {
  const s = B()
  if (!s.boardId) return
  const dt = e.clipboardData
  if (!dt) return
  const files = [...dt.files]
  if (files.length) {
    e.preventDefault()
    await addFiles(files, viewportCenter())
    return
  }
  const text = dt.getData('text/plain')
  if (!text) return
  e.preventDefault()
  if (text.startsWith(CLIP_PREFIX)) {
    try {
      await pasteClip(JSON.parse(text.slice(CLIP_PREFIX.length)))
    } catch {
      if (memoryClip) await pasteClip(memoryClip)
    }
    return
  }
  await addTextContent(text, undefined)
}

export async function addTextContent(text: string, pos?: { x: number; y: number }) {
  const t = text.trim()
  if (isUrl(t)) {
    const vid = parseYouTubeId(t)
    if (vid) {
      const el = addElement('youtube', pos, { url: t, videoId: vid, title: '' })
      if (el) void fetchYouTubeTitle(vid).then((title) => title && B().elements[el.id] && !(B().elements[el.id].data as { title: string }).title && updateData(el.id, { title }))
      return
    }
    addElement('link', pos, { url: t, title: '' })
    return
  }
  addElement('note', pos, { html: textToHtml(t) })
}

const readImageSize = (file: File) =>
  new Promise<{ w: number; h: number } | null>((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      resolve({ w: img.naturalWidth, h: img.naturalHeight })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      resolve(null)
      URL.revokeObjectURL(url)
    }
    img.src = url
  })

/** Adds a card at the end of a column / mosaic. */
export function addToColumn<T extends ElementType>(columnId: string, type: T, data: Partial<ElementDataMap[T]> = {}, opts: { edit?: boolean; extra?: Partial<AnyElement> } = {}) {
  const s = B()
  const col = s.elements[columnId]
  if (!col) return null
  const order = Object.values(s.elements).filter((e) => e.parentId === columnId).reduce((m, e) => Math.max(m, e.order + 1), 0)
  return addElement(type, { x: col.x, y: col.y }, data, { center: false, edit: opts.edit, extra: { ...opts.extra, parentId: columnId, order } })
}

/**
 * Adds files as cards. Several files on the open canvas are laid out as a small mosaic
 * (shortest lane first, using each image's real proportions); with `columnId` they go
 * into that column / mosaic.
 */
export async function addFiles(files: File[], pos: { x: number; y: number }, opts: { columnId?: string } = {}) {
  const app = useApp.getState()
  const LANE = 260
  const GAP = 20
  const lanesN = files.length > 2 ? Math.min(4, Math.ceil(files.length / 2)) : files.length
  const lanes = new Array<number>(Math.max(1, lanesN)).fill(pos.y)
  const ids: string[] = []
  for (const f of files) {
    try {
      const meta = await app.addAsset(f)
      let k = 0
      for (let i = 1; i < lanes.length; i++) if (lanes[i] < lanes[k]) k = i
      const at = { x: pos.x + k * (LANE + GAP), y: lanes[k] }
      const add = <T extends ElementType>(type: T, data: Partial<ElementDataMap[T]>, w?: number) =>
        opts.columnId ? addToColumn(opts.columnId, type, data) : addElement(type, at, data, { extra: w ? { w } : {}, center: false })
      let el: AnyElement | null
      let h = 120
      if (f.type.startsWith('image/')) {
        const size = await readImageSize(f)
        const w = files.length > 1 ? LANE : size ? Math.round(Math.min(420, Math.max(160, size.w / 2))) : 300
        h = size ? (w * size.h) / size.w : w
        el = add('image', { assetId: meta.id, caption: '', naturalW: size?.w, naturalH: size?.h }, w)
      } else if (f.type.startsWith('video/')) {
        el = add('video', { assetId: meta.id, caption: f.name }, files.length > 1 ? LANE : undefined)
        h = 200
      } else if (isPdf(f.name, f.type)) {
        el = add('file', { assetId: meta.id, name: f.name, size: f.size, mime: 'application/pdf', page: 1 }, files.length > 1 ? LANE : 340)
        h = 480
      } else {
        el = add('file', { assetId: meta.id, name: f.name, size: f.size, mime: f.type }, files.length > 1 ? LANE : undefined)
        h = 80
      }
      if (el) {
        ids.push(el.id)
        lanes[k] += h + GAP
      }
    } catch (err) {
      app.toast(`No se pudo añadir «${f.name}»: ${err instanceof Error ? err.message : err}`, 'error')
    }
  }
  if (ids.length) B().select(ids)
}

// ---------------- arrangement ----------------
export function selectAll() {
  const s = B()
  s.set({ selected: Object.values(s.elements).filter((e) => !e.parentId).map((e) => e.id), selectedConn: null })
}

export function groupSelection() {
  const s = B()
  const ids = s.selected.filter((id) => !s.elements[id]?.parentId)
  if (ids.length < 2) return
  const g = newId()
  s.apply({ elements: Object.fromEntries(ids.map((id) => [id, { ...s.elements[id], groupId: g }])) })
}

export function ungroupSelection() {
  const s = B()
  const ids = s.selected.filter((id) => s.elements[id]?.groupId)
  if (!ids.length) return
  s.apply({ elements: Object.fromEntries(ids.map((id) => [id, { ...s.elements[id], groupId: null }])) })
}

export function bringToFront() {
  const s = B()
  let z = nextZ()
  const ids = [...s.selected].sort((a, b) => s.elements[a].z - s.elements[b].z)
  s.apply({ elements: Object.fromEntries(ids.map((id) => [id, { ...s.elements[id], z: z++ }])) })
}

export function sendToBack() {
  const s = B()
  const zs = Object.values(s.elements).map((e) => e.z)
  let z = (zs.length ? Math.min(...zs) : 0) - s.selected.length
  const ids = [...s.selected].sort((a, b) => s.elements[a].z - s.elements[b].z)
  s.apply({ elements: Object.fromEntries(ids.map((id) => [id, { ...s.elements[id], z: z++ }])) })
}

export function toggleLock() {
  const s = B()
  const ids = s.selected
  if (!ids.length) return
  const lock = !ids.every((id) => s.elements[id].locked)
  s.apply({ elements: Object.fromEntries(ids.map((id) => [id, { ...s.elements[id], locked: lock }])) })
}

export function setColor(color: string | null) {
  const s = B()
  if (s.selectedConn) return updateConnection(s.selectedConn, { color })
  s.apply({ elements: Object.fromEntries(s.selected.map((id) => [id, { ...s.elements[id], color }])) })
}

export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom' | 'hdist' | 'vdist' | 'tidy'

export function align(mode: AlignMode) {
  const s = B()
  const ids = s.selected.filter((id) => !s.elements[id]?.parentId && !s.elements[id]?.locked)
  if (ids.length < 2) return
  const rects = computeRects(s.elements, s.measured)
  const items = ids.map((id) => ({ id, r: rects.get(id)! })).filter((i) => i.r)
  const u = unionRects(items.map((i) => i.r))!
  const pos: Record<string, { x: number; y: number }> = {}
  if (mode === 'hdist' || mode === 'vdist') {
    const horiz = mode === 'hdist'
    const sorted = [...items].sort((a, b) => (horiz ? a.r.x - b.r.x : a.r.y - b.r.y))
    const total = sorted.reduce((m, i) => m + (horiz ? i.r.w : i.r.h), 0)
    const gap = ((horiz ? u.w : u.h) - total) / (sorted.length - 1)
    let cur = horiz ? u.x : u.y
    for (const i of sorted) {
      pos[i.id] = horiz ? { x: cur, y: i.r.y } : { x: i.r.x, y: cur }
      cur += (horiz ? i.r.w : i.r.h) + gap
    }
  } else if (mode === 'tidy') {
    // Arrange as a neat grid (row-major, preserving rough reading order).
    const sorted = [...items].sort((a, b) => a.r.y - b.r.y || a.r.x - b.r.x)
    const cols = Math.ceil(Math.sqrt(sorted.length))
    const colW = Math.max(...sorted.map((i) => i.r.w)) + 24
    let y = u.y
    for (let row = 0; row * cols < sorted.length; row++) {
      const line = sorted.slice(row * cols, row * cols + cols)
      line.forEach((i, c) => (pos[i.id] = { x: u.x + c * colW, y }))
      y += Math.max(...line.map((i) => i.r.h)) + 24
    }
  } else {
    for (const { id, r } of items) {
      const p = { x: r.x, y: r.y }
      if (mode === 'left') p.x = u.x
      if (mode === 'right') p.x = u.x + u.w - r.w
      if (mode === 'hcenter') p.x = u.x + u.w / 2 - r.w / 2
      if (mode === 'top') p.y = u.y
      if (mode === 'bottom') p.y = u.y + u.h - r.h
      if (mode === 'vcenter') p.y = u.y + u.h / 2 - r.h / 2
      pos[id] = p
    }
  }
  s.apply({ elements: Object.fromEntries(Object.entries(pos).map(([id, p]) => [id, { ...s.elements[id], x: Math.round(p.x), y: Math.round(p.y) }])) })
}

export function nudge(dx: number, dy: number) {
  const s = B()
  const ids = s.selected.filter((id) => !s.elements[id]?.parentId && !s.elements[id]?.locked)
  if (!ids.length) return
  s.apply({ elements: Object.fromEntries(ids.map((id) => [id, { ...s.elements[id], x: s.elements[id].x + dx, y: s.elements[id].y + dy }])) }, { mergeKey: 'nudge' })
}

export function connect(fromId: string, to: { elementId: string | null; x: number; y: number }) {
  const s = B()
  if (!s.boardId || fromId === to.elementId) return
  const c = makeConnection(s.boardId, { elementId: fromId, x: 0, y: 0 }, to)
  s.apply({ connections: { [c.id]: c } })
  s.selectConnection(c.id)
}

export function addFreeLine() {
  const s = B()
  if (!s.boardId) return
  const c0 = viewportCenter()
  const c = makeConnection(s.boardId, { elementId: null, x: c0.x - 100, y: c0.y }, { elementId: null, x: c0.x + 100, y: c0.y })
  s.apply({ connections: { [c.id]: c } })
  s.selectConnection(c.id)
}

// ---------------- viewport helpers ----------------
export function zoomTo(zoom: number, anchor?: { sx: number; sy: number }) {
  const s = B()
  const el = document.querySelector('[data-canvas-root]') as HTMLElement | null
  const sx = anchor?.sx ?? (el?.clientWidth ?? 1200) / 2
  const sy = anchor?.sy ?? (el?.clientHeight ?? 800) / 2
  const z = Math.min(4, Math.max(0.1, zoom))
  const v = s.viewport
  const wx = (sx - v.x) / v.zoom
  const wy = (sy - v.y) / v.zoom
  s.setViewport({ zoom: z, x: sx - wx * z, y: sy - wy * z })
}

export function zoomToFit(ids?: string[]) {
  const s = B()
  const rects = computeRects(s.elements, s.measured)
  const list = ids?.length ? ids.map((id) => rects.get(id)).filter((r): r is NonNullable<typeof r> => !!r) : [...rects.values()]
  const u = unionRects(list)
  const el = document.querySelector('[data-canvas-root]') as HTMLElement | null
  const W = el?.clientWidth ?? 1200
  const H = el?.clientHeight ?? 800
  if (!u) return s.setViewport({ x: W / 2, y: H / 3, zoom: 1 })
  const pad = 80
  const zoom = Math.min(1.5, Math.max(0.1, Math.min((W - pad * 2) / Math.max(u.w, 1), (H - pad * 2) / Math.max(u.h, 1))))
  s.setViewport({ zoom, x: W / 2 - (u.x + u.w / 2) * zoom, y: H / 2 - (u.y + u.h / 2) * zoom })
}

export function focusElement(id: string) {
  const s = B()
  const r = computeRects(s.elements, s.measured).get(id)
  if (!r) return
  const el = document.querySelector('[data-canvas-root]') as HTMLElement | null
  const W = el?.clientWidth ?? 1200
  const H = el?.clientHeight ?? 800
  const zoom = Math.max(s.viewport.zoom, 0.8)
  s.setViewport({ zoom, x: W / 2 - (r.x + r.w / 2) * zoom, y: H / 2 - (r.y + r.h / 2) * zoom })
  s.select([id])
}
