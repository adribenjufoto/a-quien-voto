import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useApp, isHiddenBoard } from '../store/appStore'
import { useBoard } from '../store/boardStore'
import { STATUS_META, makeElement } from '../model/factory'
import { VIDEO_STATUSES, type BoardElement, type VideoStatus } from '../model/types'
import { useAssetUrl } from '../lib/hooks'
import { Button, Empty, cx } from './ui'

type VP = BoardElement<'videoProject'>
const DRAG = 'application/x-lienzo-video'

function useVideoProjects() {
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

const update = async (v: VP, patch: Partial<VP['data']>) => {
  await useApp.getState().updateElementAnywhere({ ...v, data: { ...v.data, ...patch } })
}

/** Creates a new video project on the "Ideas" inbox board (created on demand). */
async function newIdea(patch: Partial<VP['data']> = {}) {
  const app = useApp.getState()
  let inbox = Object.values(app.boards).find((b) => b.title === 'Bandeja de vídeos' && !b.parentId && !b.trashedAt)
  if (!inbox) inbox = await app.createBoard({ title: 'Bandeja de vídeos', parentId: null, color: 'sand' })
  const existing = await app.repo!.loadBoardContent(inbox.id)
  const n = existing.elements.length
  const el = makeElement('videoProject', inbox.id, (n % 4) * 340, Math.floor(n / 4) * 320, { title: '', status: 'idea', ...patch })
  if (useBoard.getState().boardId === inbox.id) useBoard.getState().apply({ elements: { [el.id]: el } })
  else await app.repo!.applyChanges({ upsertElements: [el] })
  app.bump()
  useApp.setState({ projectDrawer: { elementId: el.id, boardId: inbox.id } })
}

export function StudioView({ tab }: { tab: 'pipeline' | 'calendar' }) {
  const items = useVideoProjects()
  const app = useApp.getState()
  const published = items.filter((v) => v.data.status === 'published').length
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-end justify-between gap-6 px-10 pt-10 pb-6">
        <div>
          <div className="meta">(Estudio YouTube) · {items.length} vídeos · {published} publicados</div>
          <h1 className="display mt-2 text-[64px] leading-[0.92]">{tab === 'pipeline' ? 'Producción' : 'Calendario editorial'}</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-none border border-rule p-0.5">
            {(['pipeline', 'calendar'] as const).map((t) => (
              <button key={t} onClick={() => void app.navigate({ kind: 'studio', tab: t })} className={cx('h-7 rounded-none px-3 text-[12px]', tab === t ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink')}>
                {t === 'pipeline' ? 'Pipeline' : 'Calendario'}
              </button>
            ))}
          </div>
          <Button variant="primary" onClick={() => void newIdea()}>
            <Plus size={14} /> Nueva idea
          </Button>
        </div>
      </div>
      {tab === 'pipeline' ? <Pipeline items={items} /> : <Calendar items={items} />}
    </div>
  )
}

function VideoChip({ v, compact }: { v: VP; compact?: boolean }) {
  const board = useApp((s) => s.boards[v.boardId])
  const { url } = useAssetUrl(compact ? null : v.data.thumbnailAssetId)
  const done = v.data.tasks.filter((t) => t.done).length
  return (
    <button
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG, v.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onClick={() => useApp.setState({ projectDrawer: { elementId: v.id, boardId: v.boardId } })}
      className={cx('fade-in block w-full overflow-hidden rounded-none bg-surface text-left shadow-card transition-all hover:-translate-y-px hover:shadow-lift', compact ? 'px-2 py-1.5' : '')}
    >
      {!compact && url && <img src={url} alt="" className="aspect-video w-full object-cover" />}
      <div className={compact ? '' : 'p-3'}>
        {compact ? (
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-none" style={{ background: STATUS_META[v.data.status].hex }} />
            <span className="truncate text-[11px] font-medium">{v.data.title || 'Sin título'}</span>
          </div>
        ) : (
          <>
            <div className="text-[14px] leading-snug font-semibold">{v.data.title || <span className="text-ink-3">Sin título</span>}</div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="meta truncate normal-case">{board?.title}</span>
              <span className="meta shrink-0">
                {v.data.publishDate ? new Date(`${v.data.publishDate}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : ''}
                {v.data.tasks.length ? ` · ${done}/${v.data.tasks.length}` : ''}
              </span>
            </div>
          </>
        )}
      </div>
    </button>
  )
}

function Pipeline({ items }: { items: VP[] }) {
  const [over, setOver] = useState<VideoStatus | null>(null)
  if (!items.length)
    return (
      <div className="px-10">
        <Empty title="Sin proyectos de vídeo todavía.">
          Crea una idea con «Nueva idea», añade un Proyecto de vídeo (tecla P) en cualquier tablero o usa la plantilla «Planificación de vídeo». Todos aparecen aquí, estén donde estén.
        </Empty>
      </div>
    )
  return (
    <div className="scroll-thin flex flex-1 gap-3 overflow-x-auto px-10 pb-8" data-scrollable>
      {VIDEO_STATUSES.map((s) => {
        const list = items.filter((v) => v.data.status === s).sort((a, b) => (a.data.publishDate ?? '9').localeCompare(b.data.publishDate ?? '9'))
        return (
          <div
            key={s}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes(DRAG)) return
              e.preventDefault()
              setOver(s)
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              setOver(null)
              const v = items.find((x) => x.id === e.dataTransfer.getData(DRAG))
              if (v && v.data.status !== s) void update(v, { status: s })
            }}
            className={cx('flex w-[250px] shrink-0 flex-col rounded-none border border-transparent transition-colors', over === s && 'border-signal bg-signal-soft')}
          >
            <div className="mb-3 border-t border-ink pt-2">
              <div className="flex items-center justify-between">
                <span className="meta flex items-center gap-1.5">
                  <span className="h-2 w-2" style={{ background: STATUS_META[s].hex }} />
                  F_{STATUS_META[s].index}
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <div className="display text-[24px]">{STATUS_META[s].label}</div>
                <span className="display bracket text-[18px] tabular-nums">{String(list.length).padStart(2, '0')}</span>
              </div>
            </div>
            <div className="scroll-thin flex-1 space-y-2 overflow-y-auto pb-4" data-scrollable>
              {list.map((v) => (
                <VideoChip key={v.id} v={v} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function Calendar({ items }: { items: VP[] }) {
  const [month, setMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [over, setOver] = useState<string | null>(null)
  const start = new Date(month)
  start.setDate(1 - ((month.getDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
  const today = iso(new Date())
  const byDay = new Map<string, VP[]>()
  for (const v of items) if (v.data.publishDate) byDay.set(v.data.publishDate, [...(byDay.get(v.data.publishDate) ?? []), v])
  const unscheduled = items.filter((v) => !v.data.publishDate && v.data.status !== 'published')
  const drop = (e: React.DragEvent, date: string | null) => {
    setOver(null)
    const v = items.find((x) => x.id === e.dataTransfer.getData(DRAG))
    if (v) void update(v, { publishDate: date })
  }
  const allow = (key: string) => (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes(DRAG)) return
    e.preventDefault()
    setOver(key)
  }
  return (
    <div className="flex min-h-0 flex-1 gap-6 px-10 pb-8">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mb-3 flex items-center gap-3">
          <button aria-label="Mes anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="flex h-7 w-7 items-center justify-center rounded-none text-ink-2 hover:bg-ink/[0.06]">
            <ChevronLeft size={15} />
          </button>
          <div className="display w-56 text-[28px] capitalize">{month.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}</div>
          <button aria-label="Mes siguiente" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="flex h-7 w-7 items-center justify-center rounded-none text-ink-2 hover:bg-ink/[0.06]">
            <ChevronRight size={15} />
          </button>
          <Button onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Hoy</Button>
        </div>
        <div className="grid grid-cols-7 border-t border-l border-rule">
          {['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((d) => (
            <div key={d} className="meta border-r border-b border-rule px-2 py-1.5">
              {d}
            </div>
          ))}
        </div>
        <div className="grid flex-1 grid-cols-7 grid-rows-6 border-l border-rule">
          {days.map((d) => {
            const key = iso(d)
            const inMonth = d.getMonth() === month.getMonth()
            const list = byDay.get(key) ?? []
            return (
              <div
                key={key}
                onDragOver={allow(key)}
                onDragLeave={() => setOver(null)}
                onDrop={(e) => drop(e, key)}
                onDoubleClick={() => void newIdea({ publishDate: key, status: 'scheduled' })}
                className={cx('group/day flex min-h-0 flex-col gap-1 overflow-hidden border-r border-b border-rule p-1.5', !inMonth && 'bg-paper-2/60', over === key && 'bg-signal-soft')}
              >
                <span className={cx('font-mono text-[11px]', key === today ? 'flex h-5 w-5 items-center justify-center rounded-none bg-signal text-white' : inMonth ? 'text-ink-2' : 'text-ink-3')}>{d.getDate()}</span>
                {list.map((v) => (
                  <VideoChip key={v.id} v={v} compact />
                ))}
              </div>
            )
          })}
        </div>
        <div className="meta mt-2">Arrastra vídeos a un día para programarlos · doble clic en un día para crear una idea con fecha</div>
      </div>
      <div
        onDragOver={allow('none')}
        onDragLeave={() => setOver(null)}
        onDrop={(e) => drop(e, null)}
        className={cx('flex w-[240px] shrink-0 flex-col rounded-none border border-transparent', over === 'none' && 'border-signal bg-signal-soft')}
      >
        <div className="mb-3 border-t-2 border-ink pt-2">
          <span className="meta">(Sin fecha) <span className="bracket">{unscheduled.length}</span></span>
        </div>
        <div className="scroll-thin flex-1 space-y-2 overflow-y-auto" data-scrollable>
          {unscheduled.map((v) => (
            <VideoChip key={v.id} v={v} />
          ))}
        </div>
      </div>
    </div>
  )
}
