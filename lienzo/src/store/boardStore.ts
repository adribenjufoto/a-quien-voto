import { create } from 'zustand'
import type { AnyElement, Connection, Viewport } from '../model/types'
import type { Repo } from '../db/repo'
import type { Guide } from '../lib/geometry'
import type { Measured } from '../canvas/layout'

/**
 * State of the board currently open on the canvas.
 *
 * Every mutation goes through `apply(patch)`: it captures the previous value of
 * each touched entity (for undo), marks it dirty (for autosave) and triggers
 * side effects (board cards ⇄ trashed child boards).
 */

export type Patch = {
  elements?: Record<string, AnyElement | null>
  connections?: Record<string, Connection | null>
}

interface Entry {
  els: Map<string, [AnyElement | null, AnyElement | null]>
  conns: Map<string, [Connection | null, Connection | null]>
  mergeKey?: string
  at: number
}

export interface DropTarget {
  columnId: string
  index: number
}

export interface ConnectDraft {
  fromId: string
  x: number
  y: number
  overId: string | null
}

export interface BoardDeps {
  repo: Repo | null
  /** Board cards were removed (true) or brought back (false) on the canvas. */
  onBoardCardsChanged?: (removedBoardIds: string[], restoredBoardIds: string[]) => void
  onError?: (e: unknown) => void
}

const deps: BoardDeps = { repo: null }
export const setBoardDeps = (d: Partial<BoardDeps>) => Object.assign(deps, d)

interface State {
  boardId: string | null
  loading: boolean
  elements: Record<string, AnyElement>
  connections: Record<string, Connection>
  measured: Measured
  viewport: Viewport
  selected: string[]
  selectedConn: string | null
  editingId: string | null
  undoStack: Entry[]
  redoStack: Entry[]
  // transient interaction state
  guides: Guide[]
  dropTarget: DropTarget | null
  connectDraft: ConnectDraft | null
  dragging: boolean
  saving: boolean
  lastSavedAt: number | null
}

interface Actions {
  load(boardId: string, viewport: Viewport | null): Promise<void>
  unload(): Promise<void>
  apply(patch: Patch, opts?: { record?: boolean; mergeKey?: string }): void
  beginGesture(): void
  endGesture(): void
  cancelGesture(): void
  undo(): void
  redo(): void
  setViewport(v: Viewport): void
  setMeasured(id: string, w: number, h: number): void
  select(ids: string[], additive?: boolean): void
  selectConnection(id: string | null): void
  setEditing(id: string | null): void
  set(partial: Partial<State>): void
  flush(): Promise<void>
}

export type BoardState = State & Actions

const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 }

// ---------- autosave bookkeeping (module scope: not part of React state) ----------
const dirtyEls = new Set<string>()
const dirtyConns = new Set<string>()
let saveTimer: ReturnType<typeof setTimeout> | null = null
let savePromise: Promise<void> = Promise.resolve()
let gesture: { els: Record<string, AnyElement>; conns: Record<string, Connection>; touchedEls: Set<string>; touchedConns: Set<string> } | null = null
let measuredQueue: Measured = {}
let measuredRaf = 0

const sameEntity = (a: unknown, b: unknown) => a === b

export const useBoard = create<BoardState>()((set, get) => {
  const scheduleSave = () => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => void get().flush(), 350)
  }

  /** Applies values without recording history. Returns previous values. */
  const applyRaw = (patch: Patch) => {
    const s = get()
    const els = { ...s.elements }
    const conns = { ...s.connections }
    const removedBoards: string[] = []
    const restoredBoards: string[] = []
    const prevEls = new Map<string, AnyElement | null>()
    const prevConns = new Map<string, Connection | null>()
    for (const [id, v] of Object.entries(patch.elements ?? {})) {
      const prev = els[id] ?? null
      prevEls.set(id, prev)
      if (v) {
        els[id] = v
        if (!prev && v.type === 'board') restoredBoards.push((v.data as { boardId: string }).boardId)
      } else {
        delete els[id]
        if (prev?.type === 'board') removedBoards.push((prev.data as { boardId: string }).boardId)
      }
      dirtyEls.add(id)
      gesture?.touchedEls.add(id)
    }
    for (const [id, v] of Object.entries(patch.connections ?? {})) {
      prevConns.set(id, conns[id] ?? null)
      if (v) conns[id] = v
      else delete conns[id]
      dirtyConns.add(id)
      gesture?.touchedConns.add(id)
    }
    // Connections attached to removed elements go away with them.
    for (const [id, v] of Object.entries(patch.elements ?? {})) {
      if (v) continue
      for (const c of Object.values(conns)) {
        if (c.from.elementId === id || c.to.elementId === id) {
          prevConns.set(c.id, prevConns.has(c.id) ? prevConns.get(c.id)! : c)
          delete conns[c.id]
          dirtyConns.add(c.id)
          gesture?.touchedConns.add(c.id)
        }
      }
    }
    // Children of removed columns are removed too.
    for (const [id, v] of Object.entries(patch.elements ?? {})) {
      if (v) continue
      for (const e of Object.values(els)) {
        if (e.parentId === id) {
          prevEls.set(e.id, e)
          delete els[e.id]
          dirtyEls.add(e.id)
          gesture?.touchedEls.add(e.id)
          if (e.type === 'board') removedBoards.push((e.data as { boardId: string }).boardId)
        }
      }
    }
    const selected = s.selected.filter((id) => els[id])
    set({ elements: els, connections: conns, selected, selectedConn: s.selectedConn && conns[s.selectedConn] ? s.selectedConn : null })
    if (removedBoards.length || restoredBoards.length) deps.onBoardCardsChanged?.(removedBoards, restoredBoards)
    scheduleSave()
    return { prevEls, prevConns }
  }

  const pushEntry = (entry: Entry) => {
    const s = get()
    const last = s.undoStack[s.undoStack.length - 1]
    if (entry.mergeKey && last?.mergeKey === entry.mergeKey && entry.at - last.at < 1500) {
      // Coalesce consecutive edits of the same field (typing) into one undo step.
      for (const [id, [, after]] of entry.els) {
        const prev = last.els.get(id)
        last.els.set(id, [prev ? prev[0] : entry.els.get(id)![0], after])
      }
      for (const [id, [, after]] of entry.conns) {
        const prev = last.conns.get(id)
        last.conns.set(id, [prev ? prev[0] : entry.conns.get(id)![0], after])
      }
      last.at = entry.at
      set({ redoStack: [] })
      return
    }
    const undoStack = [...s.undoStack, entry].slice(-300)
    set({ undoStack, redoStack: [] })
  }

  const applyEntry = (entry: Entry, dir: 'undo' | 'redo') => {
    const patch: Patch = { elements: {}, connections: {} }
    for (const [id, [before, after]] of entry.els) patch.elements![id] = dir === 'undo' ? before : after
    for (const [id, [before, after]] of entry.conns) patch.connections![id] = dir === 'undo' ? before : after
    applyRaw(patch)
    const ids = [...entry.els.keys()].filter((id) => get().elements[id] && !get().elements[id].parentId)
    set({ selected: ids, editingId: null })
  }

  return {
    boardId: null,
    loading: false,
    elements: {},
    connections: {},
    measured: {},
    viewport: DEFAULT_VIEWPORT,
    selected: [],
    selectedConn: null,
    editingId: null,
    undoStack: [],
    redoStack: [],
    guides: [],
    dropTarget: null,
    connectDraft: null,
    dragging: false,
    saving: false,
    lastSavedAt: null,

    async load(boardId, viewport) {
      await get().unload()
      set({ boardId, loading: true, elements: {}, connections: {}, selected: [], selectedConn: null, editingId: null, undoStack: [], redoStack: [], measured: {} })
      const content = deps.repo ? await deps.repo.loadBoardContent(boardId) : { elements: [], connections: [] }
      if (get().boardId !== boardId) return // navigated away meanwhile
      set({
        loading: false,
        elements: Object.fromEntries(content.elements.map((e) => [e.id, e])),
        connections: Object.fromEntries(content.connections.map((c) => [c.id, c])),
        viewport: viewport ?? DEFAULT_VIEWPORT,
      })
    },

    async unload() {
      await get().flush()
      set({ boardId: null })
    },

    apply(patch, opts = {}) {
      const record = opts.record ?? !gesture
      const { prevEls, prevConns } = applyRaw(patch)
      if (!record) return
      const s = get()
      const entry: Entry = { els: new Map(), conns: new Map(), mergeKey: opts.mergeKey, at: Date.now() }
      for (const [id, before] of prevEls) {
        const after = s.elements[id] ?? null
        if (!sameEntity(before, after)) entry.els.set(id, [before, after])
      }
      for (const [id, before] of prevConns) {
        const after = s.connections[id] ?? null
        if (!sameEntity(before, after)) entry.conns.set(id, [before, after])
      }
      if (entry.els.size || entry.conns.size) pushEntry(entry)
    },

    beginGesture() {
      const s = get()
      gesture = { els: s.elements, conns: s.connections, touchedEls: new Set(), touchedConns: new Set() }
    },

    endGesture() {
      if (!gesture) return
      const g = gesture
      gesture = null
      const s = get()
      const entry: Entry = { els: new Map(), conns: new Map(), at: Date.now() }
      for (const id of g.touchedEls) {
        const before = g.els[id] ?? null
        const after = s.elements[id] ?? null
        if (before !== after) entry.els.set(id, [before, after])
      }
      for (const id of g.touchedConns) {
        const before = g.conns[id] ?? null
        const after = s.connections[id] ?? null
        if (before !== after) entry.conns.set(id, [before, after])
      }
      if (entry.els.size || entry.conns.size) pushEntry(entry)
    },

    cancelGesture() {
      if (!gesture) return
      const g = gesture
      gesture = null
      const patch: Patch = { elements: {}, connections: {} }
      for (const id of g.touchedEls) patch.elements![id] = g.els[id] ?? null
      for (const id of g.touchedConns) patch.connections![id] = g.conns[id] ?? null
      applyRaw(patch)
    },

    undo() {
      const s = get()
      const entry = s.undoStack[s.undoStack.length - 1]
      if (!entry) return
      set({ undoStack: s.undoStack.slice(0, -1), redoStack: [...s.redoStack, entry] })
      applyEntry(entry, 'undo')
    },

    redo() {
      const s = get()
      const entry = s.redoStack[s.redoStack.length - 1]
      if (!entry) return
      set({ redoStack: s.redoStack.slice(0, -1), undoStack: [...s.undoStack, entry] })
      applyEntry(entry, 'redo')
    },

    setViewport(v) {
      set({ viewport: v })
    },

    setMeasured(id, w, h) {
      const cur = get().measured[id]
      if (cur && Math.abs(cur.w - w) < 0.5 && Math.abs(cur.h - h) < 0.5) return
      measuredQueue[id] = { w, h }
      if (measuredRaf) return
      const run = () => {
        measuredRaf = 0
        const q = measuredQueue
        measuredQueue = {}
        set({ measured: { ...get().measured, ...q } })
      }
      measuredRaf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(run) : (setTimeout(run, 0) as unknown as number)
    },

    select(ids, additive = false) {
      const s = get()
      // Expand to whole groups.
      const groups = new Set(ids.map((id) => s.elements[id]?.groupId).filter(Boolean))
      const expanded = groups.size
        ? [...new Set([...ids, ...Object.values(s.elements).filter((e) => e.groupId && groups.has(e.groupId)).map((e) => e.id)])]
        : ids
      if (additive) {
        const cur = new Set(s.selected)
        const allIn = expanded.every((id) => cur.has(id))
        for (const id of expanded) allIn ? cur.delete(id) : cur.add(id)
        set({ selected: [...cur], selectedConn: null })
      } else set({ selected: expanded, selectedConn: null })
      if (s.editingId && !expanded.includes(s.editingId)) set({ editingId: null })
    },

    selectConnection(id) {
      set({ selectedConn: id, selected: id ? [] : get().selected, editingId: null })
    },

    setEditing(id) {
      set({ editingId: id, selected: id ? [id] : get().selected })
    },

    set(partial) {
      set(partial)
    },

    async flush() {
      if (saveTimer) clearTimeout(saveTimer)
      saveTimer = null
      const run = async () => {
        if (!dirtyEls.size && !dirtyConns.size) return
        const s = get()
        const elIds = [...dirtyEls]
        const connIds = [...dirtyConns]
        dirtyEls.clear()
        dirtyConns.clear()
        if (!deps.repo) return
        set({ saving: true })
        try {
          await deps.repo.applyChanges({
            upsertElements: elIds.map((id) => s.elements[id]).filter(Boolean),
            deleteElements: elIds.filter((id) => !s.elements[id]),
            upsertConnections: connIds.map((id) => s.connections[id]).filter(Boolean),
            deleteConnections: connIds.filter((id) => !s.connections[id]),
          })
          await deps.repo.driver.flush()
          set({ saving: false, lastSavedAt: Date.now() })
        } catch (e) {
          // Keep them dirty so the next flush retries.
          elIds.forEach((id) => dirtyEls.add(id))
          connIds.forEach((id) => dirtyConns.add(id))
          set({ saving: false })
          deps.onError?.(e)
        }
      }
      savePromise = savePromise.then(run, run)
      return savePromise
    },
  }
})

export const hasPendingChanges = () => dirtyEls.size > 0 || dirtyConns.size > 0
