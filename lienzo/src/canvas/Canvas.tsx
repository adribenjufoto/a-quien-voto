import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useBoard } from '../store/boardStore'
import { useApp } from '../store/appStore'
import { computeRects } from './layout'
import { ElementView } from './ElementView'
import { ConnectionsOverlay, ConnectionsSvg } from './ConnectionsLayer'
import { Minimap } from './Minimap'
import { DRAG_TYPE, Toolbar } from './Toolbar'
import { CREATE_ITEMS } from './toolbarItems'
import { startMarquee, startPan, toWorld } from './interactions'
import { openCanvasMenu } from './menus'
import { addElement, addFiles, addTextContent, zoomTo, zoomToFit } from '../store/actions'
import { rectsIntersect, type Rect } from '../lib/geometry'
import { useCanvasShortcuts } from './shortcuts'
import { ZoomControls } from './ZoomControls'
import { cx } from '../components/ui'

export function Canvas() {
  const rootRef = useRef<HTMLDivElement>(null)
  const boardId = useBoard((s) => s.boardId)
  const loading = useBoard((s) => s.loading)
  const viewport = useBoard((s) => s.viewport)
  // Crisp text at any zoom: the world layer is only promoted to a GPU texture while it is
  // moving; once it settles it is repainted (vector text) at the real scale.
  const worldRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const w = worldRef.current
    if (!w) return
    w.style.willChange = 'transform'
    const t = setTimeout(() => (w.style.willChange = 'auto'), 160)
    return () => clearTimeout(t)
  }, [viewport.x, viewport.y, viewport.zoom])
  const guides = useBoard((s) => s.guides)
  const [box, setBox] = useState<Rect | null>(null)
  const [size, setSize] = useState({ w: 1200, h: 800 })
  const [grabbing, setGrabbing] = useState(false)
  const space = useCanvasShortcuts()
  const isEmpty = useBoard((s) => Object.keys(s.elements).length === 0)

  // Track canvas size for culling.
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  // First visit of a board: frame its content.
  const framed = useRef<string | null>(null)
  useEffect(() => {
    if (!boardId || loading || framed.current === boardId) return
    framed.current = boardId
    const b = useApp.getState().boards[boardId]
    if (b?.viewport) return
    requestAnimationFrame(() => {
      if (Object.keys(useBoard.getState().elements).length) zoomToFit()
      else {
        const el = rootRef.current
        useBoard.getState().setViewport({ x: (el?.clientWidth ?? 1200) / 2, y: (el?.clientHeight ?? 800) / 3, zoom: 1 })
      }
    })
  }, [boardId, loading])

  // Persist viewport per board.
  useEffect(() => {
    if (boardId && !loading) useApp.getState().saveViewport(boardId, viewport)
  }, [boardId, loading, viewport])

  // Wheel: scroll pans, pinch / ctrl+wheel zooms around the pointer.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('[data-scrollable]')) return
      e.preventDefault()
      const s = useBoard.getState()
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025) * (e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 50 ? 4 : 1))
        zoomTo(s.viewport.zoom * factor, { sx: e.clientX - r.left, sy: e.clientY - r.top })
      } else {
        const k = e.deltaMode === 1 ? 20 : 1
        const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
        const dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY
        s.setViewport({ ...s.viewport, x: s.viewport.x - dx * k, y: s.viewport.y - dy * k })
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // Culling: only render cards near the visible area (quantised to avoid churn while panning).
  const q = 300
  const view = useMemo(() => {
    const z = viewport.zoom
    const x = Math.floor(-viewport.x / z / q) * q
    const y = Math.floor(-viewport.y / z / q) * q
    return { x: x - 600 / z, y: y - 600 / z, w: size.w / z + q + 1200 / z, h: size.h / z + q + 1200 / z }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Math.floor(-viewport.x / viewport.zoom / q), Math.floor(-viewport.y / viewport.zoom / q), viewport.zoom, size.w, size.h])

  const visibleIds = useBoard(
    useShallow((s) => {
      const rects = computeRects(s.elements, s.measured)
      return Object.values(s.elements)
        .filter((e) => !e.parentId && (rectsIntersect(rects.get(e.id)!, view) || s.selected.includes(e.id) || !s.measured[e.id]))
        .sort((a, b) => a.z - b.z)
        .map((e) => e.id)
    }),
  )

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    const pos = toWorld(e.clientX, e.clientY)
    const type = e.dataTransfer.getData(DRAG_TYPE)
    if (type) return CREATE_ITEMS.find((c) => c.id === type)?.create(pos)
    const files = [...e.dataTransfer.files]
    if (files.length) {
      // dropped on a column / mosaic: the files go inside it
      const s = useBoard.getState()
      const rects = computeRects(s.elements, s.measured)
      const col = Object.values(s.elements)
        .filter((c) => c.type === 'column' && !c.parentId && !(c.data as { collapsed: boolean }).collapsed)
        .sort((a, b) => b.z - a.z)
        .find((c) => {
          const r = rects.get(c.id)
          return r && pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h
        })
      return void addFiles(files, pos, { columnId: col?.id })
    }
    const text = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')
    if (text) await addTextContent(text.split('\n')[0], pos)
  }

  const z = viewport.zoom
  const gridSize = 24 * z * (z < 0.35 ? 4 : z < 0.7 ? 2 : 1)

  return (
    <div
      ref={rootRef}
      data-canvas-root
      className={cx('canvas-root h-full w-full', (space || grabbing) && 'cursor-grab', grabbing && '!cursor-grabbing')}
      onPointerDownCapture={(e) => {
        if (e.button === 1 || (space && e.button === 0)) {
          e.preventDefault()
          e.stopPropagation()
          startPan(e, setGrabbing)
        }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        ;(document.activeElement as HTMLElement | null)?.blur?.()
        startMarquee(e, setBox)
      }}
      onDoubleClick={(e) => {
        if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.world) return
        addElement('note', (() => {
          const p = toWorld(e.clientX, e.clientY)
          return { x: p.x - 130, y: p.y - 20 }
        })(), {}, { edit: true, center: false })
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        openCanvasMenu(e.clientX, e.clientY, toWorld(e.clientX, e.clientY))
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(e) => void onDrop(e)}
    >
      <div className="canvas-grid" style={{ backgroundSize: `${gridSize}px ${gridSize}px`, backgroundPosition: `${viewport.x}px ${viewport.y}px` }} />
      <div ref={worldRef} data-world="1" className="absolute top-0 left-0 origin-top-left" style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${z})` }}>
        <ConnectionsSvg />
        {visibleIds.map((id) => (
          <ElementView key={id} id={id} />
        ))}
        <ConnectionsOverlay />
        {guides.map((g, i) => (
          <div
            key={i}
            className="pointer-events-none absolute bg-signal"
            style={g.axis === 'x' ? { left: g.pos, top: g.from, width: 1 / z, height: g.to - g.from } : { top: g.pos, left: g.from, height: 1 / z, width: g.to - g.from }}
          />
        ))}
        {box && <div className="pointer-events-none absolute border border-signal bg-signal-soft" style={{ left: box.x, top: box.y, width: box.w, height: box.h, borderWidth: 1 / z }} />}
      </div>

      {isEmpty && !loading && <EmptyHint />}
      <Toolbar />
      <ZoomControls />
      <Minimap />
    </div>
  )
}

function EmptyHint() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div className="fade-in max-w-sm text-center">
        <div className="meta mb-3">Tablero vacío</div>
        <div className="display text-[44px] text-ink-2">Empieza por una idea.</div>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-3">
          Doble clic para escribir una nota · arrastra elementos desde la barra izquierda · suelta imágenes, vídeos o enlaces · clic derecho para más opciones.
        </p>
      </div>
    </div>
  )
}
