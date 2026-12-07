import { PanelRightOpen } from 'lucide-react'
import { useApp } from '../store/appStore'
import { STATUS_META } from '../model/factory'
import { VIDEO_STATUSES } from '../model/types'
import { projectRootOf, sectionsOf, useVideoProjects } from '../youtube/project'
import { cx } from './ui'

/** Tabs of a video project, shown on the project board and on each of its sections. */
export function ProjectBar({ boardId }: { boardId: string }) {
  const boards = useApp((s) => s.boards)
  const root = projectRootOf(boards, boardId)
  const videos = useVideoProjects()
  if (!root) return null
  const v = videos.find((x) => x.data.boardId === root.id)
  const sections = sectionsOf(boards, root.id)
  const tabs = [{ id: root.id, title: 'Resumen' }, ...sections.map((s) => ({ id: s.id, title: s.title }))]
  // the tab of the section that contains the open board (sections can have sub-boards)
  let active = boardId
  for (let b = boards[boardId]; b && b.id !== root.id; b = boards[b.parentId ?? '']) active = b.id
  const m = v ? STATUS_META[v.data.status] : null
  const stage = v ? VIDEO_STATUSES.indexOf(v.data.status) : -1
  return (
    <div className="flex shrink-0 items-end gap-6 border-b border-rule bg-paper px-5 pt-2.5">
      <button onClick={() => void useApp.getState().openBoard(root.id)} className="min-w-0 shrink pb-2 text-left" title="Resumen del proyecto">
        <div className="meta">(Proyecto de vídeo)</div>
        <div className="display max-w-[280px] truncate text-[22px]">{root.title}</div>
      </button>
      <nav aria-label="Secciones del proyecto" className="scroll-thin flex min-w-0 flex-1 items-end gap-0.5 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => void useApp.getState().openBoard(t.id)}
            className={cx('h-10 shrink-0 border-b-2 px-3 text-[14.5px] whitespace-nowrap transition-colors', active === t.id ? 'border-ink font-semibold text-ink' : 'border-transparent text-ink-2 hover:text-ink')}
          >
            {t.title}
          </button>
        ))}
      </nav>
      {v && m && (
        <button
          onClick={() => useApp.setState({ projectDrawer: { elementId: v.id, boardId: v.boardId } })}
          className="mb-2 flex shrink-0 items-center gap-3 border border-rule px-3 py-1.5 text-left transition-colors hover:border-ink"
          title="Abrir la ficha del vídeo (fase, títulos, hooks, fecha…)"
        >
          <div>
            <div className="flex items-baseline gap-2 text-[13.5px]">
              <span className="font-semibold">{m.label}</span>
              <span className="meta">Fase {m.index}/08</span>
            </div>
            <div className="mt-1 flex w-36 gap-[2px]">
              {VIDEO_STATUSES.map((s, i) => (
                <span key={s} className="h-[5px] flex-1" style={{ background: i <= stage ? 'var(--ink)' : 'var(--rule)' }} />
              ))}
            </div>
          </div>
          <PanelRightOpen size={15} className="text-ink-3" />
        </button>
      )}
    </div>
  )
}
