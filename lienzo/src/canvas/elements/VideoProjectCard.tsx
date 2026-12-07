import { ListChecks, PanelRightOpen } from 'lucide-react'
import { STATUS_META } from '../../model/factory'
import { VIDEO_STATUSES, type VideoStatus } from '../../model/types'
import { useAssetUrl } from '../../lib/hooks'
import { useApp } from '../../store/appStore'
import { updateData } from '../../store/actions'
import { useMenu } from '../../components/ContextMenu'
import type { CardProps } from './types'

export function StatusPill({ status, onPick }: { status: VideoStatus; onPick?: (s: VideoStatus) => void }) {
  const m = STATUS_META[status]
  return (
    <button
      data-no-drag
      disabled={!onPick}
      onClick={(e) => {
        if (!onPick) return
        const r = e.currentTarget.getBoundingClientRect()
        useMenu.getState().open(
          r.left,
          r.bottom + 4,
          VIDEO_STATUSES.map((s) => ({
            label: `${STATUS_META[s].index}  ${STATUS_META[s].label}`,
            icon: <span className="block h-2 w-2 rounded-none" style={{ background: STATUS_META[s].hex }} />,
            onSelect: () => onPick(s),
          })),
        )
      }}
      className="inline-flex h-7 items-center gap-2 rounded-none bg-ink px-3 text-[11.5px] font-medium text-paper transition-opacity enabled:hover:opacity-85"
    >
      <span className="h-2 w-2 rounded-none" style={{ background: m.hex }} />
      {m.label}
    </button>
  )
}

export const formatPublish = (d: string | null) =>
  d ? new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }) : null

export function VideoProjectCard({ el }: CardProps<'videoProject'>) {
  const d = el.data
  const { url } = useAssetUrl(d.thumbnailAssetId)
  const done = d.tasks.filter((t) => t.done).length
  const m = STATUS_META[d.status]
  const stage = VIDEO_STATUSES.indexOf(d.status)
  return (
    <div className="card relative overflow-hidden">
      <div className="flex items-center justify-between px-3.5 pt-3">
        <span className="meta">(Vídeo) · Fase {m.index}/08</span>
        <button
          data-no-drag
          title="Abrir ficha del vídeo"
          onClick={() => useApp.setState({ projectDrawer: { elementId: el.id, boardId: el.boardId } })}
          className="-mr-1.5 flex h-6 w-6 items-center justify-center rounded-none text-ink-3 hover:bg-ink/[0.06] hover:text-ink"
        >
          <PanelRightOpen size={14} />
        </button>
      </div>
      <div className="flex items-start justify-between gap-3 px-3.5 pt-2">
        <div className="display min-w-0 text-[26px] break-words">{d.title || <span className="text-ink-3">Vídeo sin título</span>}</div>
        <span className="display bracket shrink-0 text-[26px]">{m.index}</span>
      </div>
      {url && (
        <div className="relative mx-3.5 mt-3 aspect-video bg-paper-2">
          <img src={url} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
        </div>
      )}
      {d.hooks[0] && <div className="mx-3.5 mt-3 border-l border-ink pl-2.5 text-[12.5px] leading-snug font-medium tracking-[-0.01em] text-ink-2">“{d.hooks[0]}”</div>}
      {/* Production stage ruler: 8 ticks, filled up to the current status */}
      <div className="mx-3.5 mt-4 flex gap-[3px]">
        {VIDEO_STATUSES.map((s, i) => (
          <div key={s} className="h-[6px] flex-1 border border-ink/25" style={{ background: i <= stage ? 'var(--ink)' : 'transparent', borderColor: i <= stage ? 'var(--ink)' : undefined }} />
        ))}
      </div>
      <div className="mx-3.5 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {d.tasks.length > 0 && (
          <span className="meta inline-flex items-center gap-1">
            <ListChecks size={11} /> {done}/{d.tasks.length}
          </span>
        )}
        {d.altTitles.length > 0 && <span className="meta">{d.altTitles.length} títulos alt.</span>}
        {d.links.length > 0 && <span className="meta">{d.links.length} refs.</span>}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2 border-t border-rule px-3.5 py-2.5">
        <span className="text-[11px] leading-tight font-medium">
          <span className="block text-ink-3">Publicación</span>
          {formatPublish(d.publishDate) ?? 'Sin fecha'}
        </span>
        <StatusPill status={d.status} onPick={(status) => updateData<'videoProject'>(el.id, { status })} />
      </div>
    </div>
  )
}
