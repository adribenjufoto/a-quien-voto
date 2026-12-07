import { ScrollText } from 'lucide-react'
import { useApp } from '../../store/appStore'
import { htmlToText } from '../../lib/text'
import { countWords } from '../../components/ScriptView'
import type { CardProps } from './types'

/** Canvas preview of a script; the document itself opens full-page. */
export function ScriptCard({ el }: CardProps<'script'>) {
  const d = el.data
  const words = countWords(d.draft) + d.sections.reduce((n, s) => n + countWords(s.html), 0)
  const filled = d.sections.filter((s) => htmlToText(s.html).trim()).length
  const preview = htmlToText(d.draft || d.sections.map((s) => s.html).join(' ')).slice(0, 220)
  return (
    <div className="card relative">
      <div className="flex items-center justify-between px-4 pt-3">
        <span className="meta">(Guion)</span>
        <span className="meta">{words} pal.</span>
      </div>
      <div className="display px-4 pt-2 text-[26px]">Guion</div>
      <p className="px-4 pt-2 text-[15.5px] leading-snug text-ink-2">{preview || <span className="text-ink-3">Hoja en blanco. Ábrelo para escribir.</span>}</p>
      <div className="mt-3 flex items-center justify-between border-t border-rule px-4 py-2.5">
        <span className="meta">
          Estructura {filled}/{d.sections.length}
        </span>
        <button
          data-no-drag
          onClick={() => useApp.setState({ scriptOpen: el.id })}
          className="inline-flex h-7 items-center gap-1.5 rounded-full bg-ink px-3 text-[14.5px] font-medium text-paper hover:opacity-85"
        >
          <ScrollText size={13} /> Abrir guion
        </button>
      </div>
    </div>
  )
}
