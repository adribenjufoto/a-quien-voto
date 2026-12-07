import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ArrowUpRight, Check, ChevronDown, ChevronRight, Plus, X } from 'lucide-react'
import { updateData } from '../../store/actions'
import { useApp } from '../../store/appStore'
import { useBoard } from '../../store/boardStore'
import { newId } from '../../lib/ids'
import { accentHex } from '../../lib/colors'
import { useAssetUrl } from '../../lib/hooks'
import { cx } from '../../components/ui'
import { COLUMN } from '../layout'
import { ElementView } from '../ElementView'
import { ColorTab } from './TextCards'
import type { CardProps } from './types'
import type { TodoItem } from '../../model/types'

const stopEditing = () => useBoard.getState().setEditing(null)

// ------------------------------------------------------------------ checklist
export function TodoList({ items, onChange, mergeKey, focusLast }: { items: TodoItem[]; onChange: (items: TodoItem[], mergeKey?: string) => void; mergeKey: string; focusLast?: boolean }) {
  const [focusId, setFocusId] = useState<string | null>(null)
  const update = (id: string, patch: Partial<TodoItem>, key?: string) => onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)), key)
  const add = (after?: string) => {
    const item = { id: newId(), text: '', done: false }
    const idx = after ? items.findIndex((i) => i.id === after) + 1 : items.length
    onChange([...items.slice(0, idx), item, ...items.slice(idx)])
    setFocusId(item.id)
  }
  useEffect(() => {
    if (focusLast && !items.length) add()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="space-y-0.5">
      {items.map((it) => (
        <div key={it.id} className="group/item flex items-start gap-2.5">
          <button
            data-no-drag
            aria-label={it.done ? 'Marcar como pendiente' : 'Marcar como hecha'}
            onClick={() => update(it.id, { done: !it.done })}
            className={cx(
              'mt-[3px] flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-none border transition-colors',
              it.done ? 'border-ink bg-ink text-paper' : 'border-rule-2 hover:border-ink',
            )}
          >
            {it.done && <Check size={11} strokeWidth={3} />}
          </button>
          <input
            data-no-drag
            ref={(r) => {
              if (r && focusId === it.id) {
                r.focus()
                setFocusId(null)
              }
            }}
            value={it.text}
            placeholder="Tarea"
            onChange={(e) => update(it.id, { text: e.target.value }, `${mergeKey}:${it.id}`)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add(it.id)
              }
              if (e.key === 'Backspace' && !it.text) {
                e.preventDefault()
                const idx = items.findIndex((i) => i.id === it.id)
                onChange(items.filter((i) => i.id !== it.id))
                if (idx > 0) setFocusId(items[idx - 1].id)
              }
              if (e.key === 'Escape') (e.target as HTMLInputElement).blur()
            }}
            className={cx('min-w-0 flex-1 bg-transparent py-0.5 text-[13px] leading-snug outline-none', it.done && 'text-ink-3 line-through decoration-ink-3')}
          />
          <button data-no-drag aria-label="Eliminar tarea" onClick={() => onChange(items.filter((i) => i.id !== it.id))} className="mt-0.5 text-ink-3 opacity-0 group-hover/item:opacity-100 hover:text-signal">
            <X size={13} />
          </button>
        </div>
      ))}
      <button data-no-drag onClick={() => add()} className="flex items-center gap-2 py-1 text-[12px] text-ink-3 hover:text-ink">
        <Plus size={13} /> Añadir tarea
      </button>
    </div>
  )
}

export function TodoCard({ el, editing }: CardProps<'todo'>) {
  const done = el.data.items.filter((i) => i.done).length
  const total = el.data.items.length
  return (
    <div className="card relative px-4 py-3.5">
      <ColorTab color={el.color} />
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <input
          data-no-drag
          value={el.data.title}
          placeholder="Lista de tareas"
          onChange={(e) => updateData<'todo'>(el.id, { title: e.target.value }, 'title')}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold outline-none placeholder:font-normal"
        />
        {total > 0 && (
          <span className="meta shrink-0 tabular-nums">
            {done}/{total}
          </span>
        )}
      </div>
      {total > 0 && (
        <div className="mb-2.5 h-[2px] w-full bg-rule">
          <div className="h-full bg-ink transition-all duration-300" style={{ width: `${(done / total) * 100}%` }} />
        </div>
      )}
      <TodoList items={el.data.items} mergeKey="items" focusLast={editing} onChange={(items, key) => updateData<'todo'>(el.id, { items }, key ?? 'items-struct')} />
    </div>
  )
}

// ------------------------------------------------------------------ column
export function ColumnCard({ el, editing }: CardProps<'column'>) {
  const childIds = useBoard(
    useShallow((s) =>
      Object.values(s.elements)
        .filter((e) => e.parentId === el.id)
        .sort((a, b) => a.order - b.order)
        .map((e) => e.id),
    ),
  )
  const drop = useBoard((s) => (s.dropTarget?.columnId === el.id ? s.dropTarget.index : null))
  const hex = accentHex(el.color)
  const collapsed = el.data.collapsed
  return (
    <div className="relative rounded-none border border-rule border-t-ink bg-paper-2/70 backdrop-blur-[1px]">
      <div className="flex items-center gap-1.5 px-3" style={{ height: COLUMN.header }}>
        <button data-no-drag aria-label={collapsed ? 'Expandir columna' : 'Contraer columna'} onClick={() => updateData<'column'>(el.id, { collapsed: !collapsed })} className="-ml-1 flex h-6 w-6 items-center justify-center rounded-none text-ink-3 hover:bg-ink/[0.06] hover:text-ink">
          {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
        </button>
        {hex && <span className="h-2 w-2 shrink-0 rounded-none" style={{ background: hex }} />}
        {editing ? (
          <input
            autoFocus
            data-no-drag
            value={el.data.title}
            placeholder="Columna"
            onChange={(e) => updateData<'column'>(el.id, { title: e.target.value }, 'title')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === 'Escape') && stopEditing()}
            className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold tracking-tight outline-none"
          />
        ) : (
          <div className={cx('min-w-0 flex-1 truncate text-[13px] font-semibold tracking-tight', !el.data.title && 'text-ink-3')}>{el.data.title || 'Columna'}</div>
        )}
        <span className="meta bracket tabular-nums !text-ink">{String(childIds.length).padStart(2, '0')}</span>
      </div>
      {!collapsed && (
        <div className="flex flex-col border-t border-rule" style={{ padding: COLUMN.pad, gap: COLUMN.gap, minHeight: COLUMN.minBody + COLUMN.pad * 2 }}>
          {childIds.map((cid, i) => (
            <div key={cid} className="relative">
              {drop === i && <DropLine />}
              <ElementView id={cid} inColumn />
            </div>
          ))}
          {drop !== null && drop >= childIds.length && <DropLine static />}
          {!childIds.length && drop === null && <div className="meta flex flex-1 items-center justify-center py-5 text-center">Arrastra tarjetas aquí</div>}
        </div>
      )}
    </div>
  )
}

function DropLine({ static: st }: { static?: boolean }) {
  return <div className={cx('h-[2px] rounded-none bg-signal', !st && 'absolute inset-x-0 -top-[6px]')} />
}

// ------------------------------------------------------------------ board card
export function BoardCard({ el }: CardProps<'board'>) {
  const board = useApp((s) => s.boards[el.data.boardId])
  const revision = useApp((s) => s.revision)
  const [preview, setPreview] = useState<{ count: number; image: string | null; types: string[] }>({ count: 0, image: null, types: [] })
  useEffect(() => {
    const repo = useApp.getState().repo
    if (!repo || !el.data.boardId) return
    let alive = true
    void repo.boardPreview(el.data.boardId).then((items) => {
      if (!alive) return
      const img = items.find((i) => i.type === 'image')
      setPreview({ count: items.length, image: img ? (img.data as { assetId: string }).assetId : null, types: items.slice(0, 9).map((i) => i.type) })
    })
    return () => {
      alive = false
    }
  }, [el.data.boardId, revision])
  const { url } = useAssetUrl(preview.image)
  const hex = accentHex(board?.color ?? el.color)
  if (!board) return <div className="card meta p-4">Tablero no disponible</div>
  return (
    <div className="group/board">
      <div className="card relative aspect-[4/3] w-full overflow-hidden">
        {/* plan & elevation guides */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-ink/15" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-ink/15" />
        <div className="absolute inset-x-[16%] inset-y-[20%] flex items-center justify-center overflow-hidden">
          {url ? (
            <img src={url} alt="" draggable={false} className="h-full w-full object-cover" />
          ) : preview.types.length ? (
            <div className="grid h-full w-full grid-cols-3 content-start gap-1 overflow-hidden p-1.5" style={{ background: hex ?? 'var(--oak)' }}>
              {preview.types.map((t, i) => (
                <div key={i} className={cx('h-3 border', hex ? 'border-black/40' : 'border-white/40', t === 'heading' && 'col-span-3 h-2', t === 'column' && 'row-span-2 h-[28px]')} />
              ))}
            </div>
          ) : (
            <div className="aspect-[3/4] h-full" style={{ background: hex ?? 'var(--oak)' }} />
          )}
        </div>
        <span className="meta absolute top-2 left-2.5">(Tablero)</span>
        <span className="meta absolute right-2.5 bottom-2">{preview.count === 0 ? 'Vacío' : `${preview.count >= 40 ? '40+' : preview.count} el.`}</span>
        <button
          data-no-drag
          title="Abrir tablero"
          onClick={() => void useApp.getState().openBoard(board.id)}
          className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center bg-ink text-paper opacity-0 transition group-hover/board:opacity-100"
        >
          <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="mt-1.5 flex items-baseline gap-2 border-t border-ink pt-1.5">
        <span className="wordmark shrink-0 text-[13px]">{(board.title || 'T').slice(0, 1)}</span>
        <span className="min-w-0 flex-1 truncate text-[14px] leading-tight font-semibold tracking-[-0.01em]">{board.title || 'Sin título'}</span>
      </div>
    </div>
  )
}
