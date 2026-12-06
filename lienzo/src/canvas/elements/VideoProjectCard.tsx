import { CalendarDays, ListChecks, PanelRightOpen } from 'lucide-react'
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
            icon: <span className="block h-2 w-2 rounded-full" style={{ background: STATUS_META[s].hex }} />,
            onSelect: () => onPick(s),
          })),
        )
      }}
      className="inline-flex h-6 items-center gap-1.5 rounded-full border border-rule px-2.5 font-mono text-[10px] tracking-[0.06em] text-ink uppercase transition-colors enabled:hover:border-ink"
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.hex }} />
      <span className="text-ink-3">{m.index}</span>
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
      {url ? (
        <div className="relative aspect-video w-full bg-paper-2">
          <img src={url} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
        </div>
      ) : (
        <div className="h-[3px] w-full" style={{ background: m.hex }} />
      )}
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <StatusPill status={d.status} onPick={(status) => updateData<'videoProject'>(el.id, { status })} />
          <button
            data-no-drag
            title="Abrir ficha del vídeo"
            onClick={() => useApp.setState({ projectDrawer: { elementId: el.id, boardId: el.boardId } })}
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-ink-3 hover:bg-ink/[0.06] hover:text-ink"
          >
            <PanelRightOpen size={14} />
          </button>
        </div>
        <div className="display mt-3 text-[26px] break-words">{d.title || <span className="text-ink-3">Vídeo sin título</span>}</div>
        {d.hooks[0] && <div className="mt-2 border-l-2 border-signal pl-2.5 text-[12px] leading-snug text-ink-2 italic">“{d.hooks[0]}”</div>}
        {/* Production stage ruler: 8 ticks, filled up to the current status */}
        <div className="mt-4 flex gap-[3px]">
          {VIDEO_STATUSES.map((s, i) => (
            <div key={s} className="h-[3px] flex-1 rounded-full" style={{ background: i <= stage ? m.hex : 'var(--rule)' }} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          {formatPublish(d.publishDate) && (
            <span className="meta inline-flex items-center gap-1">
              <CalendarDays size={11} /> {formatPublish(d.publishDate)}
            </span>
          )}
          {d.tasks.length > 0 && (
            <span className="meta inline-flex items-center gap-1">
              <ListChecks size={11} /> {done}/{d.tasks.length}
            </span>
          )}
          {d.altTitles.length > 0 && <span className="meta">{d.altTitles.length} títulos alt.</span>}
          {d.links.length > 0 && <span className="meta">{d.links.length} refs.</span>}
        </div>
      </div>
    </div>
  )
}
