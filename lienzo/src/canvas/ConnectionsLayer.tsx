import { memo, useEffect, useRef } from 'react'
import { useBoard } from '../store/boardStore'
import { computeRects } from './layout'
import { connectionGeometry } from './connGeometry'
import { accentHex } from '../lib/colors'
import { center, rectEdgePoint } from '../lib/geometry'
import { startCurveDrag, startEndpointDrag, updateConnectionLabel } from './interactions'
import { openConnectionMenu } from './menus'
import type { Connection } from '../model/types'

/** SVG strokes, drawn beneath the cards. */
export const ConnectionsSvg = memo(function ConnectionsSvg() {
  const connections = useBoard((s) => s.connections)
  const elements = useBoard((s) => s.elements)
  const measured = useBoard((s) => s.measured)
  const selectedConn = useBoard((s) => s.selectedConn)
  const draft = useBoard((s) => s.connectDraft)
  const rects = computeRects(elements, measured)

  let draftPath: string | null = null
  if (draft) {
    const r = rects.get(draft.fromId)
    const target = draft.overId ? rects.get(draft.overId) : null
    if (r) {
      const end = target ? rectEdgePoint(target, center(r).x, center(r).y) : { x: draft.x, y: draft.y }
      const start = rectEdgePoint(r, end.x, end.y)
      draftPath = `M${start.x},${start.y} L${end.x},${end.y}`
    }
  }

  return (
    <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width={1} height={1}>
      {Object.values(connections).map((c) => {
        const g = connectionGeometry(c, rects)
        if (!g) return null
        const sel = c.id === selectedConn
        const color = sel ? 'var(--signal)' : (accentHex(c.color) ?? 'var(--ink-2)')
        return (
          <g key={c.id}>
            <path
              d={g.path}
              fill="none"
              stroke="transparent"
              strokeWidth={16}
              className="pointer-events-[stroke]"
              style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
              onPointerDown={(e) => {
                e.stopPropagation()
                useBoard.getState().selectConnection(c.id)
              }}
              onDoubleClick={(e) => {
                e.stopPropagation()
                useBoard.getState().set({ editingId: c.id, selectedConn: c.id })
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                e.stopPropagation()
                useBoard.getState().selectConnection(c.id)
                openConnectionMenu(e.clientX, e.clientY, c)
              }}
            />
            <path className="connection-path" d={g.path} fill="none" stroke={color} strokeWidth={sel ? 2 : 1.5} strokeLinecap="round" strokeDasharray={c.dashed ? '6 6' : undefined} />
            {g.headEnd && <path d={g.headEnd} fill={color} />}
            {g.headStart && <path d={g.headStart} fill={color} />}
          </g>
        )
      })}
      {draftPath && <path d={draftPath} fill="none" stroke="var(--signal)" strokeWidth={1.5} strokeDasharray="5 5" />}
    </svg>
  )
})

/** Labels and the handles of the selected connection (above the cards). */
export const ConnectionsOverlay = memo(function ConnectionsOverlay() {
  const connections = useBoard((s) => s.connections)
  const elements = useBoard((s) => s.elements)
  const measured = useBoard((s) => s.measured)
  const selectedConn = useBoard((s) => s.selectedConn)
  const editingId = useBoard((s) => s.editingId)
  const zoom = useBoard((s) => s.viewport.zoom)
  const rects = computeRects(elements, measured)
  const sel = selectedConn ? connections[selectedConn] : null
  const g = sel ? connectionGeometry(sel, rects) : null
  const hs = 10 / zoom
  return (
    <>
      {Object.values(connections).map((c) => {
        if (!c.label && editingId !== c.id) return null
        const cg = connectionGeometry(c, rects)
        if (!cg) return null
        return <Label key={c.id} c={c} x={cg.mid.x} y={cg.mid.y} editing={editingId === c.id} />
      })}
      {sel && g && (
        <>
          {(['from', 'to'] as const).map((end) => {
            const p = end === 'from' ? g.a : g.b
            return (
              <div
                key={end}
                title="Arrastra para reconectar"
                onPointerDown={(e) => startEndpointDrag(e, sel.id, end)}
                className="absolute rounded-none border-[1.5px] border-signal bg-surface"
                style={{ left: p.x - hs / 2, top: p.y - hs / 2, width: hs, height: hs, cursor: 'move', zIndex: 5 }}
              />
            )
          })}
          {!sel.label && editingId !== sel.id && (
            <div
              title="Arrastra para curvar · doble clic para etiquetar"
              onPointerDown={(e) => startCurveDrag(e, sel.id, g.a, g.b)}
              onDoubleClick={(e) => {
                e.stopPropagation()
                useBoard.getState().set({ editingId: sel.id })
              }}
              className="absolute rounded-none bg-signal"
              style={{ left: g.mid.x - hs / 2, top: g.mid.y - hs / 2, width: hs, height: hs, cursor: 'grab', zIndex: 5 }}
            />
          )}
        </>
      )}
    </>
  )
})

function Label({ c, x, y, editing }: { c: Connection; x: number; y: number; editing: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (editing) ref.current?.select()
  }, [editing])
  const selected = useBoard((s) => s.selectedConn === c.id)
  const rects = useBoard((s) => computeRects(s.elements, s.measured))
  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: x, top: y, zIndex: 4 }}
      onPointerDown={(e) => {
        e.stopPropagation()
        useBoard.getState().selectConnection(c.id)
        if (!editing) {
          const g = connectionGeometry(c, rects)
          if (g) startCurveDrag(e, c.id, g.a, g.b)
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        useBoard.getState().set({ editingId: c.id, selectedConn: c.id })
      }}
    >
      {editing ? (
        <input
          ref={ref}
          autoFocus
          value={c.label}
          placeholder="Etiqueta"
          onChange={(e) => updateConnectionLabel(c.id, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') useBoard.getState().set({ editingId: null })
          }}
          onBlur={() => useBoard.getState().set({ editingId: null })}
          className="w-36 rounded-none border border-signal bg-surface px-2 py-1 text-center text-[13.5px] shadow-card outline-none"
        />
      ) : (
        <div className={`rounded-none border bg-surface px-2.5 py-0.5 text-[13.5px] whitespace-nowrap shadow-card ${selected ? 'border-signal' : 'border-rule'}`}>{c.label}</div>
      )}
    </div>
  )
}
