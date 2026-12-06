import { memo, useMemo, useState } from 'react'
import { useBoard } from '../store/boardStore'
import { computeRects } from './layout'
import { unionRects } from '../lib/geometry'
import { accentHex } from '../lib/colors'
import { canvasEl } from './interactions'
import { Map as MapIcon, X } from 'lucide-react'

const W = 200
const H = 128

export const Minimap = memo(function Minimap() {
  const [open, setOpen] = useState(true)
  const elements = useBoard((s) => s.elements)
  const measured = useBoard((s) => s.measured)
  const viewport = useBoard((s) => s.viewport)
  const rects = computeRects(elements, measured)
  const cv = canvasEl()
  const vw = (cv?.clientWidth ?? 1200) / viewport.zoom
  const vh = (cv?.clientHeight ?? 800) / viewport.zoom
  const view = { x: -viewport.x / viewport.zoom, y: -viewport.y / viewport.zoom, w: vw, h: vh }
  const tops = useMemo(() => [...rects].filter(([id]) => !elements[id]?.parentId), [rects, elements])
  const content = useMemo(() => unionRects(tops.map(([, r]) => r)), [tops])
  const bounds = unionRects([view, ...(content ? [content] : [])])!
  const pad = 40
  const scale = Math.min(W / (bounds.w + pad * 2), H / (bounds.h + pad * 2))
  const ox = (W - bounds.w * scale) / 2 - bounds.x * scale
  const oy = (H - bounds.h * scale) / 2 - bounds.y * scale

  // Content rects only change with the elements, not with the viewport: memoise them in world units.
  const contentLayer = useMemo(
    () =>
      tops.map(([id, r]) => {
        const el = elements[id]
        const fill = el.type === 'column' ? 'var(--rule-2)' : el.type === 'heading' || el.type === 'divider' ? 'var(--ink-3)' : (accentHex(el.color) ?? 'var(--ink-3)')
        return <rect key={id} x={r.x} y={r.y} width={r.w} height={r.h} fill={fill} opacity={0.55} vectorEffect="non-scaling-stroke" />
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [elements, measured],
  )

  if (!open)
    return (
      <button title="Mostrar minimapa" onClick={() => setOpen(true)} className="absolute right-4 bottom-4 z-20 flex h-9 w-9 items-center justify-center rounded-[5px] border border-rule bg-surface text-ink-2 shadow-card hover:text-ink">
        <MapIcon size={15} />
      </button>
    )

  const goto = (e: React.PointerEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect()
    const move = (cx: number, cy: number) => {
      const wx = (cx - r.left - ox) / scale
      const wy = (cy - r.top - oy) / scale
      const s = useBoard.getState()
      s.setViewport({ ...s.viewport, x: -(wx - vw / 2) * s.viewport.zoom, y: -(wy - vh / 2) * s.viewport.zoom })
    }
    move(e.clientX, e.clientY)
    const mv = (ev: PointerEvent) => move(ev.clientX, ev.clientY)
    const up = () => {
      window.removeEventListener('pointermove', mv)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', mv)
    window.addEventListener('pointerup', up)
  }

  return (
    <div className="group/mm absolute right-4 bottom-4 z-20 overflow-hidden rounded-[5px] border border-rule bg-surface/90 shadow-card backdrop-blur" onPointerDown={(e) => e.stopPropagation()}>
      <button title="Ocultar minimapa" onClick={() => setOpen(false)} className="absolute top-1 right-1 z-10 flex h-5 w-5 items-center justify-center rounded-[3px] text-ink-3 opacity-0 transition group-hover/mm:opacity-100 hover:text-ink">
        <X size={12} />
      </button>
      <svg width={W} height={H} onPointerDown={goto} className="block cursor-crosshair">
        <g transform={`translate(${ox} ${oy}) scale(${scale})`}>{contentLayer}</g>
        <rect x={ox + view.x * scale} y={oy + view.y * scale} width={view.w * scale} height={view.h * scale} fill="none" stroke="var(--signal)" strokeWidth={1.25} rx={2} />
      </svg>
    </div>
  )
})
