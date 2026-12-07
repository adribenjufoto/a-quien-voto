import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { ListTree, X } from 'lucide-react'
import { useBoard } from '../store/boardStore'
import { updateData } from '../store/actions'
import { DocEditor, FormatBar } from './RichText'
import { countWords } from './ScriptView'
import { Button, IconButton, cx } from './ui'
import type { BoardElement } from '../model/types'

type Doc = BoardElement<'doc'>
type Heading = { level: number; text: string; pos: number }

/** Reading pace for the estimate (words per minute). */
const READ_WPM = 230

/**
 * Full-page document (like Google Docs / Word) for long writing: a title, a page with
 * formatting and an index built from the headings to jump around.
 */
export function DocView({ elementId, onClose }: { elementId: string; onClose: () => void }) {
  const el = useBoard((s) => s.elements[elementId]) as Doc | undefined
  const [editor, setEditor] = useState<Editor | null>(null)
  const [outline, setOutline] = useState(true)
  const [headings, setHeadings] = useState<Heading[]>([])
  const titleRef = useRef<HTMLTextAreaElement>(null)

  // keep the index in sync with the text
  useEffect(() => {
    if (!editor) return
    const read = () => {
      const list: Heading[] = []
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading') list.push({ level: node.attrs.level as number, text: node.textContent, pos })
        return node.type.name !== 'heading'
      })
      setHeadings(list)
    }
    read()
    editor.on('update', read)
    return () => {
      editor.off('update', read)
    }
  }, [editor])

  // grow the title box with its text
  useEffect(() => {
    const t = titleRef.current
    if (!t) return
    t.style.height = '0px'
    t.style.height = `${t.scrollHeight}px`
  }, [el?.data.title])

  if (!el) return <div className="meta p-10">Este documento ya no existe.</div>
  const d = el.data
  const words = countWords(d.html)
  const jump = (h: Heading) => {
    if (!editor) return
    const dom = editor.view.nodeDOM(h.pos) as HTMLElement | null
    dom?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    editor.chain().focus().setTextSelection(h.pos + 1).run()
  }

  return (
    <div className="flex h-full bg-paper-2" onPointerDown={(e) => e.stopPropagation()}>
      {outline && (
        <aside className="scroll-thin hidden w-[260px] shrink-0 overflow-y-auto border-r border-rule bg-paper px-4 py-6 lg:block" data-scrollable>
          <div className="meta mb-3">(Índice)</div>
          {headings.length ? (
            <nav className="space-y-0.5" aria-label="Índice del documento">
              {headings.map((h, i) => (
                <button
                  key={i}
                  onClick={() => jump(h)}
                  className={cx('block w-full truncate rounded-md px-2 py-1 text-left text-ink-2 hover:bg-ink/[0.05] hover:text-ink', h.level === 1 ? 'text-[15px] font-semibold' : h.level === 2 ? 'pl-4 text-[14.5px]' : 'pl-7 text-[14px]')}
                >
                  {h.text || <span className="text-ink-3">Sin título</span>}
                </button>
              ))}
            </nav>
          ) : (
            <p className="text-[14px] leading-relaxed text-ink-3">Usa los botones de título de la barra (título grande, título y subtítulo) para dividir el texto en capítulos y apartados; aparecerán aquí para saltar entre ellos.</p>
          )}
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-4 border-b border-rule bg-paper px-6">
          <span className="meta">(Documento)</span>
          <span className="truncate text-[15px] font-medium">{d.title || 'Sin título'}</span>
          <span className="meta shrink-0">
            {words} palabras{words ? ` · ${Math.max(1, Math.round(words / READ_WPM))} min de lectura` : ''}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <Button variant={outline ? 'primary' : 'outline'} onClick={() => setOutline(!outline)}>
              <ListTree size={14} /> Índice
            </Button>
            <IconButton label="Cerrar documento" onClick={onClose}>
              <X size={16} />
            </IconButton>
          </div>
        </header>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto" data-scrollable>
          <div className="mx-auto max-w-[860px] px-6 py-8">
            <div className="rounded-[var(--radius-card)] bg-surface shadow-card">
              {editor && <DocToolbar editor={editor} />}
              <div className="min-h-[80vh] px-16 pt-12 pb-24">
                <textarea
                  ref={titleRef}
                  rows={1}
                  value={d.title}
                  placeholder="Título"
                  onChange={(e) => updateData<'doc'>(el.id, { title: e.target.value }, 'doc-title')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      editor?.commands.focus('start')
                    }
                  }}
                  className="display mb-6 block w-full resize-none overflow-hidden bg-transparent text-[44px] leading-[1.05] outline-none placeholder:text-ink-3"
                />
                <DocEditor
                  html={d.html}
                  autofocus={!!d.title && !d.html}
                  className="rt rt-doc"
                  placeholder="Empieza a escribir…"
                  onChange={(html) => updateData<'doc'>(el.id, { html }, 'doc-body')}
                  onReady={setEditor}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function DocToolbar({ editor }: { editor: Editor }) {
  const [, force] = useState(0)
  useEffect(() => {
    const on = () => force((n) => n + 1)
    editor.on('transaction', on)
    return () => {
      editor.off('transaction', on)
    }
  }, [editor])
  return (
    <div className="sticky top-0 z-10 rounded-t-[var(--radius-card)] border-b border-rule bg-surface/95 backdrop-blur">
      <FormatBar editor={editor} className="flex flex-wrap items-center gap-0.5 px-3 py-1.5" />
    </div>
  )
}
