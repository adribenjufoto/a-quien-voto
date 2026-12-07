import { useMemo, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, LayoutDashboard, Plus } from 'lucide-react'
import { useApp } from '../store/appStore'
import { STATUS_META } from '../model/factory'
import { VIDEO_STATUSES, type VideoStatus } from '../model/types'
import { useAssetUrl } from '../lib/hooks'
import { Button, Empty, Modal, cx } from './ui'
import { createSectionsFor, createVideoProject, sectionsOf, useVideoProjects, type VP } from '../youtube/project'

const DRAG = 'application/x-lienzo-video'

const update = async (v: VP, patch: Partial<VP['data']>) => {
  await useApp.getState().updateElementAnywhere({ ...v, data: { ...v.data, ...patch } })
}

/** Opens a video: its project if it has one, otherwise its sheet. */
const openVideo = (v: VP) => {
  const boards = useApp.getState().boards
  const ws = v.data.boardId && boards[v.data.boardId] && !boards[v.data.boardId].trashedAt ? v.data.boardId : null
  if (ws) void useApp.getState().openBoard(ws)
  else useApp.setState({ projectDrawer: { elementId: v.id, boardId: v.boardId } })
}

/** "New idea" dialog: every idea becomes a project with its own sections. */
function NewIdeaDialog({ open, onClose, preset }: { open: boolean; onClose: () => void; preset: Partial<VP['data']> | null }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const create = async () => {
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      const root = await createVideoProject(title)
      const app = useApp.getState()
      if (preset) {
        const content = await app.repo!.loadBoardContent(root)
        const v = content.elements.find((e) => e.type === 'videoProject') as VP | undefined
        if (v) await update(v, preset)
        app.bump()
      } else await app.openBoard(root)
      setTitle('')
      onClose()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Nueva idea de vídeo" label="Nueva idea de vídeo" width={520}>
      <div className="px-6 pt-5 pb-6">
        <label className="meta">(Nombre del vídeo)</label>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void create()}
          placeholder="Por ejemplo: Lucha canaria en Suiza"
          className="field mt-1 text-[22px] font-semibold tracking-[-0.02em]"
        />
        <p className="mt-4 text-[15.5px] leading-relaxed text-ink-2">
          Se crea un proyecto con su ficha y siete secciones: <strong>Idea, Investigación, Guion, Storyboard, Grabación, Edición y Miniatura</strong>. Storyboard y Miniatura incluyen su moodboard.
          {preset?.publishDate && <> Fecha de publicación: {new Date(`${preset.publishDate}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}.</>}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!title.trim() || busy} onClick={() => void create()}>
            <Plus size={14} /> Crear proyecto
          </Button>
        </div>
      </div>
    </Modal>
  )
}

type Tab = 'projects' | 'pipeline' | 'calendar'
const TAB_LABEL: Record<Tab, string> = { projects: 'Proyectos', pipeline: 'Por fase', calendar: 'Calendario' }
const TAB_TITLE: Record<Tab, string> = { projects: 'Vídeos', pipeline: 'Por fase', calendar: 'Calendario editorial' }

export function StudioView({ tab }: { tab: Tab }) {
  const items = useVideoProjects()
  const app = useApp.getState()
  const [idea, setIdea] = useState<Partial<VP['data']> | null | false>(false)
  const published = items.filter((v) => v.data.status === 'published').length
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-end justify-between gap-6 px-10 pt-10 pb-6">
        <div>
          <div className="meta">(Estudio YouTube) · {items.length} vídeos · {published} publicados</div>
          <h1 className="display mt-2 text-[64px] leading-[0.92]">{TAB_TITLE[tab]}</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-none border border-rule p-0.5">
            {(['projects', 'pipeline', 'calendar'] as const).map((t) => (
              <button key={t} onClick={() => void app.navigate({ kind: 'studio', tab: t })} className={cx('h-8 rounded-none px-3.5 text-[15.5px]', tab === t ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink')}>
                {TAB_LABEL[t]}
              </button>
            ))}
          </div>
          <Button variant="primary" onClick={() => setIdea(null)}>
            <Plus size={14} /> Nueva idea
          </Button>
        </div>
      </div>
      {tab === 'projects' ? <Projects items={items} onNew={() => setIdea(null)} /> : tab === 'pipeline' ? <Pipeline items={items} /> : <Calendar items={items} onNewOn={(date) => setIdea({ publishDate: date, status: 'scheduled' })} />}
      <NewIdeaDialog open={idea !== false} preset={idea || null} onClose={() => setIdea(false)} />
    </div>
  )
}

/** One row per video: what it is, where it is (phase ruler) and a door to each section. */
function Projects({ items, onNew }: { items: VP[]; onNew: () => void }) {
  const boards = useApp((s) => s.boards)
  const sorted = useMemo(() => [...items].sort((a, b) => VIDEO_STATUSES.indexOf(a.data.status) - VIDEO_STATUSES.indexOf(b.data.status) || b.updatedAt - a.updatedAt), [items])
  if (!items.length)
    return (
      <div className="px-10">
        <Empty title="Aún no hay vídeos.">
          Pulsa «Nueva idea», ponle nombre y tendrás un proyecto con todas sus secciones: idea, investigación, guion, storyboard, grabación, edición y miniatura.
        </Empty>
        <Button variant="primary" className="mt-2" onClick={onNew}>
          <Plus size={14} /> Nueva idea
        </Button>
      </div>
    )
  return (
    <div className="scroll-thin flex-1 overflow-y-auto px-10 pb-10" data-scrollable>
      <p className="mb-6 max-w-2xl text-[15.5px] leading-relaxed text-ink-2">
        Cada vídeo es un proyecto con sus propias secciones. La <strong>fase</strong> indica en qué punto está (de Idea a Publicado); cámbiala en la ficha del proyecto o arrastrándolo en «Por fase».
      </p>
      <div className="border-t border-ink">
        {sorted.map((v, i) => {
          const m = STATUS_META[v.data.status]
          const stage = VIDEO_STATUSES.indexOf(v.data.status)
          const root = v.data.boardId && boards[v.data.boardId] && !boards[v.data.boardId].trashedAt ? boards[v.data.boardId] : null
          const secs = root ? sectionsOf(boards, root.id) : []
          return (
            <div key={v.id} className="fade-in grid grid-cols-[48px_minmax(0,1.4fr)_minmax(0,1fr)_auto] items-center gap-6 border-b border-rule py-4">
              <span className="display text-[22px] text-ink-3">{String(i + 1).padStart(2, '0')}</span>
              <button onClick={() => openVideo(v)} className="group/pr min-w-0 text-left">
                <div className="display flex items-center gap-2 text-[28px]">
                  <span className="truncate">{v.data.title || <span className="text-ink-3">Sin título</span>}</span>
                  <ArrowUpRight size={18} className="shrink-0 opacity-0 transition group-hover/pr:opacity-70" />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-1 gap-y-1">
                  {secs.map((s) => (
                    <span
                      key={s.id}
                      role="link"
                      onClick={(e) => {
                        e.stopPropagation()
                        void useApp.getState().openBoard(s.id)
                      }}
                      className="border border-rule px-2 py-0.5 text-[14px] text-ink-2 transition-colors hover:border-ink hover:text-ink"
                    >
                      {s.title}
                    </span>
                  ))}
                  {!root && <span className="meta">Sin secciones todavía</span>}
                </div>
              </button>
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[15.5px] font-medium">{m.label}</span>
                  <span className="meta">Fase {m.index}/08</span>
                </div>
                <div className="mt-1.5 flex gap-[3px]">
                  {VIDEO_STATUSES.map((s, k) => (
                    <button
                      key={s}
                      title={`Cambiar fase a «${STATUS_META[s].label}»`}
                      onClick={() => void update(v, { status: s })}
                      className="h-[8px] flex-1 border transition-colors hover:border-ink"
                      style={{ background: k <= stage ? 'var(--ink)' : 'transparent', borderColor: k <= stage ? 'var(--ink)' : 'var(--rule-2)' }}
                    />
                  ))}
                </div>
                <div className="meta mt-1.5">{v.data.publishDate ? `Publicación: ${new Date(`${v.data.publishDate}T12:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}` : 'Sin fecha de publicación'}</div>
              </div>
              <div className="flex gap-1.5">
                {root ? (
                  <Button variant="outline" onClick={() => void useApp.getState().openBoard(root.id)}>
                    Abrir proyecto
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => void createSectionsFor(v).then((id) => useApp.getState().openBoard(id))}>
                    <LayoutDashboard size={14} /> Crear secciones
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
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
      onClick={() => openVideo(v)}
      className={cx('fade-in block w-full overflow-hidden rounded-none bg-surface text-left shadow-card transition-all hover:-translate-y-px hover:shadow-lift', compact ? 'px-2 py-1.5' : '')}
    >
      {!compact && url && <img src={url} alt="" className="aspect-video w-full object-cover" />}
      <div className={compact ? '' : 'p-3'}>
        {compact ? (
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-none" style={{ background: STATUS_META[v.data.status].hex }} />
            <span className="truncate text-[12.5px] font-medium">{v.data.title || 'Sin título'}</span>
          </div>
        ) : (
          <>
            <div className="text-[15.5px] leading-snug font-semibold">{v.data.title || <span className="text-ink-3">Sin título</span>}</div>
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
          Crea una idea con «Nueva idea». Aquí se ordenan por la fase en la que está cada uno: arrastra un vídeo a otra columna cuando avance.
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

function Calendar({ items, onNewOn }: { items: VP[]; onNewOn: (date: string) => void }) {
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
                onDoubleClick={() => onNewOn(key)}
                className={cx('group/day flex min-h-0 flex-col gap-1 overflow-hidden border-r border-b border-rule p-1.5', !inMonth && 'bg-paper-2/60', over === key && 'bg-signal-soft')}
              >
                <span className={cx('font-sans tabular-nums text-[12.5px]', key === today ? 'flex h-5 w-5 items-center justify-center rounded-none bg-signal text-white' : inMonth ? 'text-ink-2' : 'text-ink-3')}>{d.getDate()}</span>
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
