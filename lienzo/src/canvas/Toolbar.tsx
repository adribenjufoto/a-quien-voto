import { LayoutTemplate } from 'lucide-react'
import { CREATE_ITEMS } from './toolbarItems'
import { useApp } from '../store/appStore'
import { useBoard } from '../store/boardStore'
import { cx } from '../components/ui'

export const DRAG_TYPE = 'application/x-lienzo-create'

/** Slim vertical palette of element types: click to add at centre, or drag onto the canvas. */
export function Toolbar() {
  const groups = ['basic', 'structure', 'media', 'youtube'] as const
  return (
    <div className="absolute top-1/2 left-3 z-20 panel flex -translate-y-1/2 flex-col rounded-2xl p-1 shadow-lift" onPointerDown={(e) => e.stopPropagation()}>
      {groups.map((g, gi) => (
        <div key={g} className={cx('flex flex-col gap-0.5', gi > 0 && 'mt-1 border-t border-current/15 pt-1')}>
          {CREATE_ITEMS.filter((c) => c.group === g).map((c) => (
            <button
              key={c.id}
              draggable={c.id !== 'line'}
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG_TYPE, c.id)
                e.dataTransfer.effectAllowed = 'copy'
              }}
              onClick={() => c.create()}
              className="group/tb relative flex h-9 w-9 items-center justify-center rounded-xl opacity-70 transition hover:bg-current/10 hover:opacity-100"
              aria-label={c.label}
            >
              <c.icon size={17} strokeWidth={1.6} />
              <span className="pointer-events-none absolute left-full ml-2.5 flex items-center gap-2 rounded-none bg-surface px-2 py-1 text-[13.5px] whitespace-nowrap text-ink opacity-0 shadow-pop transition-opacity delay-300 group-hover/tb:opacity-100">
                {c.label}
                {c.key && <span className="font-sans tabular-nums text-[11.5px] opacity-60">{c.key.toUpperCase()}</span>}
              </span>
            </button>
          ))}
        </div>
      ))}
      <div className="mt-1 border-t border-current/15 pt-1">
        <button
          onClick={() => {
            const s = useBoard.getState()
            useApp.setState({ dialog: 'templates', templateTarget: { parentId: s.boardId } })
          }}
          className="group/tb relative flex h-9 w-9 items-center justify-center rounded-xl opacity-70 transition hover:bg-current/10 hover:opacity-100"
          aria-label="Plantillas"
        >
          <LayoutTemplate size={17} strokeWidth={1.6} />
          <span className="pointer-events-none absolute left-full ml-2.5 rounded-none bg-surface px-2 py-1 text-[13.5px] whitespace-nowrap text-ink opacity-0 shadow-pop transition-opacity delay-300 group-hover/tb:opacity-100">Plantillas</span>
        </button>
      </div>
    </div>
  )
}
