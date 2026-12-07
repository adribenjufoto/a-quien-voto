import { FileText } from 'lucide-react'
import { useApp } from '../../store/appStore'
import { htmlToText } from '../../lib/text'
import { countWords } from '../../components/ScriptView'
import { ColorTab } from './TextCards'
import type { CardProps } from './types'

/** Canvas preview of a long document: title and its opening lines. Opens full-page. */
export function DocCard({ el }: CardProps<'doc'>) {
  const d = el.data
  const words = countWords(d.html)
  const text = htmlToText(d.html).trim()
  return (
    <div className="card relative">
      <ColorTab color={el.color} />
      <div className="flex items-center justify-between px-4 pt-3">
        <span className="meta">(Documento)</span>
        <span className="meta">{words ? `${words} pal.` : ''}</span>
      </div>
      <div className="display px-4 pt-2 text-[24px] leading-tight">{d.title || <span className="text-ink-3">Sin título</span>}</div>
      <div className="relative px-4 pt-2">
        <p className="line-clamp-6 text-[15px] leading-snug whitespace-pre-line text-ink-2">{text || <span className="text-ink-3">Documento en blanco. Ábrelo para escribir.</span>}</p>
        {text.length > 260 && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-surface to-transparent" />}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-rule px-4 py-2.5">
        <span className="meta">{words ? `${Math.max(1, Math.round(words / 230))} min de lectura` : ''}</span>
        <button
          data-no-drag
          onClick={() => useApp.setState({ pageOpen: el.id })}
          className="inline-flex h-7 items-center gap-1.5 rounded-full bg-ink px-3 text-[14.5px] font-medium text-paper hover:opacity-85"
        >
          <FileText size={13} /> Abrir
        </button>
      </div>
    </div>
  )
}
