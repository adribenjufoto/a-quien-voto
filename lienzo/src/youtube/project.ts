import { useEffect, useMemo, useState } from 'react'
import { useApp, isHiddenBoard } from '../store/appStore'
import { useBoard } from '../store/boardStore'
import { TEMPLATES, PROJECT_SECTIONS } from '../templates/youtube'
import { applyTemplate } from '../templates/apply'
import type { Board, BoardElement, VideoPriority } from '../model/types'

export type VP = BoardElement<'videoProject'>

/** The video-project root board that contains `boardId` (itself included), if any. */
export function projectRootOf(boards: Record<string, Board>, boardId: string | null): Board | null {
  let b = boardId ? boards[boardId] : undefined
  for (let guard = 0; b && guard < 64; guard++) {
    if (b.role === 'video') return b
    b = b.parentId ? boards[b.parentId] : undefined
  }
  return null
}

/** Section boards of a project, in production order (only the ones that still exist). */
export function sectionsOf(boards: Record<string, Board>, rootId: string): Board[] {
  const kids = Object.values(boards).filter((b) => b.parentId === rootId && !b.trashedAt && b.role)
  return PROJECT_SECTIONS.map((s) => kids.find((k) => k.role === s.role)).filter((b): b is Board => !!b)
}

/** Every video project card in the library (refreshes when data changes elsewhere). */
export function useVideoProjects() {
  const repo = useApp((s) => s.repo)
  const revision = useApp((s) => s.revision)
  const boards = useApp((s) => s.boards)
  const [items, setItems] = useState<VP[]>([])
  useEffect(() => {
    let alive = true
    void (async () => {
      await useBoard.getState().flush()
      const list = ((await repo?.elementsOfType('videoProject')) ?? []) as VP[]
      if (alive) setItems(list)
    })()
    return () => {
      alive = false
    }
  }, [repo, revision])
  return useMemo(() => items.filter((v) => boards[v.boardId] && !isHiddenBoard(boards, v.boardId)), [items, boards])
}

/** The folder where new video projects are created (made on demand, remembered by id). */
export async function videosFolder(): Promise<string> {
  const app = useApp.getState()
  const saved = await app.repo!.getSetting<string | null>('videosFolderId', null)
  const existing = saved ? app.boards[saved] : null
  if (existing && !existing.trashedAt) return existing.id
  const f = await app.createBoard({ title: 'Vídeos', parentId: null, kind: 'folder' })
  await app.repo!.setSetting('videosFolderId', f.id)
  return f.id
}

/** Creates a complete video project (ficha + sections) and returns its root board id. */
export async function createVideoProject(title: string, seriesId?: string | null): Promise<string> {
  const tpl = TEMPLATES.find((t) => t.id === 'video-plan')!
  const parent = seriesId ?? (await videosFolder())
  return applyTemplate(tpl, parent, title.trim() || 'Vídeo sin título')
}

/** Gives an existing video card (with no project yet) its own project with all the sections. */
export async function createSectionsFor(v: VP): Promise<string> {
  const tpl = TEMPLATES.find((t) => t.id === 'video-plan')!
  const id = await applyTemplate(tpl, v.boardId, v.data.title || 'Vídeo sin título', { x: v.x + v.w + 40, y: v.y }, { withoutProjectCard: true })
  const app = useApp.getState()
  const board = useBoard.getState()
  if (board.boardId === v.boardId && board.elements[v.id]) {
    const cur = board.elements[v.id] as VP
    board.apply({ elements: { [v.id]: { ...cur, data: { ...cur.data, boardId: id }, updatedAt: Date.now() } } })
  } else await app.updateElementAnywhere({ ...v, data: { ...v.data, boardId: id }, updatedAt: Date.now() })
  app.bump()
  return id
}

/** Priority scale for ideas: when to make them. `color` is an accent id (also used for the project board). */
export const PRIORITIES: { id: VideoPriority; label: string; hint: string; color: string; hex: string }[] = [
  { id: 'now', label: 'Ya', hint: 'La siguiente que hago', color: '#e5484d', hex: '#e5484d' },
  { id: 'soon', label: 'Pronto', hint: 'Este mes', color: '#f2884b', hex: '#f2884b' },
  { id: 'months', label: 'Próximos meses', hint: 'Corto-medio plazo', color: '#f2c230', hex: '#f2c230' },
  { id: 'later', label: 'Más adelante', hint: 'Este año', color: '#46a758', hex: '#46a758' },
  { id: 'someday', label: 'Algún día', hint: 'Largo plazo · banco de ideas', color: '#6cb8ec', hex: '#6cb8ec' },
]
export const priorityMeta = (p: VideoPriority | null | undefined) => PRIORITIES.find((x) => x.id === p) ?? null

/** Manual order (as dragged in the Studio); new, never-ordered ideas first, newest on top. */
export const byOrder = (a: VP, b: VP) => (a.data.order ?? -1) - (b.data.order ?? -1) || b.createdAt - a.createdAt

/** Writes several video cards at once (open board through `apply`, the rest in one batch). */
async function saveMany(list: VP[]) {
  const app = useApp.getState()
  const board = useBoard.getState()
  const now = Date.now()
  const here = list.filter((v) => board.boardId === v.boardId && board.elements[v.id])
  const away = list.filter((v) => !here.includes(v))
  if (here.length) board.apply({ elements: Object.fromEntries(here.map((v) => [v.id, { ...v, updatedAt: now }])) })
  if (away.length) await app.repo!.applyChanges({ upsertElements: away.map((v) => ({ ...v, updatedAt: now })) })
  app.bump()
}

/** Saves the Studio order; project boards follow it in the sidebar. */
export async function saveVideoOrder(ordered: VP[], positions?: string[]) {
  const app = useApp.getState()
  const pos = (v: VP, i: number) => (positions ? positions.indexOf(v.id) : i)
  const changed = ordered.map((v, i) => ({ v, i: pos(v, i) })).filter(({ v, i }) => v.data.order !== i)
  await saveMany(changed.map(({ v, i }) => ({ ...v, data: { ...v.data, order: i } })))
  for (const { v, i } of changed) {
    const root = v.data.boardId ? app.boards[v.data.boardId] : null
    if (root && root.sort !== i) await app.updateBoard(root.id, { sort: i })
  }
}

/** Sets an idea's priority; its project board takes the priority colour (seen in the sidebar). */
export async function setVideoPriority(v: VP, priority: VideoPriority | null) {
  const app = useApp.getState()
  await saveMany([{ ...v, data: { ...v.data, priority } }])
  const root = v.data.boardId ? app.boards[v.data.boardId] : null
  if (root) await app.updateBoard(root.id, { color: priorityMeta(priority)?.color ?? null })
}

// ── Series ────────────────────────────────────────────────────────────────────
// A series is a folder board with role 'series' inside «Vídeos»; its episodes are the
// video projects whose root board lives inside it. So the sidebar shows the same grouping.

/** Every series (not trashed). */
export const seriesList = (boards: Record<string, Board>) =>
  Object.values(boards).filter((b) => b.role === 'series' && !isHiddenBoard(boards, b.id))

/** The series a video belongs to, if any. */
export function seriesOf(boards: Record<string, Board>, v: VP): Board | null {
  const root = v.data.boardId ? boards[v.data.boardId] : null
  const parent = root?.parentId ? boards[root.parentId] : null
  return parent?.role === 'series' && !parent.trashedAt ? parent : null
}

/** Priority of a series (kept as its board colour). */
export const seriesPriority = (s: Board) => PRIORITIES.find((p) => p.color === s.color) ?? null

export async function createSeries(title: string): Promise<Board> {
  const app = useApp.getState()
  const parent = await videosFolder()
  const b = await app.createBoard({ title: title.trim() || 'Serie sin título', parentId: parent, kind: 'folder' })
  await app.updateBoard(b.id, { role: 'series', sort: -1 })
  app.bump()
  return useApp.getState().boards[b.id]
}

/** Puts a video in a series (or takes it out with `null`), creating its sections if needed. */
export async function moveToSeries(v: VP, seriesId: string | null, order?: number): Promise<VP> {
  const app = useApp.getState()
  let rootId = v.data.boardId && app.boards[v.data.boardId] && !app.boards[v.data.boardId].trashedAt ? v.data.boardId : null
  if (!rootId) rootId = await createSectionsFor(v)
  const target = seriesId ?? (await videosFolder())
  if (app.boards[rootId]?.parentId !== target) await app.moveBoard(rootId, target)
  const fresh = (await app.repo!.elementsOfType('videoProject')).find((e) => e.id === v.id) as VP | undefined
  const cur = fresh ?? v
  const next = { ...cur, data: { ...cur.data, boardId: rootId, order: order ?? cur.data.order } }
  await saveMany([next])
  if (order !== undefined) await useApp.getState().updateBoard(rootId, { sort: order })
  return next
}

export async function setSeriesPriority(s: Board, priority: VideoPriority | null) {
  await useApp.getState().updateBoard(s.id, { color: priorityMeta(priority)?.color ?? null })
  useApp.getState().bump()
}

/** Undoes a series: its videos go back to «Vídeos» and the empty series goes to the bin. */
export async function dissolveSeries(s: Board, episodes: VP[]) {
  for (const v of episodes) await moveToSeries(v, null)
  const app = useApp.getState()
  const left = Object.values(app.boards).some((b) => b.parentId === s.id && !b.trashedAt)
  if (!left) await app.trashBoard(s.id)
  else await app.moveBoard(s.id, s.parentId) // keep anything else the user put inside
  app.bump()
}

/** Saves the order of the top level of the Studio list (ideas and series mixed). */
export async function saveTopOrder(entries: ({ kind: 'idea'; v: VP } | { kind: 'series'; s: Board })[]) {
  const app = useApp.getState()
  await saveVideoOrder(entries.flatMap((e) => (e.kind === 'idea' ? [e.v] : [])), entries.map((e) => (e.kind === 'idea' ? e.v.id : e.s.id)))
  for (const [i, e] of entries.entries()) if (e.kind === 'series' && e.s.sort !== i) await app.updateBoard(e.s.id, { sort: i })
  app.bump()
}

/** Deletes an idea: its project (with every section) goes to the bin, recoverable from there. */
export async function deleteVideo(v: VP) {
  const app = useApp.getState()
  const rootId = v.data.boardId && app.boards[v.data.boardId] && !app.boards[v.data.boardId].trashedAt ? v.data.boardId : null
  // the card lives inside its own project: trashing the project takes it along
  const inside = rootId && (v.boardId === rootId || isDescendant(app.boards, v.boardId, rootId))
  if (rootId) await app.trashBoard(rootId)
  if (!inside) {
    const board = useBoard.getState()
    if (board.boardId === v.boardId && board.elements[v.id]) board.apply({ elements: { [v.id]: null } })
    else await app.repo!.applyChanges({ deleteElements: [v.id] })
  }
  app.bump()
}

function isDescendant(boards: Record<string, Board>, id: string, ancestor: string) {
  let b: Board | undefined = boards[id]
  for (let g = 0; b && g < 64; g++) {
    if (b.parentId === ancestor) return true
    b = b.parentId ? boards[b.parentId] : undefined
  }
  return false
}
