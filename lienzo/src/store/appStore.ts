import { create } from 'zustand'
import type { AnyElement, AssetMeta, Board, BoardKind, Viewport } from '../model/types'
import { Repo } from '../db/repo'
import type { Platform } from '../db/platform'
import { makeBoard, makeElement } from '../model/factory'
import { newId } from '../lib/ids'
import { setBoardDeps, useBoard } from './boardStore'
import {
  buildArchive,
  collectSubtree,
  createBackup,
  importArchive,
  listBackups,
  readArchive,
  remapSnapshot,
  restoreArchive,
  assetRefs,
  type BackupInfo,
} from '../db/archive'

export type View =
  | { kind: 'home' }
  | { kind: 'board'; id: string }
  | { kind: 'folder'; id: string }
  | { kind: 'studio'; tab: 'projects' | 'pipeline' | 'calendar' }
  | { kind: 'trash' }
  | { kind: 'archive' }

export type Theme = 'light' | 'dark' | 'system'
export type Dialog = 'search' | 'templates' | 'settings' | 'shortcuts' | null

export interface Toast {
  id: string
  text: string
  kind: 'info' | 'error' | 'success'
}

interface State {
  ready: boolean
  fatal: string | null
  platform: Platform | null
  repo: Repo | null
  boards: Record<string, Board>
  view: View
  theme: Theme
  sidebarOpen: boolean
  dialog: Dialog
  templateTarget: { parentId: string | null; x?: number; y?: number; templateId?: string } | null
  projectDrawer: { elementId: string; boardId: string } | null
  /** Script element shown as a full document over the canvas (scripts on ordinary boards). */
  scriptOpen: string | null
  /** Boards with a document role (e.g. a project's script) shown as a canvas instead. */
  canvasMode: Record<string, boolean>
  toasts: Toast[]
  expanded: Record<string, boolean>
  revision: number // bumps when data outside the open board changes (studio views refresh)
}

interface Actions {
  init(platform: Platform): Promise<void>
  toast(text: string, kind?: Toast['kind']): void
  setTheme(t: Theme): void
  setSidebar(open: boolean): void
  setDialog(d: Dialog): void
  setExpanded(id: string, v: boolean): void
  navigate(v: View): Promise<void>
  openBoard(id: string): Promise<void>
  createBoard(opts: { title: string; parentId: string | null; kind?: BoardKind; card?: { x: number; y: number } | false; color?: string | null }): Promise<Board>
  updateBoard(id: string, patch: Partial<Board>): Promise<void>
  trashBoard(id: string): Promise<void>
  restoreBoard(id: string): Promise<void>
  purgeBoard(id: string): Promise<void>
  emptyTrash(): Promise<void>
  duplicateBoard(id: string, opts?: { parentId?: string | null; card?: boolean }): Promise<string | null>
  moveBoard(id: string, newParentId: string | null): Promise<void>
  saveViewport(boardId: string, v: Viewport): void
  addAsset(file: File | { name: string; type: string; bytes: Uint8Array }): Promise<AssetMeta>
  updateElementAnywhere(el: AnyElement): Promise<void>
  exportAll(): Promise<void>
  exportBoard(id: string): Promise<void>
  importFile(parentId: string | null): Promise<void>
  backupNow(reason?: 'manual' | 'auto'): Promise<string | null>
  listBackups(): Promise<BackupInfo[]>
  restoreBackup(source: { key: string } | { bytes: Uint8Array }): Promise<void>
  deleteBackup(key: string): Promise<void>
  downloadBackup(key: string): Promise<void>
  reloadBoards(): Promise<void>
  placeCard(parentId: string, boardId: string, pos?: { x: number; y: number }): Promise<void>
  bump(): void
}

export type AppState = State & Actions

let suppressCardEffects = false
const viewportTimers = new Map<string, ReturnType<typeof setTimeout>>()

const systemDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches

export const applyTheme = (t: Theme) => {
  if (typeof document === 'undefined') return
  const dark = t === 'dark' || (t === 'system' && systemDark())
  document.documentElement.classList.toggle('dark', dark)
}

export const isHiddenBoard = (boards: Record<string, Board>, id: string): boolean => {
  let b: Board | undefined = boards[id]
  const seen = new Set<string>()
  while (b && !seen.has(b.id)) {
    seen.add(b.id)
    if (b.trashedAt) return true
    b = b.parentId ? boards[b.parentId] : undefined
  }
  return false
}

export const breadcrumbOf = (boards: Record<string, Board>, id: string): Board[] => {
  const out: Board[] = []
  let b: Board | undefined = boards[id]
  const seen = new Set<string>()
  while (b && !seen.has(b.id)) {
    seen.add(b.id)
    out.unshift(b)
    b = b.parentId ? boards[b.parentId] : undefined
  }
  return out
}

export const useApp = create<State & Actions>()((set, get) => {
  const req = () => {
    const { repo, platform } = get()
    if (!repo || !platform) throw new Error('La base de datos no está lista.')
    return { repo, platform }
  }

  const putBoards = async (bs: Board[]) => {
    const { repo } = req()
    await repo.saveBoards(bs)
    set({ boards: { ...get().boards, ...Object.fromEntries(bs.map((b) => [b.id, b])) } })
  }

  /** Adds a board card element on a parent board (loaded or not). */
  const addCard = async (parentId: string, boardId: string, pos?: { x: number; y: number }) => {
    const board = useBoard.getState()
    if (board.boardId === parentId) {
      const zs = Object.values(board.elements).map((e) => e.z)
      const p = pos ?? { x: -board.viewport.x / board.viewport.zoom + 80, y: -board.viewport.y / board.viewport.zoom + 80 }
      const el = makeElement('board', parentId, p.x, p.y, { boardId }, { z: (zs.length ? Math.max(...zs) : 0) + 1 })
      board.apply({ elements: { [el.id]: el } }, { record: false })
      return el
    }
    const { repo } = req()
    const existing = await repo.loadBoardContent(parentId)
    const maxY = existing.elements.reduce((m, e) => Math.max(m, e.y + 200), 0)
    const el = makeElement('board', parentId, pos?.x ?? 40, pos?.y ?? (existing.elements.length ? maxY : 40), { boardId })
    await repo.applyChanges({ upsertElements: [el] })
    return el
  }

  /** Removes every board card pointing at boardId (used when trashing/moving from the sidebar). */
  const removeCards = async (boardId: string) => {
    const { repo } = req()
    const cards = (await repo.elementsOfType('board')).filter((e) => (e.data as { boardId: string }).boardId === boardId)
    const board = useBoard.getState()
    const loaded = cards.filter((c) => c.boardId === board.boardId)
    const others = cards.filter((c) => c.boardId !== board.boardId)
    if (loaded.length) {
      suppressCardEffects = true
      try {
        board.apply({ elements: Object.fromEntries(loaded.map((c) => [c.id, null])) }, { record: false })
      } finally {
        suppressCardEffects = false
      }
    }
    if (others.length) await repo.applyChanges({ deleteElements: others.map((c) => c.id) })
    // Undo entries referring to these cards would resurrect them inconsistently.
    if (loaded.length) useBoard.setState({ undoStack: [], redoStack: [] })
  }

  return {
    ready: false,
    fatal: null,
    platform: null,
    repo: null,
    boards: {},
    view: { kind: 'home' },
    theme: 'system',
    sidebarOpen: true,
    dialog: null,
    templateTarget: null,
    projectDrawer: null,
    scriptOpen: null,
    canvasMode: {},
    toasts: [],
    expanded: {},
    revision: 0,

    async init(platform) {
      try {
        const repo = new Repo(platform.driver)
        await repo.migrate()
        setBoardDeps({
          repo,
          onError: (e) => get().toast(`No se pudo guardar: ${e instanceof Error ? e.message : String(e)}`, 'error'),
          onBoardCardsChanged: (removed, restored) => {
            if (suppressCardEffects) return
            const now = Date.now()
            const bs = get().boards
            const changed: Board[] = []
            for (const id of removed) if (bs[id] && !bs[id].trashedAt) changed.push({ ...bs[id], trashedAt: now, updatedAt: now })
            for (const id of restored) if (bs[id]?.trashedAt) changed.push({ ...bs[id], trashedAt: null, updatedAt: now })
            if (changed.length) void putBoards(changed)
          },
        })
        const [boards, theme, sidebarOpen, expanded, lastView] = await Promise.all([
          repo.listBoards(),
          repo.getSetting<Theme>('theme', 'system'),
          repo.getSetting<boolean>('sidebarOpen', true),
          repo.getSetting<Record<string, boolean>>('expanded', {}),
          repo.getSetting<View>('lastView', { kind: 'home' }),
        ])
        applyTheme(theme)
        set({ platform, repo, boards: Object.fromEntries(boards.map((b) => [b.id, b])), theme, sidebarOpen, expanded, ready: true })
        const v = lastView.kind === 'board' || lastView.kind === 'folder' ? (get().boards[lastView.id] && !isHiddenBoard(get().boards, lastView.id) ? lastView : { kind: 'home' as const }) : lastView
        await get().navigate(v)
        // Daily automatic backup.
        const lastAuto = await repo.getSetting<number>('lastAutoBackup', 0)
        if (boards.length && Date.now() - lastAuto > 24 * 3600 * 1000) void get().backupNow('auto')
      } catch (e) {
        console.error(e)
        set({ fatal: e instanceof Error ? e.message : String(e) })
      }
    },

    toast(text, kind = 'info') {
      const t = { id: newId(), text, kind }
      set({ toasts: [...get().toasts, t] })
      setTimeout(() => set({ toasts: get().toasts.filter((x) => x.id !== t.id) }), kind === 'error' ? 7000 : 3200)
    },

    setTheme(theme) {
      applyTheme(theme)
      set({ theme })
      void get().repo?.setSetting('theme', theme)
    },

    setSidebar(open) {
      set({ sidebarOpen: open })
      void get().repo?.setSetting('sidebarOpen', open)
    },

    setDialog(dialog) {
      set({ dialog })
    },

    setExpanded(id, v) {
      const expanded = { ...get().expanded, [id]: v }
      set({ expanded })
      void get().repo?.setSetting('expanded', expanded)
    },

    async navigate(v) {
      const prev = get().view
      if (prev.kind === 'board' && (v.kind !== 'board' || v.id !== prev.id)) {
        const vp = useBoard.getState().viewport
        get().saveViewport(prev.id, vp)
        await useBoard.getState().unload()
      }
      set({ view: v, projectDrawer: null, scriptOpen: null })
      void get().repo?.setSetting('lastView', v)
      if (v.kind === 'board') {
        const b = get().boards[v.id]
        if (!b) return set({ view: { kind: 'home' } })
        const now = Date.now()
        await putBoards([{ ...b, openedAt: now }])
        if (useBoard.getState().boardId !== v.id) await useBoard.getState().load(v.id, b.viewport)
        // Expand ancestors in the sidebar.
        const crumbs = breadcrumbOf(get().boards, v.id)
        const expanded = { ...get().expanded }
        for (const c of crumbs.slice(0, -1)) expanded[c.id] = true
        set({ expanded })
      }
    },

    async openBoard(id) {
      const b = get().boards[id]
      if (!b) return
      await get().navigate(b.kind === 'folder' ? { kind: 'folder', id } : { kind: 'board', id })
    },

    async createBoard({ title, parentId, kind = 'board', card, color = null }) {
      const b = makeBoard(title, parentId, kind, { color })
      await putBoards([b])
      const parent = parentId ? get().boards[parentId] : null
      if (parent?.kind === 'board' && card !== false) await addCard(parent.id, b.id, card || undefined)
      if (parentId) get().setExpanded(parentId, true)
      get().bump()
      return b
    },

    async updateBoard(id, patch) {
      const b = get().boards[id]
      if (!b) return
      await putBoards([{ ...b, ...patch, updatedAt: Date.now() }])
    },

    async trashBoard(id) {
      const b = get().boards[id]
      if (!b) return
      await removeCards(id)
      await putBoards([{ ...b, trashedAt: Date.now() }])
      const v = get().view
      if ((v.kind === 'board' || v.kind === 'folder') && isHiddenBoard(get().boards, v.id))
        await get().navigate(b.parentId && !isHiddenBoard(get().boards, b.parentId) ? { kind: get().boards[b.parentId].kind === 'folder' ? 'folder' : 'board', id: b.parentId } : { kind: 'home' })
      get().bump()
      get().toast(`«${b.title || 'Sin título'}» movido a la papelera`)
    },

    async restoreBoard(id) {
      const b = get().boards[id]
      if (!b) return
      let parentId = b.parentId
      if (parentId && (!get().boards[parentId] || isHiddenBoard(get().boards, parentId))) parentId = null
      await putBoards([{ ...b, trashedAt: null, parentId }])
      if (parentId && get().boards[parentId].kind === 'board') await addCard(parentId, id)
      get().bump()
    },

    async purgeBoard(id) {
      const { repo } = req()
      const all = Object.values(get().boards)
      const ids = collectSubtree(all, [id]).map((b) => b.id)
      await removeCards(id)
      await repo.purgeBoards(ids)
      const boards = { ...get().boards }
      for (const i of ids) delete boards[i]
      set({ boards })
      get().bump()
    },

    async emptyTrash() {
      const trashed = Object.values(get().boards).filter((b) => b.trashedAt)
      for (const b of trashed) if (get().boards[b.id]) await get().purgeBoard(b.id)
    },

    async duplicateBoard(id, opts = {}) {
      const { repo, platform } = req()
      const src = get().boards[id]
      if (!src) return null
      await useBoard.getState().flush()
      const full = await repo.snapshot()
      const boards = collectSubtree(full.boards, [id]).filter((b) => !b.trashedAt)
      const ids = new Set(boards.map((b) => b.id))
      const elements = full.elements.filter((e) => ids.has(e.boardId))
      const used = new Set(elements.flatMap(assetRefs))
      const parentId = opts.parentId === undefined ? src.parentId : opts.parentId
      const { snapshot, rootIds, assetMap } = remapSnapshot(
        { boards, elements, connections: full.connections.filter((c) => ids.has(c.boardId)), assets: full.assets.filter((a) => used.has(a.id)) },
        [id],
        parentId,
      )
      for (const [oldId, newKey] of assetMap) {
        const bytes = await platform.assets.get(oldId)
        const meta = full.assets.find((a) => a.id === oldId)
        if (bytes) await platform.assets.put(newKey, bytes, meta?.mime ?? 'application/octet-stream')
      }
      const root = snapshot.boards.find((b) => b.id === rootIds[0])!
      root.title = opts.parentId === undefined ? `${src.title} (copia)` : src.title
      root.favorite = false
      await repo.insertAll(snapshot)
      set({ boards: { ...get().boards, ...Object.fromEntries(snapshot.boards.map((b) => [b.id, b])) } })
      const parent = parentId ? get().boards[parentId] : null
      if (parent?.kind === 'board' && opts.card !== false) {
        // Place the copy next to the original card when possible.
        const board = useBoard.getState()
        const orig = Object.values(board.boardId === parent.id ? board.elements : {}).find(
          (e) => e.type === 'board' && (e.data as { boardId: string }).boardId === id,
        )
        await addCard(parent.id, root.id, orig ? { x: orig.x + orig.w + 24, y: orig.y } : undefined)
      }
      get().bump()
      return root.id
    },

    async moveBoard(id, newParentId) {
      const b = get().boards[id]
      if (!b || b.parentId === newParentId || id === newParentId) return
      // Prevent cycles.
      if (newParentId && breadcrumbOf(get().boards, newParentId).some((x) => x.id === id)) {
        get().toast('No se puede mover un tablero dentro de sí mismo.', 'error')
        return
      }
      await removeCards(id)
      await putBoards([{ ...b, parentId: newParentId }])
      const parent = newParentId ? get().boards[newParentId] : null
      if (parent?.kind === 'board') await addCard(parent.id, id)
      get().bump()
    },

    saveViewport(boardId, v) {
      const t = viewportTimers.get(boardId)
      if (t) clearTimeout(t)
      viewportTimers.set(
        boardId,
        setTimeout(() => {
          viewportTimers.delete(boardId)
          const b = get().boards[boardId]
          if (b) void putBoards([{ ...b, viewport: v }])
        }, 600),
      )
    },

    async addAsset(file) {
      const { repo, platform } = req()
      const bytes = file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : file.bytes
      const ext = (file.name.match(/\.([a-z0-9]{1,8})$/i)?.[1] ?? 'bin').toLowerCase()
      const meta: AssetMeta = { id: `${newId()}.${ext}`, name: file.name, mime: file.type || 'application/octet-stream', size: bytes.byteLength, createdAt: Date.now() }
      await platform.assets.put(meta.id, bytes, meta.mime)
      await repo.addAssetMeta(meta)
      return meta
    },

    async updateElementAnywhere(el) {
      const board = useBoard.getState()
      const next = { ...el, updatedAt: Date.now() }
      if (board.boardId === el.boardId) board.apply({ elements: { [el.id]: next } })
      else await req().repo.applyChanges({ upsertElements: [next] })
      get().bump()
    },

    async exportAll() {
      const { repo, platform } = req()
      await useBoard.getState().flush()
      const bytes = await buildArchive(repo, platform.assets)
      const d = new Date().toISOString().slice(0, 10)
      if (await platform.saveFile(`lienzo-completo-${d}.lienzo`, bytes)) get().toast('Exportación completa guardada', 'success')
    },

    async exportBoard(id) {
      const { repo, platform } = req()
      await useBoard.getState().flush()
      const b = get().boards[id]
      const bytes = await buildArchive(repo, platform.assets, [id])
      const safe = (b?.title || 'tablero').replace(/[^\w\- áéíóúñÁÉÍÓÚÑ]/g, '').trim().replace(/\s+/g, '-')
      if (await platform.saveFile(`${safe}.lienzo`, bytes)) get().toast(`«${b?.title}» exportado`, 'success')
    },

    async importFile(parentId) {
      const { repo, platform } = req()
      const file = await platform.openFile(['.lienzo', '.zip'])
      if (!file) return
      try {
        const archive = readArchive(file.bytes)
        await useBoard.getState().flush()
        const roots = await importArchive(repo, platform.assets, archive, parentId)
        await get().reloadBoards()
        const parent = parentId ? get().boards[parentId] : null
        if (parent?.kind === 'board') for (const r of roots) await addCard(parent.id, r)
        get().bump()
        get().toast(`${roots.length} ${roots.length === 1 ? 'tablero importado' : 'tableros importados'}`, 'success')
      } catch (e) {
        get().toast(e instanceof Error ? e.message : 'No se pudo importar el archivo', 'error')
      }
    },

    async backupNow(reason = 'manual') {
      try {
        const { repo, platform } = req()
        await useBoard.getState().flush()
        const key = await createBackup(repo, platform.assets, platform.backups, reason)
        if (reason === 'auto') await repo.setSetting('lastAutoBackup', Date.now())
        else get().toast('Copia de seguridad creada', 'success')
        return key
      } catch (e) {
        get().toast(`Error al crear la copia: ${e instanceof Error ? e.message : e}`, 'error')
        return null
      }
    },

    async listBackups() {
      return listBackups(req().platform.backups)
    },

    async restoreBackup(source) {
      const { repo, platform } = req()
      const bytes = 'bytes' in source ? source.bytes : await platform.backups.get(source.key)
      if (!bytes) throw new Error('No se encontró la copia de seguridad.')
      const archive = readArchive(bytes) // validate before touching anything
      await useBoard.getState().flush()
      await createBackup(repo, platform.assets, platform.backups, 'pre-restore')
      await get().navigate({ kind: 'home' })
      await restoreArchive(repo, platform.assets, archive)
      await repo.driver.flush()
      await get().reloadBoards()
      get().bump()
      get().toast('Copia restaurada. Se guardó una copia previa por seguridad.', 'success')
    },

    async deleteBackup(key) {
      await req().platform.backups.delete(key)
    },

    async downloadBackup(key) {
      const { platform } = req()
      const bytes = await platform.backups.get(key)
      if (bytes) await platform.saveFile(key, bytes)
    },

    async reloadBoards() {
      const boards = await req().repo.listBoards()
      set({ boards: Object.fromEntries(boards.map((b) => [b.id, b])) })
    },

    async placeCard(parentId, boardId, pos) {
      await addCard(parentId, boardId, pos)
    },

    bump() {
      set({ revision: get().revision + 1 })
    },
  }
})
