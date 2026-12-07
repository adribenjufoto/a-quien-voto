import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { loadPdf } from '../../lib/pdf'
import { updateData } from '../../store/actions'
import { useApp } from '../../store/appStore'
import { useBoard } from '../../store/boardStore'
import { formatBytes } from '../../lib/text'
import { ColorTab } from './TextCards'
import type { CardProps } from './types'

/** PDF file: live preview of one page with page turning. Rendered locally with pdf.js. */
export function PdfCard({ el }: CardProps<'file'>) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ratio, setRatio] = useState(1.3)
  const pages = doc?.numPages ?? 0
  const page = Math.min(Math.max(1, el.data.page ?? 1), pages || 1)
  // Render sharper when zoomed in (quantised so zooming doesn't re-render constantly).
  const zoom = useBoard((s) => s.viewport.zoom)
  const quality = zoom <= 1.1 ? 1 : zoom <= 2.2 ? 2 : 3

  useEffect(() => {
    let alive = true
    setError(null)
    loadPdf(el.data.assetId)
      .then((d) => alive && setDoc(d))
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [el.data.assetId])

  useEffect(() => {
    if (!doc) return
    let task: RenderTask | null = null
    let alive = true
    void (async () => {
      const pg = await doc.getPage(page)
      if (!alive) return
      const base = pg.getViewport({ scale: 1 })
      setRatio(base.height / base.width)
      const px = Math.min(4000, el.w * Math.max(1, window.devicePixelRatio || 1) * quality)
      const vp = pg.getViewport({ scale: px / base.width })
      // draw off-screen first so the previous page stays visible while rendering
      const off = document.createElement('canvas')
      off.width = Math.round(vp.width)
      off.height = Math.round(vp.height)
      task = pg.render({ canvasContext: off.getContext('2d')!, viewport: vp })
      try {
        await task.promise
      } catch {
        return // cancelled
      }
      const c = canvasRef.current
      if (!alive || !c) return
      c.width = off.width
      c.height = off.height
      c.getContext('2d')!.drawImage(off, 0, 0)
    })()
    return () => {
      alive = false
      task?.cancel()
    }
  }, [doc, page, el.w, quality])

  const go = (d: number) => {
    const n = Math.min(Math.max(1, page + d), pages)
    if (n !== page) updateData(el.id, { page: n }, 'pdf-page')
  }
  const app = useApp.getState
  const btn = 'flex h-7 w-7 items-center justify-center rounded-full text-ink-3 hover:bg-ink/[0.06] hover:text-ink'

  return (
    <div className="card relative overflow-hidden">
      <ColorTab color={el.color} />
      <div className="group/pdf relative bg-surface-2" style={{ aspectRatio: `1 / ${ratio}` }}>
        {error ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-[13px] text-ink-3">
            <FileText size={22} />
            No se pudo mostrar el PDF
          </div>
        ) : (
          <canvas ref={canvasRef} className="block h-full w-full bg-white" />
        )}
        {!doc && !error && <div className="absolute inset-0 flex items-center justify-center text-[13px] text-ink-3">Cargando…</div>}
        {pages > 1 && (
          <>
            <button
              data-no-drag
              title="Página anterior"
              disabled={page <= 1}
              onClick={() => go(-1)}
              className="absolute top-1/2 left-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover/pdf:opacity-100 hover:bg-black/75 disabled:!opacity-0"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              data-no-drag
              title="Página siguiente"
              disabled={page >= pages}
              onClick={() => go(1)}
              className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover/pdf:opacity-100 hover:bg-black/75 disabled:!opacity-0"
            >
              <ChevronRight size={18} />
            </button>
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2.5 py-0.5 text-[12px] text-white tabular-nums" data-testid="pdf-page">
              {page} / {pages}
            </div>
          </>
        )}
      </div>
      <div className="flex items-center gap-2 border-t border-rule px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-medium">{el.data.name || 'Documento PDF'}</div>
          <div className="meta mt-0.5">
            PDF · {pages ? `${pages} ${pages === 1 ? 'página' : 'páginas'} · ` : ''}
            {formatBytes(el.data.size)}
          </div>
        </div>
        <button data-no-drag title="Abrir" className={btn} onClick={() => void app().platform?.openAsset(el.data.assetId, el.data.mime || 'application/pdf')}>
          <ArrowUpRight size={14} />
        </button>
        <button
          data-no-drag
          title="Guardar una copia"
          className={btn}
          onClick={async () => {
            const p = app().platform
            const bytes = await p?.assets.get(el.data.assetId)
            if (p && bytes) await p.saveFile(el.data.name, bytes)
          }}
        >
          <Download size={14} />
        </button>
      </div>
    </div>
  )
}
