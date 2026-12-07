import { memo, useEffect, useLayoutEffect, useRef } from 'react'
import { useBoard } from '../store/boardStore'
import { useApp } from '../store/appStore'
import { RENDERERS, EDITABLE } from './elements/registry'
import { startConnect, startElementDrag, startResize } from './interactions'
import { openElementMenu } from './menus'
import { cx } from '../components/ui'
import { Lock } from 'lucide-react'
import type { AnyElement } from '../model/types'
import type { CardProps } from './elements/types'

const seen = new Set<string>()

export const activate = (el: AnyElement) => {
  if (el.type === 'board') return void useApp.getState().openBoard((el.data as { boardId: string }).boardId)
  if (el.type === 'videoProject') return useApp.setState({ projectDrawer: { elementId: el.id, boardId: el.boardId } })
  if (el.type === 'script' || el.type === 'doc') return useApp.setState({ pageOpen: el.id })
  if (EDITABLE.has(el.type) && !el.locked) useBoard.getState().setEditing(el.id)
}

/** Positions one element on the canvas (or inside a column) and wires its interactions. */
export const ElementView = memo(function ElementView({ id, inColumn = false }: { id: string; inColumn?: boolean }) {
  const el = useBoard((s) => s.elements[id])
  const selected = useBoard((s) => s.selected.includes(id))
  const single = useBoard((s) => s.selected.length === 1)
  const editing = useBoard((s) => s.editingId === id)
  const dragging = useBoard((s) => s.dragging && s.selected.includes(id))
  const connectTarget = useBoard((s) => s.connectDraft?.overId === id)
  const ref = useRef<HTMLDivElement>(null)
  const isNew = useRef(!seen.has(id) && el && Date.now() - el.createdAt < 1500)

  useEffect(() => {
    seen.add(id)
  }, [id])

  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const report = () => useBoard.getState().setMeasured(id, node.offsetWidth, node.offsetHeight)
    report()
    const ro = new ResizeObserver(report)
    ro.observe(node)
    return () => ro.disconnect()
  }, [id])

  if (!el) return null
  const Body = RENDERERS[el.type] as React.ComponentType<CardProps>
  const transparent = el.type === 'heading' || el.type === 'divider'
  return (
    <div
      ref={ref}
      data-el-id={id}
      className={cx(
        inColumn ? 'relative w-full' : 'el-wrap',
        selected && 'is-selected',
        dragging && 'is-dragging',
        isNew.current && 'el-enter',
        editing && 'is-editing',
      )}
      style={inColumn ? undefined : { transform: `translate(${el.x}px, ${el.y}px)`, width: el.w, zIndex: dragging || editing ? 2 : undefined }}
      onPointerDown={(e) => startElementDrag(e, id)}
      onDoubleClick={(e) => {
        e.stopPropagation()
        if (!editing) activate(el)
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!useBoard.getState().selected.includes(id)) useBoard.getState().select([id])
        openElementMenu(e.clientX, e.clientY, id)
      }}
    >
      <div className={cx(transparent && selected && 'rounded-none bg-signal-soft/40')}>
        <Body el={el} editing={editing} selected={selected} inColumn={inColumn} />
      </div>
      <div className={cx('el-outline', connectTarget && '!opacity-100 !border-dashed')} />
      {el.locked && selected && (
        <div className="absolute -top-2.5 -left-2.5 flex h-5 w-5 items-center justify-center rounded-none bg-ink text-paper">
          <Lock size={10} />
        </div>
      )}
      {!inColumn && selected && single && !editing && !el.locked && (
        <div
          className="el-handle absolute -right-[7px] -bottom-[7px] h-3.5 w-3.5 cursor-nwse-resize rounded-none border-[1.5px] border-signal bg-surface"
          onPointerDown={(e) => startResize(e, id)}
          title="Redimensionar"
        />
      )}
      {!editing && !useBoard.getState().dragging && (
        <div
          className="el-handle absolute top-1/2 -right-[22px] flex h-5 w-5 -translate-y-1/2 cursor-crosshair items-center justify-center"
          onPointerDown={(e) => startConnect(e, id)}
          title="Arrastra para conectar"
        >
          <div className="h-2.5 w-2.5 rounded-none border-[1.5px] border-ink-2 bg-surface transition-transform hover:scale-125 hover:border-signal" />
        </div>
      )}
    </div>
  )
})
