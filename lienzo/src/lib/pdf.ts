import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useApp } from '../store/appStore'

/** True when a stored file is a PDF (some systems give an empty mime type). */
export const isPdf = (name: string, mime: string) => mime === 'application/pdf' || /\.pdf$/i.test(name)

// pdf.js is loaded on demand (legacy build: works on older macOS WebKit) and runs
// entirely locally — the worker is bundled with the app.
let lib: Promise<typeof import('pdfjs-dist')> | null = null
function pdfjs() {
  lib ??= Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]).then(([m, w]) => {
    m.GlobalWorkerOptions.workerSrc = w.default
    return m as unknown as typeof import('pdfjs-dist')
  })
  return lib
}

const docs = new Map<string, Promise<PDFDocumentProxy>>()

/** Opens (and caches) the PDF stored as `assetId`. */
export function loadPdf(assetId: string): Promise<PDFDocumentProxy> {
  let p = docs.get(assetId)
  if (!p) {
    p = (async () => {
      const bytes = await useApp.getState().platform?.assets.get(assetId)
      if (!bytes) throw new Error('Archivo no encontrado')
      const m = await pdfjs()
      return m.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: false }).promise
    })()
    p.catch(() => docs.delete(assetId))
    docs.set(assetId, p)
  }
  return p
}
