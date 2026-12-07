import { useCallback, useEffect, useRef } from 'react'
import { RichTextEditor } from '../../components/RichText'
import { updateData } from '../../store/actions'
import { useBoard } from '../../store/boardStore'
import { accentHex } from '../../lib/colors'
import type { CardProps } from './types'
import { cx } from '../../components/ui'
import { htmlToText } from '../../lib/text'

const stopEditing = () => useBoard.getState().setEditing(null)

export function ColorTab({ color }: { color: string | null }) {
  const hex = accentHex(color)
  if (!hex) return null
  return <div className="absolute top-0 left-4 h-[5px] w-10 rounded-b-full" style={{ background: hex }} />
}

export function NoteCard({ el, editing }: CardProps<'note'>) {
  const onChange = useCallback((html: string) => updateData<'note'>(el.id, { html }, 'html'), [el.id])
  return (
    <div className="card relative px-4 py-3.5">
      <ColorTab color={el.color} />
      {editing ? (
        <RichTextEditor html={el.data.html} onChange={onChange} onExit={stopEditing} />
      ) : htmlToText(el.data.html) || /<(img|hr)/.test(el.data.html) ? (
        <div className="rt pointer-events-none" dangerouslySetInnerHTML={{ __html: el.data.html }} />
      ) : (
        <div className="rt text-ink-3">Escribe aquí…</div>
      )}
    </div>
  )
}

/** Auto-growing textarea that commits on every change (undo merges keystrokes). */
export function AutoText({ value, onChange, className, placeholder, autoFocus, onEnter, rows = 1 }: { value: string; onChange: (v: string) => void; className?: string; placeholder?: string; autoFocus?: boolean; onEnter?: () => void; rows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const t = ref.current
    if (!t) return
    t.style.height = '0px'
    t.style.height = `${t.scrollHeight}px`
  }, [value])
  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus()
      ref.current.setSelectionRange(ref.current.value.length, ref.current.value.length)
    }
  }, [autoFocus])
  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') stopEditing()
        if (e.key === 'Enter' && !e.shiftKey && onEnter) {
          e.preventDefault()
          onEnter()
        }
      }}
      className={cx('block w-full resize-none overflow-hidden bg-transparent outline-none', className)}
    />
  )
}

const HEADING_CLASS = {
  1: 'display text-[64px] leading-[0.94]',
  2: 'display text-[40px] leading-[0.98]',
  3: 'text-[13.5px] font-medium text-ink-2 before:content-["("] after:content-[")"]',
} as const

export function HeadingCard({ el, editing }: CardProps<'heading'>) {
  const cls = HEADING_CLASS[el.data.level]
  const hex = accentHex(el.color)
  return (
    <div className="relative py-1" style={hex ? { color: hex } : undefined}>
      {editing ? (
        <AutoText autoFocus value={el.data.text} onChange={(text) => updateData<'heading'>(el.id, { text }, 'text')} onEnter={stopEditing} placeholder="Encabezado" className={cls} />
      ) : (
        <div className={cx(cls, 'whitespace-pre-wrap break-words', !el.data.text && 'text-ink-3')}>{el.data.text || 'Encabezado'}</div>
      )}
    </div>
  )
}

export function DividerCard({ el, editing }: CardProps<'divider'>) {
  const hex = accentHex(el.color) ?? 'var(--ink)'
  return (
    <div className="flex items-center gap-3 py-3">
      {editing ? (
        <input
          autoFocus
          data-no-drag
          value={el.data.label}
          placeholder="Etiqueta"
          onChange={(e) => updateData<'divider'>(el.id, { label: e.target.value }, 'label')}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === 'Escape') && stopEditing()}
          className="meta w-40 bg-transparent text-ink outline-none"
        />
      ) : (
        el.data.label && <span className="meta shrink-0 text-ink">{el.data.label}</span>
      )}
      <div className="h-px flex-1" style={{ background: hex }} />
    </div>
  )
}

const LANGS = ['text', 'javascript', 'typescript', 'python', 'html', 'css', 'json', 'bash', 'sql', 'markdown']

export function CodeCard({ el, editing }: CardProps<'code'>) {
  return (
    <div className="card relative overflow-hidden">
      <ColorTab color={el.color} />
      <div className="flex items-center justify-between border-b border-rule px-3 py-1.5">
        {editing ? (
          <select data-no-drag value={el.data.language} onChange={(e) => updateData<'code'>(el.id, { language: e.target.value })} className="meta bg-transparent text-ink-2 outline-none">
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        ) : (
          <span className="meta">{el.data.language}</span>
        )}
        <span className="meta">{el.data.code.split('\n').length} líneas</span>
      </div>
      {editing ? (
        <textarea
          autoFocus
          data-no-drag
          spellCheck={false}
          value={el.data.code}
          onChange={(e) => updateData<'code'>(el.id, { code: e.target.value }, 'code')}
          onKeyDown={(e) => {
            if (e.key === 'Escape') stopEditing()
            if (e.key === 'Tab') {
              e.preventDefault()
              const t = e.currentTarget
              const { selectionStart: a, selectionEnd: b, value } = t
              updateData<'code'>(el.id, { code: value.slice(0, a) + '  ' + value.slice(b) }, 'code')
              requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2))
            }
          }}
          className="block min-h-[120px] w-full resize-y bg-surface-2 px-3 py-2.5 font-mono text-[13.5px] leading-[1.6] outline-none"
          style={{ height: Math.max(120, el.data.code.split('\n').length * 19.2 + 24) }}
        />
      ) : (
        <pre className="scroll-thin overflow-x-auto bg-surface-2 px-3 py-2.5 font-mono text-[13.5px] leading-[1.6] whitespace-pre">{el.data.code || <span className="text-ink-3">// código</span>}</pre>
      )}
    </div>
  )
}
