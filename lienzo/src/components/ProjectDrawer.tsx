import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ImagePlus, LayoutDashboard, LocateFixed, Plus, X } from 'lucide-react'
import { useApp } from '../store/appStore'
import { useBoard } from '../store/boardStore'
import { focusElement } from '../store/actions'
import { STATUS_META } from '../model/factory'
import { VIDEO_STATUSES, type BoardElement, type ElementDataMap } from '../model/types'
import { newId } from '../lib/ids'
import { useAssetUrl } from '../lib/hooks'
import { TodoList } from '../canvas/elements/StructureCards'
import { AutoText } from '../canvas/elements/TextCards'
import { applyTemplate } from '../templates/apply'
import { TEMPLATES } from '../templates/youtube'
import { Button, IconButton, cx } from './ui'

type VP = ElementDataMap['videoProject']

/** Side panel with the full sheet of a video project (works for cards on any board). */
export function ProjectDrawer() {
  const target = useApp((s) => s.projectDrawer)
  const loaded = useBoard((s) => (target && s.boardId === target.boardId ? (s.elements[target.elementId] as BoardElement<'videoProject'> | undefined) : undefined))
  const [remote, setRemote] = useState<BoardElement<'videoProject'> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setRemote(null)
    if (!target || useBoard.getState().boardId === target.boardId) return
    void useApp
      .getState()
      .repo?.loadBoardContent(target.boardId)
      .then((c) => setRemote((c.elements.find((e) => e.id === target.elementId) as BoardElement<'videoProject'>) ?? null))
  }, [target])

  useEffect(() => {
    if (!target) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) useApp.setState({ projectDrawer: null })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [target])

  const el = loaded ?? remote
  if (!target || !el) return null
  const d = el.data

  const save = (patch: Partial<VP>, key?: string) => {
    const next = { ...el, data: { ...el.data, ...patch }, updatedAt: Date.now() } as BoardElement<'videoProject'>
    const board = useBoard.getState()
    if (board.boardId === el.boardId) {
      board.apply({ elements: { [el.id]: next } }, { mergeKey: key ? `${el.id}:vp:${key}` : undefined })
      useApp.getState().bump()
    } else {
      setRemote(next)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => void useApp.getState().updateElementAnywhere(next), 300)
    }
  }

  const boards = useApp.getState().boards
  const workspace = d.boardId && boards[d.boardId] && !boards[d.boardId].trashedAt ? boards[d.boardId] : null
  const close = () => useApp.setState({ projectDrawer: null })

  return (
    <aside className="fade-in absolute top-0 right-0 bottom-0 z-30 flex w-[440px] flex-col border-l border-rule bg-surface shadow-pop" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between border-b border-rule px-6 py-3">
        <span className="meta">Ficha de vídeo · {boards[el.boardId]?.title}</span>
        <div className="flex">
          {useBoard.getState().boardId !== el.boardId && (
            <IconButton
              label="Ir a la tarjeta"
              onClick={async () => {
                await useApp.getState().openBoard(el.boardId)
                setTimeout(() => focusElement(el.id), 250)
              }}
            >
              <LocateFixed size={15} />
            </IconButton>
          )}
          <IconButton label="Cerrar (Esc)" onClick={close}>
            <X size={16} />
          </IconButton>
        </div>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto px-6 pt-5 pb-10" data-scrollable>
        <Thumbnail assetId={d.thumbnailAssetId} onChange={(thumbnailAssetId) => save({ thumbnailAssetId })} />
        <AutoText value={d.title} placeholder="Título del vídeo" onChange={(title) => save({ title }, 'title')} className="display mt-5 text-[38px] leading-[1.02]" />
        <div className="meta mt-1">{d.title.length}/100 caracteres{d.title.length > 60 ? ' · puede cortarse en móvil' : ''}</div>

        <Field label="Estado">
          <div className="grid grid-cols-4 gap-1">
            {VIDEO_STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => save({ status: s })}
                className={cx('flex h-12 flex-col items-start justify-between rounded-[3px] border px-2 py-1.5 text-left transition-colors', d.status === s ? 'border-ink bg-ink text-paper' : 'border-rule hover:border-ink-3')}
              >
                <span className="flex w-full items-center justify-between font-mono text-[9px] opacity-60">
                  {STATUS_META[s].index}
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_META[s].hex }} />
                </span>
                <span className="text-[11px] font-medium">{STATUS_META[s].label}</span>
              </button>
            ))}
          </div>
        </Field>

        <Field label="Fecha de publicación">
          <div className="flex items-center gap-2">
            <input type="date" value={d.publishDate ?? ''} onChange={(e) => save({ publishDate: e.target.value || null })} className="field max-w-[200px] font-mono text-[13px]" />
            {d.publishDate && (
              <button onClick={() => save({ publishDate: null })} className="text-[12px] text-ink-3 hover:text-ink">
                Quitar
              </button>
            )}
          </div>
        </Field>

        <Field label="Títulos alternativos">
          <StringList values={d.altTitles} placeholder="Otro título posible" onChange={(altTitles, k) => save({ altTitles }, k)} counter />
        </Field>

        <Field label="Hooks (primeros segundos)">
          <StringList values={d.hooks} placeholder="Frase de arranque" onChange={(hooks, k) => save({ hooks }, k)} multiline />
        </Field>

        <Field label="Notas">
          <AutoText value={d.notes} rows={3} placeholder="Ángulo, público, ideas sueltas…" onChange={(notes) => save({ notes }, 'notes')} className="min-h-[60px] rounded-[3px] border border-rule px-3 py-2 text-[13px] leading-relaxed focus:border-ink" />
        </Field>

        <Field label="Referencias y recursos">
          <div className="space-y-2">
            {d.links.map((l) => (
              <div key={l.id} className="group/l flex items-center gap-2">
                <input value={l.label} placeholder="Nombre" onChange={(e) => save({ links: d.links.map((x) => (x.id === l.id ? { ...x, label: e.target.value } : x)) }, `link-l-${l.id}`)} className="field w-32 text-[13px]" />
                <input value={l.url} placeholder="https://…" onChange={(e) => save({ links: d.links.map((x) => (x.id === l.id ? { ...x, url: e.target.value } : x)) }, `link-u-${l.id}`)} className="field flex-1 font-mono text-[12px]" />
                {l.url && (
                  <IconButton label="Abrir" onClick={() => void useApp.getState().platform?.openExternal(l.url)}>
                    <ArrowUpRight size={14} />
                  </IconButton>
                )}
                <IconButton label="Quitar" onClick={() => save({ links: d.links.filter((x) => x.id !== l.id) })}>
                  <X size={14} />
                </IconButton>
              </div>
            ))}
            <button onClick={() => save({ links: [...d.links, { id: newId(), url: '', label: '' }] })} className="flex items-center gap-2 text-[12px] text-ink-3 hover:text-ink">
              <Plus size={13} /> Añadir referencia
            </button>
          </div>
        </Field>

        <Field label={`Tareas ${d.tasks.length ? `· ${d.tasks.filter((t) => t.done).length}/${d.tasks.length}` : ''}`}>
          <TodoList items={d.tasks} mergeKey="tasks" onChange={(tasks, k) => save({ tasks }, k ?? 'tasks')} />
        </Field>

        <Field label="Espacio de trabajo">
          {workspace ? (
            <Button variant="outline" onClick={() => void useApp.getState().openBoard(workspace.id)}>
              <LayoutDashboard size={14} /> Abrir «{workspace.title}»
            </Button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  const tpl = TEMPLATES.find((t) => t.id === 'video-plan')!
                  const id = await applyTemplate(tpl, el.boardId, d.title || 'Vídeo sin título', { x: el.x + el.w + 40, y: el.y }, { withoutProjectCard: true })
                  save({ boardId: id })
                }}
              >
                <LayoutDashboard size={14} /> Crear tablero de producción
              </Button>
            </div>
          )}
          <p className="mt-2 text-[12px] text-ink-3">Un subtablero con guion, investigación, storyboard y miniatura para este vídeo.</p>
        </Field>
      </div>
    </aside>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-7">
      <div className="meta mb-2.5">{label}</div>
      {children}
    </div>
  )
}

function StringList({ values, onChange, placeholder, counter, multiline }: { values: string[]; onChange: (v: string[], key?: string) => void; placeholder: string; counter?: boolean; multiline?: boolean }) {
  const [focus, setFocus] = useState<number | null>(null)
  return (
    <div className="space-y-1.5">
      {values.map((v, i) => (
        <div key={i} className="group/s flex items-start gap-2">
          <span className="meta mt-2 w-5 shrink-0">{String(i + 1).padStart(2, '0')}</span>
          <div className="flex-1">
            {multiline ? (
              <AutoText value={v} placeholder={placeholder} autoFocus={focus === i} onChange={(nv) => onChange(values.map((x, j) => (j === i ? nv : x)), `s${i}`)} className="border-b border-rule py-1.5 text-[13px] leading-snug focus:border-ink" />
            ) : (
              <input
                ref={(r) => {
                  if (r && focus === i) {
                    r.focus()
                    setFocus(null)
                  }
                }}
                value={v}
                placeholder={placeholder}
                onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)), `s${i}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    onChange([...values.slice(0, i + 1), '', ...values.slice(i + 1)])
                    setFocus(i + 1)
                  }
                }}
                className="field text-[13px]"
              />
            )}
            {counter && v.length > 0 && <div className={cx('meta mt-0.5', v.length > 60 && '!text-signal')}>{v.length} car.</div>}
          </div>
          <button aria-label="Quitar" onClick={() => onChange(values.filter((_, j) => j !== i))} className="mt-1.5 text-ink-3 opacity-0 group-hover/s:opacity-100 hover:text-signal">
            <X size={13} />
          </button>
        </div>
      ))}
      <button
        onClick={() => {
          onChange([...values, ''])
          setFocus(values.length)
        }}
        className="flex items-center gap-2 text-[12px] text-ink-3 hover:text-ink"
      >
        <Plus size={13} /> Añadir
      </button>
    </div>
  )
}

function Thumbnail({ assetId, onChange }: { assetId: string | null; onChange: (id: string | null) => void }) {
  const { url } = useAssetUrl(assetId)
  const pick = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async () => {
      const f = input.files?.[0]
      if (!f) return
      const meta = await useApp.getState().addAsset(f)
      onChange(meta.id)
    }
    input.click()
  }
  if (!url)
    return (
      <button onClick={pick} className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-[3px] border border-dashed border-rule-2 text-ink-3 transition-colors hover:border-ink hover:text-ink">
        <ImagePlus size={20} strokeWidth={1.5} />
        <span className="meta">Miniatura</span>
      </button>
    )
  return (
    <div className="group/th relative aspect-video w-full overflow-hidden rounded-[3px] bg-paper-2 shadow-card">
      <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute right-2 bottom-2 flex gap-1 opacity-0 transition group-hover/th:opacity-100">
        <Button variant="primary" onClick={pick}>
          Cambiar
        </Button>
        <Button variant="primary" onClick={() => onChange(null)}>
          Quitar
        </Button>
      </div>
    </div>
  )
}
