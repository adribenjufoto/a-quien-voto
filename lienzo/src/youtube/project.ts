import { useEffect, useMemo, useState } from 'react'
import { useApp, isHiddenBoard } from '../store/appStore'
import { useBoard } from '../store/boardStore'
import { TEMPLATES, PROJECT_SECTIONS } from '../templates/youtube'
import { applyTemplate } from '../templates/apply'
import type { Board, BoardElement } from '../model/types'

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
async function videosFolder(): Promise<string> {
  const app = useApp.getState()
  const saved = await app.repo!.getSetting<string | null>('videosFolderId', null)
  const existing = saved ? app.boards[saved] : null
  if (existing && !existing.trashedAt) return existing.id
  const f = await app.createBoard({ title: 'Vídeos', parentId: null, kind: 'folder' })
  await app.repo!.setSetting('videosFolderId', f.id)
  return f.id
}

/** Creates a complete video project (ficha + sections) and returns its root board id. */
export async function createVideoProject(title: string): Promise<string> {
  const tpl = TEMPLATES.find((t) => t.id === 'video-plan')!
  const parent = await videosFolder()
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
