import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownWideNarrow, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, GripVertical, Layers, LayoutDashboard, MoreHorizontal, Pencil, Plus, Trash2, Ungroup } from 'lucide-react'
import { useApp } from '../store/appStore'
import { STATUS_META } from '../model/factory'
import { VIDEO_STATUSES, type VideoStatus } from '../model/types'
import { useAssetUrl } from '../lib/hooks'
import { Button, Empty, Modal, cx } from './ui'
import {
  PRIORITIES,
  createSectionsFor,
  createSeries,
  createVideoProject,
  deleteVideo,
  dissolveSeries,
  moveToSeries,
  priorityMeta,
  saveTopOrder,
  saveVideoOrder,
  sectionsOf,
  seriesList,
  seriesOf,
  seriesPriority,
  setSeriesPriority,
  setVideoPriority,
  useVideoProjects,
  type VP,
} from '../youtube/project'
import { useMenu } from './ContextMenu'
import { ask } from './Ask'
import type { Board, VideoPriority } from '../model/types'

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
type DialogState = { kind: 'idea'; preset?: Partial<VP['data']>; seriesId?: string } | { kind: 'series'; withIdea?: VP }

function NewIdeaDialog({ state, onClose }: { state: DialogState | null; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const open = !!state
  const preset = state?.kind === 'idea' ? (state.preset ?? null) : null
  const seriesId = state?.kind === 'idea' ? state.seriesId : undefined
  const isSeries = state?.kind === 'series'
  const seriesTitle = useApp((s) => (seriesId ? s.boards[seriesId]?.title : null))
  const create = async () => {
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      const app = useApp.getState()
      if (state?.kind === 'series') {
        const s = await createSeries(title)
        if (state.withIdea) await moveToSeries(state.withIdea, s.id, 0)
        const o = JSON.parse(localStorage.getItem('lienzo:openSeries') || '{}')
        localStorage.setItem('lienzo:openSeries', JSON.stringify({ ...o, [s.id]: true }))
        app.bump()
        setTitle('')
        onClose()
        return
      }
      const root = await createVideoProject(title, seriesId)
      if (seriesId) {
        // episodes go to the end of their series; stay in the Studio to add the next one
        const content = await app.repo!.loadBoardContent(root)
        const v = content.elements.find((e) => e.type === 'videoProject') as VP | undefined
        if (v) await update(v, { ...preset, order: Date.now() })
        app.bump()
      } else if (preset) {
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
    <Modal open={open} onClose={onClose} title={isSeries ? 'Nueva serie' : seriesTitle ? `Nuevo vídeo en «${seriesTitle}»` : 'Nueva idea de vídeo'} label={isSeries ? 'Nueva serie' : 'Nueva idea de vídeo'} width={520}>
      {isSeries ? (
        <div className="px-6 pt-5 pb-6">
          <label className="meta">(Nombre de la serie)</label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void create()}
            placeholder="Por ejemplo: 21 días comiendo sano"
            className="field mt-1 text-[22px] font-semibold tracking-[-0.02em]"
          />
          <p className="mt-4 text-[15.5px] leading-relaxed text-ink-2">
            Una serie agrupa vídeos con continuidad. En el Estudio aparece como un desplegable con sus episodios en orden; cada episodio es un proyecto con todas sus secciones.
            {state?.kind === 'series' && state.withIdea && <> «{state.withIdea.data.title}» será el primer vídeo.</>}
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="primary" disabled={!title.trim() || busy} onClick={() => void create()}>
              <Layers size={14} /> Crear serie
            </Button>
          </div>
        </div>
      ) : (
      <div className="px-6 pt-5 pb-6">
        <label className="meta">(Nombre del vídeo)</label>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void create()}
          placeholder={seriesId ? 'Por ejemplo: Día 1 · Vaciar la despensa' : 'Por ejemplo: Lucha canaria en Suiza'}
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
      )}
    </Modal>
  )
}

type Tab = 'projects' | 'pipeline' | 'calendar'
const TAB_LABEL: Record<Tab, string> = { projects: 'Proyectos', pipeline: 'Por fase', calendar: 'Calendario' }
const TAB_TITLE: Record<Tab, string> = { projects: 'Vídeos', pipeline: 'Por fase', calendar: 'Calendario editorial' }

export function StudioView({ tab }: { tab: Tab }) {
  const items = useVideoProjects()
  const app = useApp.getState()
  const [dialog, setDialog] = useState<DialogState | null>(null)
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
          <Button variant="outline" onClick={() => setDialog({ kind: 'series' })}>
            <Layers size={14} /> Nueva serie
          </Button>
          <Button variant="primary" onClick={() => setDialog({ kind: 'idea' })}>
            <Plus size={14} /> Nueva idea
          </Button>
        </div>
      </div>
      {tab === 'projects' ? (
        <Projects
          items={items}
          onNew={() => setDialog({ kind: 'idea' })}
          onNewSeries={(withIdea) => setDialog({ kind: 'series', withIdea })}
          onNewInSeries={(seriesId) => setDialog({ kind: 'idea', seriesId })}
        />
      ) : tab === 'pipeline' ? (
        <Pipeline items={items} />
      ) : (
        <Calendar items={items} onNewOn={(date) => setDialog({ kind: 'idea', preset: { publishDate: date, status: 'scheduled' } })} />
      )}
      <NewIdeaDialog state={dialog} onClose={() => setDialog(null)} />
    </div>
  )
}

type Entry = { kind: 'idea'; v: VP } | { kind: 'series'; s: Board }
type DragState = { kind: 'idea' | 'series'; id: string; over: string | null; after: boolean; into: boolean }
const entryId = (e: Entry) => (e.kind === 'idea' ? e.v.id : e.s.id)
const entryKey = (e: Entry) => (e.kind === 'idea' ? (e.v.data.order ?? -1) : e.s.sort)
const entryCreated = (e: Entry) => (e.kind === 'idea' ? e.v.createdAt : e.s.createdAt)
const OPEN_KEY = 'lienzo:openSeries'

/** Ideas and series in the user's order. Series fold out to show their episodes. */
function Projects({ items, onNew, onNewSeries, onNewInSeries }: { items: VP[]; onNew: () => void; onNewSeries: (withIdea?: VP) => void; onNewInSeries: (seriesId: string) => void }) {
  const boards = useApp((s) => s.boards)
  const series = useMemo(() => seriesList(boards), [boards])
  const episodes = useMemo(() => {
    const m = new Map<string, VP[]>()
    for (const v of items) {
      const s = seriesOf(boards, v)
      if (s) m.set(s.id, [...(m.get(s.id) ?? []), v])
    }
    for (const l of m.values()) l.sort((a, b) => (a.data.order ?? -1) - (b.data.order ?? -1) || a.createdAt - b.createdAt)
    return m
  }, [items, boards])
  const top = useMemo<Entry[]>(
    () =>
      [...items.filter((v) => !seriesOf(boards, v)).map((v) => ({ kind: 'idea' as const, v })), ...series.map((s) => ({ kind: 'series' as const, s }))].sort(
        (a, b) => entryKey(a) - entryKey(b) || entryCreated(b) - entryCreated(a),
      ),
    [items, series, boards],
  )
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(OPEN_KEY) || '{}')
    } catch {
      return {}
    }
  })
  const toggle = (id: string) =>
    setOpen((o) => {
      const n = { ...o, [id]: !o[id] }
      localStorage.setItem(OPEN_KEY, JSON.stringify(n))
      return n
    })
  // a series created while the list is on screen opens straight away
  const known = useRef<Set<string> | null>(null)
  useEffect(() => {
    const ids = series.map((x) => x.id)
    if (known.current) for (const id of ids) if (!known.current.has(id) && !open[id]) toggle(id)
    known.current = new Set(ids)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series])
  const [filter, setFilter] = useState<VideoPriority | 'none' | 'all'>('all')
  const [drag, setDrag] = useState<DragState | null>(null)

  const prioOf = (e: Entry) => (e.kind === 'idea' ? (e.v.data.priority ?? null) : (seriesPriority(e.s)?.id ?? null))
  const matches = (e: Entry) => filter === 'all' || (filter === 'none' ? !prioOf(e) : prioOf(e) === filter)
  const shown = top.filter(matches)
  const count = (f: VideoPriority | 'none') => top.filter((e) => (f === 'none' ? !prioOf(e) : prioOf(e) === f)).length

  /** Drop handling: reorder inside a list, move ideas in/out of series. */
  const drop = async () => {
    const d = drag
    setDrag(null)
    if (!d?.over || d.over === d.id) return
    const app = useApp.getState()
    if (d.kind === 'series') {
      // series only live at the top level: place it next to the top-level entry that holds the target
      const targetTop = top.find((e) => entryId(e) === d.over) ?? top.find((e) => e.kind === 'series' && episodes.get(e.s.id)?.some((v) => v.id === d.over))
      if (!targetTop || entryId(targetTop) === d.id) return
      const moving = top.find((e) => entryId(e) === d.id)!
      const rest = top.filter((e) => e !== moving)
      rest.splice(rest.indexOf(targetTop) + (d.after ? 1 : 0), 0, moving)
      return void saveTopOrder(rest)
    }
    const v = items.find((x) => x.id === d.id)!
    const from = seriesOf(boards, v)?.id ?? null
    const overSeries = series.find((s) => s.id === d.over)
    if (overSeries && d.into) {
      // dropped on a series header: goes to the end of that series
      if (from !== overSeries.id) await moveToSeries(v, overSeries.id, Date.now())
      setOpen((o) => ({ ...o, [overSeries.id]: true }))
      return
    }
    const targetV = items.find((x) => x.id === d.over)
    const to = targetV ? (seriesOf(boards, targetV)?.id ?? null) : null
    if (to) {
      const list = (episodes.get(to) ?? []).filter((x) => x.id !== v.id)
      list.splice(list.findIndex((x) => x.id === d.over) + (d.after ? 1 : 0), 0, v)
      const fresh = from !== to ? await moveToSeries(v, to, list.indexOf(v)) : v
      await saveVideoOrder(list.map((x) => (x.id === v.id ? { ...fresh, data: { ...fresh.data, order: -2 } } : x)))
    } else {
      const fresh = from ? await moveToSeries(v, null) : v
      const rest = top.filter((e) => entryId(e) !== v.id)
      const target = rest.findIndex((e) => entryId(e) === d.over)
      rest.splice(target + (d.after ? 1 : 0), 0, { kind: 'idea', v: { ...fresh, data: { ...fresh.data, order: -2 } } })
      await saveTopOrder(rest)
    }
    app.bump()
  }
  const sortByPriority = () => {
    const rank = (e: Entry) => {
      const p = prioOf(e)
      return p ? PRIORITIES.findIndex((x) => x.id === p) : PRIORITIES.length
    }
    void saveTopOrder([...top].sort((a, b) => rank(a) - rank(b)))
  }
  const dragProps = (kind: 'idea' | 'series', id: string, title: string) => ({
    draggable: true,
    title: 'Arrastra para ordenar',
    onDragStart: (e: React.DragEvent<HTMLElement>) => {
      e.stopPropagation()
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', title)
      e.dataTransfer.setDragImage(e.currentTarget.parentElement!, 20, 20)
      setDrag({ kind, id, over: null, after: false, into: false })
    },
  })
  const overProps = (id: string, isSeries = false) => ({
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      if (!drag) return
      e.preventDefault()
      e.stopPropagation()
      const r = e.currentTarget.getBoundingClientRect()
      const y = (e.clientY - r.top) / r.height
      const into = isSeries && drag.kind === 'idea' && y > 0.2 && y < 0.8
      const after = y > 0.5
      if (drag.over !== id || drag.after !== after || drag.into !== into) setDrag({ ...drag, over: id, after, into })
    },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      e.preventDefault()
      e.stopPropagation()
      void drop()
    },
  })
  const line = (id: string) =>
    drag && drag.over === id && drag.id !== id && !drag.into ? <div className={cx('pointer-events-none absolute right-0 left-0 z-10 h-[2px] bg-signal', drag.after ? '-bottom-px' : '-top-px')} /> : null

  if (!items.length && !series.length)
    return (
      <div className="px-10">
        <Empty title="Aún no hay vídeos.">
          Pulsa «Nueva idea», ponle nombre y tendrás un proyecto con todas sus secciones: idea, investigación, guion, storyboard, grabación, edición y miniatura. Si son varios vídeos con continuidad, crea una «Nueva serie».
        </Empty>
        <div className="mt-2 flex gap-2">
          <Button variant="primary" onClick={onNew}>
            <Plus size={14} /> Nueva idea
          </Button>
          <Button variant="outline" onClick={() => onNewSeries()}>
            <Layers size={14} /> Nueva serie
          </Button>
        </div>
      </div>
    )
  return (
    <div className="scroll-thin flex-1 overflow-y-auto px-10 pb-10" data-scrollable>
      <p className="mb-5 max-w-3xl text-[15.5px] leading-relaxed text-ink-2">
        Cada vídeo es un proyecto con sus propias secciones. Arrastra por el asa para ordenar, ponles una <strong>prioridad</strong> y agrupa en una <strong>serie</strong> los vídeos con continuidad (suelta una idea sobre la serie para meterla).
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>
          Todas <span className="text-ink-3">{top.length}</span>
        </FilterChip>
        {PRIORITIES.map((p) => (
          <FilterChip key={p.id} active={filter === p.id} onClick={() => setFilter(p.id)} title={p.hint}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.hex }} />
            {p.label} <span className="text-ink-3">{count(p.id)}</span>
          </FilterChip>
        ))}
        <FilterChip active={filter === 'none'} onClick={() => setFilter('none')}>
          Sin prioridad <span className="text-ink-3">{count('none')}</span>
        </FilterChip>
        <button onClick={sortByPriority} className="ml-auto flex h-8 items-center gap-1.5 rounded-full px-3 text-[14px] text-ink-2 hover:bg-ink/[0.06] hover:text-ink" title="Pone primero las de «Ya», luego «Pronto»…">
          <ArrowDownWideNarrow size={15} /> Ordenar por prioridad
        </button>
      </div>
      <div className="border-t border-ink" onDragEnd={() => setDrag(null)}>
        {!shown.length && <div className="py-8 text-[15px] text-ink-3">Nada con esta prioridad.</div>}
        {shown.map((e) => {
          if (e.kind === 'idea') {
            const v = e.v
            return (
              <IdeaRow
                key={v.id}
                v={v}
                index={top.indexOf(e)}
                dragging={drag?.id === v.id}
                handle={dragProps('idea', v.id, v.data.title)}
                over={overProps(v.id)}
                line={line(v.id)}
                series={series}
                onNewSeries={() => onNewSeries(v)}
              />
            )
          }
          const s = e.s
          const eps = episodes.get(s.id) ?? []
          const isOpen = !!open[s.id]
          const pr = seriesPriority(s)
          const published = eps.filter((v) => v.data.status === 'published').length
          return (
            <div key={s.id} data-testid="series" className={cx('border-b border-rule', drag?.id === s.id && 'opacity-40')}>
              <div
                {...overProps(s.id, true)}
                className={cx('relative grid grid-cols-[28px_40px_minmax(0,1fr)_auto] items-center gap-5 py-4 transition-colors', drag?.over === s.id && drag?.into && 'bg-signal/10')}
              >
                {line(s.id)}
                <span {...dragProps('series', s.id, s.title)} className="flex h-10 cursor-grab items-center justify-center rounded-md text-ink-3 hover:bg-ink/[0.06] hover:text-ink active:cursor-grabbing">
                  <GripVertical size={16} />
                </span>
                <span className="relative flex items-center gap-2">
                  <span className="h-9 w-1.5 rounded-full" style={{ background: pr?.hex ?? 'var(--rule)' }} />
                  <span className="display text-[20px] text-ink-3">{String(top.indexOf(e) + 1).padStart(2, '0')}</span>
                </span>
                <button onClick={() => toggle(s.id)} className="group/sr flex min-w-0 items-center gap-3 text-left" aria-expanded={isOpen}>
                  <ChevronRight size={20} className={cx('shrink-0 text-ink-3 transition-transform', isOpen && 'rotate-90')} />
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-2.5 py-0.5 text-[12px] font-semibold tracking-wide text-paper uppercase">
                    <Layers size={12} /> Serie
                  </span>
                  <span className="display truncate text-[28px]">{s.title || 'Serie sin título'}</span>
                  <span className="meta shrink-0">
                    {eps.length} {eps.length === 1 ? 'vídeo' : 'vídeos'}
                    {published ? ` · ${published} publicados` : ''}
                  </span>
                </button>
                <div className="flex items-center justify-end gap-1.5">
                  <PriorityPicker value={pr?.id ?? null} onChange={(p) => void setSeriesPriority(s, p)} />
                  <Button variant="outline" onClick={() => onNewInSeries(s.id)}>
                    <Plus size={14} /> Vídeo
                  </Button>
                  <button
                    title="Más opciones"
                    onClick={(ev) => {
                      const r = ev.currentTarget.getBoundingClientRect()
                      useMenu.getState().open(r.right - 220, r.bottom + 4, [
                        { label: 'Cambiar nombre…', icon: <Pencil size={14} />, onSelect: () => void renameSeries(s) },
                        { label: 'Abrir carpeta de la serie', icon: <ArrowUpRight size={14} />, onSelect: () => void useApp.getState().openBoard(s.id) },
                        { kind: 'separator' },
                        { label: 'Deshacer serie (los vídeos se quedan)', icon: <Ungroup size={14} />, onSelect: () => void dissolveSeries(s, eps) },
                        { label: 'Eliminar serie y sus vídeos…', icon: <Trash2 size={14} />, danger: true, onSelect: () => void confirmDeleteSeries(s, eps.length) },
                      ])
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-ink-3 hover:bg-ink/[0.06] hover:text-ink"
                  >
                    <MoreHorizontal size={16} />
                  </button>
                </div>
              </div>
              {isOpen && (
                <div className="mb-3 ml-[92px] border-l-2 pl-5" style={{ borderColor: pr?.hex ?? 'var(--rule-2)' }}>
                  {!eps.length && (
                    <div className="py-4 text-[15px] text-ink-3">
                      Serie vacía. Añade vídeos con «+ Vídeo» o arrastra aquí ideas que ya tengas.
                    </div>
                  )}
                  {eps.map((v, k) => (
                    <IdeaRow
                      key={v.id}
                      v={v}
                      index={k}
                      episode
                      dragging={drag?.id === v.id}
                      handle={dragProps('idea', v.id, v.data.title)}
                      over={overProps(v.id)}
                      line={line(v.id)}
                      series={series}
                      onNewSeries={() => onNewSeries(v)}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

async function renameSeries(s: Board) {
  const title = await ask({ title: 'Cambiar nombre de la serie', confirmLabel: 'Guardar', input: { value: s.title, placeholder: 'Nombre de la serie' } })
  if (title) {
    await useApp.getState().updateBoard(s.id, { title })
    useApp.getState().bump()
  }
}

async function confirmDelete(v: VP, hasProject: boolean) {
  const name = v.data.title || 'Sin título'
  const ok = await ask({
    title: `¿Eliminar «${name}»?`,
    message: hasProject
      ? 'La idea y todas sus secciones (guion, investigación, moodboards…) van a la Papelera. Puedes recuperarlas desde allí.'
      : 'Se borra la ficha de esta idea.',
    confirmLabel: 'Eliminar',
    danger: true,
  })
  if (!ok) return
  await deleteVideo(v)
  useApp.getState().toast(hasProject ? `«${name}» está en la Papelera` : `«${name}» eliminada`)
}

async function confirmDeleteSeries(s: Board, n: number) {
  const ok = await ask({
    title: `¿Eliminar la serie «${s.title}»?`,
    message: `La serie y sus ${n} ${n === 1 ? 'vídeo' : 'vídeos'} van a la Papelera. Si solo quieres quitar la agrupación y conservar los vídeos, usa «Deshacer serie».`,
    confirmLabel: 'Eliminar serie',
    danger: true,
  })
  if (!ok) return
  await useApp.getState().trashBoard(s.id)
  useApp.getState().bump()
  useApp.getState().toast(`«${s.title}» está en la Papelera`)
}

/** One video: what it is, where it is (phase ruler) and a door to each section. */
function IdeaRow({
  v,
  index,
  episode,
  dragging,
  handle,
  over,
  line,
  series,
  onNewSeries,
}: {
  v: VP
  index: number
  episode?: boolean
  dragging: boolean
  handle: React.HTMLAttributes<HTMLElement> & { draggable: boolean }
  over: React.HTMLAttributes<HTMLElement>
  line: React.ReactNode
  series: Board[]
  onNewSeries: () => void
}) {
  const boards = useApp((s) => s.boards)
  const m = STATUS_META[v.data.status]
  const stage = VIDEO_STATUSES.indexOf(v.data.status)
  const root = v.data.boardId && boards[v.data.boardId] && !boards[v.data.boardId].trashedAt ? boards[v.data.boardId] : null
  const secs = root ? sectionsOf(boards, root.id) : []
  const pr = priorityMeta(v.data.priority)
  const inSeries = seriesOf(boards, v)
  const openMenu = (x: number, y: number) =>
    useMenu.getState().open(x, y, [
              {
                kind: 'submenu',
                label: inSeries ? 'Mover a otra serie' : 'Añadir a una serie',
                icon: <Layers size={14} />,
                items: [
                  ...series.filter((s) => s.id !== inSeries?.id).map((s) => ({ label: s.title || 'Serie sin título', onSelect: () => void moveToSeries(v, s.id, Date.now()) })),
                  ...(series.length > (inSeries ? 1 : 0) ? [{ kind: 'separator' as const }] : []),
                  { label: 'Nueva serie con este vídeo…', icon: <Plus size={14} />, onSelect: onNewSeries },
                ],
              },
              ...(inSeries ? [{ label: `Sacar de «${inSeries.title}»`, icon: <Ungroup size={14} />, onSelect: () => void moveToSeries(v, null, -1) }] : []),
              { kind: 'separator' as const },
              { label: 'Eliminar idea…', icon: <Trash2 size={14} />, danger: true, onSelect: () => void confirmDelete(v, !!root) },
    ])
  return (
    <div
      data-testid="idea-row"
      {...over}
      onContextMenu={(e) => {
        e.preventDefault()
        openMenu(e.clientX, e.clientY)
      }}
      className={cx(
        'relative grid items-center gap-5 py-4 transition-opacity',
        episode ? 'grid-cols-[28px_40px_minmax(0,1.4fr)_minmax(0,1fr)_330px] border-b border-rule/70 last:border-b-0' : 'grid-cols-[28px_40px_minmax(0,1.4fr)_minmax(0,1fr)_330px] border-b border-rule',
        dragging && 'opacity-40',
      )}
    >
      {line}
      <span {...handle} className="flex h-10 cursor-grab items-center justify-center rounded-md text-ink-3 hover:bg-ink/[0.06] hover:text-ink active:cursor-grabbing">
        <GripVertical size={16} />
      </span>
      <span className="relative flex items-center gap-2">
        <span className="h-9 w-1.5 rounded-full" style={{ background: pr?.hex ?? 'var(--rule)' }} />
        <span className={cx('display text-ink-3', episode ? 'text-[17px]' : 'text-[20px]')}>{String(index + 1).padStart(2, '0')}</span>
      </span>
      <button onClick={() => openVideo(v)} className="group/pr min-w-0 text-left">
        <div className={cx('display flex items-center gap-2', episode ? 'text-[22px]' : 'text-[28px]')}>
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
              className="rounded-full border border-rule px-2.5 py-0.5 text-[14px] text-ink-2 transition-colors hover:border-ink hover:text-ink"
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
      <div className="flex items-center justify-end gap-1.5">
        <PriorityPicker value={v.data.priority ?? null} onChange={(p) => void setVideoPriority(v, p)} />
        {root ? (
          <Button variant="outline" onClick={() => void useApp.getState().openBoard(root.id)}>
            Abrir
          </Button>
        ) : (
          <Button variant="outline" onClick={() => void createSectionsFor(v).then((id) => useApp.getState().openBoard(id))}>
            <LayoutDashboard size={14} /> Secciones
          </Button>
        )}
        <button
          title="Más opciones"
          onClick={(ev) => {
            const r = ev.currentTarget.getBoundingClientRect()
            openMenu(r.right - 240, r.bottom + 4)
          }}
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink-3 hover:bg-ink/[0.06] hover:text-ink"
        >
          <MoreHorizontal size={16} />
        </button>
      </div>
    </div>
  )
}

function FilterChip({ active, onClick, title, children }: { active: boolean; onClick: () => void; title?: string; children: React.ReactNode }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={cx('flex h-8 items-center gap-1.5 rounded-full border px-3 text-[14px] transition-colors', active ? 'border-ink bg-ink text-paper' : 'border-rule text-ink-2 hover:border-ink hover:text-ink')}
    >
      {children}
    </button>
  )
}

/** Pill showing a priority; click to change it. */
export function PriorityPicker({ value, onChange }: { value: VideoPriority | null; onChange: (p: VideoPriority | null) => void }) {
  const pr = priorityMeta(value)
  return (
    <button
      title="Prioridad: cuándo hacer este vídeo"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        useMenu.getState().open(r.left, r.bottom + 4, [
          ...PRIORITIES.map((p) => ({
            label: `${p.label} — ${p.hint}`,
            icon: <span className="block h-3 w-3 rounded-full" style={{ background: p.hex }} />,
            onSelect: () => onChange(p.id),
          })),
          { kind: 'separator' as const },
          { label: 'Sin prioridad', icon: <span className="block h-3 w-3 rounded-full border border-rule-2" />, onSelect: () => onChange(null) },
        ])
      }}
      className={cx('flex h-9 items-center gap-1.5 rounded-full border px-3 text-[14px] whitespace-nowrap transition-colors', pr ? 'border-transparent text-ink' : 'border-rule text-ink-3 hover:border-ink hover:text-ink')}
      style={pr ? { background: `${pr.hex}33` } : undefined}
    >
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: pr?.hex ?? 'transparent', border: pr ? 'none' : '1px solid var(--rule-2)' }} />
      {pr?.label ?? 'Prioridad'}
      <ChevronDown size={13} className="opacity-60" />
    </button>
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
