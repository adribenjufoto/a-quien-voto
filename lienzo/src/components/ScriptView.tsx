import { useEffect, useRef, useState } from 'react'
import { getHTMLFromFragment, type Editor } from '@tiptap/core'
import { ArrowDown, ArrowUp, BookOpen, CornerDownRight, LayoutGrid, Plus, Redo2, Trash2, Undo2, X } from 'lucide-react'
import { useBoard } from '../store/boardStore'
import { useApp } from '../store/appStore'
import { updateData } from '../store/actions'
import { newId } from '../lib/ids'
import { htmlToText } from '../lib/text'
import { DocEditor, FormatBar } from './RichText'
import { useMenu } from './ContextMenu'
import { Button, IconButton, cx } from './ui'
import { STORYTELLING_DEFAULT } from '../youtube/storytelling'
import type { BoardElement, ScriptSection } from '../model/types'

type Script = BoardElement<'script'>

export const countWords = (html: string) => htmlToText(html).split(/\s+/).filter(Boolean).length
/** Spoken pace used for the duration estimate. */
const WPM = 150
const minutes = (words: number) => (words === 0 ? '0 min' : words < WPM / 2 ? '< 1 min' : `≈ ${Math.round(words / WPM)} min`)

/**
 * Full-page script editor: a blank page to write freely, a structure of sections to
 * organise it, and the storytelling guide at hand.
 */
export function ScriptView({ elementId, onClose, asPage }: { elementId: string; onClose?: () => void; asPage?: boolean }) {
  const el = useBoard((s) => s.elements[elementId]) as Script | undefined
  const canUndo = useBoard((s) => s.undoStack.length > 0)
  const canRedo = useBoard((s) => s.redoStack.length > 0)
  const boardId = useBoard((s) => s.boardId)
  const [tab, setTab] = useState<'draft' | 'structure'>('draft')
  const [guide, setGuide] = useState(true)
  const [version, setVersion] = useState(0) // remounts editors after undo/redo
  const [draftEd, setDraftEd] = useState<Editor | null>(null)

  if (!el) return <div className="meta p-10">Este guion ya no existe.</div>
  const d = el.data
  const words = countWords(d.draft) + d.sections.reduce((n, s) => n + countWords(s.html), 0)
  const draftWords = countWords(d.draft)
  const structWords = words - draftWords

  const setSections = (sections: ScriptSection[], key?: string) => updateData<'script'>(el.id, { sections }, key)
  const history = (fn: 'undo' | 'redo') => {
    useBoard.getState()[fn]()
    setVersion((v) => v + 1)
  }

  const sendSelection = (index: number, cut: boolean) => {
    const ed = draftEd
    if (!ed) return
    const { from, to, empty } = ed.state.selection
    if (empty) return useApp.getState().toast('Selecciona primero el texto del borrador que quieres llevar a una sección.')
    const html = getHTMLFromFragment(ed.state.doc.slice(from, to).content, ed.schema)
    const cur = (useBoard.getState().elements[el.id] as Script).data.sections
    const target = cur[index]
    setSections(cur.map((s, i) => (i === index ? { ...s, html: (s.html || '') + html } : s)))
    if (cut) ed.chain().focus().deleteSelection().run()
    useApp.getState().toast(`${cut ? 'Movido' : 'Copiado'} a «${target.title || 'Sección'}»`)
  }

  const sendMenu = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const secs = d.sections
    useMenu.getState().open(r.left, r.bottom + 4, [
      ...secs.map((s, i) => ({ label: `Mover a «${s.title || `Sección ${i + 1}`}»`, onSelect: () => sendSelection(i, true) })),
      { kind: 'separator' as const },
      { kind: 'submenu' as const, label: 'Copiar sin quitar del borrador', items: secs.map((s, i) => ({ label: s.title || `Sección ${i + 1}`, onSelect: () => sendSelection(i, false) })) },
    ])
  }

  return (
    <div className="flex h-full bg-paper" onPointerDown={(e) => e.stopPropagation()}>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-4 border-b border-rule px-6">
          <div className="inline-flex shrink-0 border border-rule p-0.5">
            {(['draft', 'structure'] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={cx('h-8 px-3.5 text-[14px] whitespace-nowrap', tab === t ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink')}>
                {t === 'draft' ? 'Hoja en blanco' : `Estructura · ${d.sections.length}`}
              </button>
            ))}
          </div>
          <span className="meta truncate text-[12.5px]" title={`Hoja en blanco: ${draftWords} palabras · Estructura: ${structWords} palabras`}>
            {words} palabras · {minutes(words)} hablado
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <IconButton label="Deshacer cambio de estructura" disabled={!canUndo} onClick={() => history('undo')}>
              <Undo2 size={15} />
            </IconButton>
            <IconButton label="Rehacer" disabled={!canRedo} onClick={() => history('redo')}>
              <Redo2 size={15} />
            </IconButton>
            <Button variant={guide ? 'primary' : 'outline'} onClick={() => setGuide(!guide)}>
              <BookOpen size={14} /> Storytelling
            </Button>
            {asPage && boardId && (
              <Button onClick={() => useApp.setState((s) => ({ canvasMode: { ...s.canvasMode, [boardId]: true } }))} title="Ver este tablero como lienzo">
                <LayoutGrid size={14} /> Lienzo
              </Button>
            )}
            {onClose && (
              <IconButton label="Cerrar guion" onClick={onClose}>
                <X size={16} />
              </IconButton>
            )}
          </div>
        </header>

        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto" data-scrollable>
          {tab === 'draft' ? (
            <div className="mx-auto max-w-[820px] px-6 py-8">
              <div className="bg-surface shadow-card">
                {draftEd && <DraftToolbar editor={draftEd} onSend={sendMenu} />}
                <div className="min-h-[70vh] px-14 py-12">
                  <DocEditor
                    key={`draft-${version}`}
                    html={d.draft}
                    autofocus={!d.draft}
                    className="rt rt-doc"
                    placeholder="Escribe aquí todo lo que tienes en la cabeza sobre el vídeo, sin orden. Después selecciona trozos y llévalos a su sección con «Llevar a sección»."
                    onChange={(draft) => updateData<'script'>(el.id, { draft }, 'draft')}
                    onReady={setDraftEd}
                  />
                </div>
              </div>
            </div>
          ) : (
            <Structure key={`s-${version}`} el={el} setSections={setSections} />
          )}
        </div>
      </div>
      {guide && <GuidePanel onClose={() => setGuide(false)} />}
    </div>
  )
}

/** Formatting bar of the blank page, kept in sync with the editor, plus "send to section". */
function DraftToolbar({ editor, onSend }: { editor: Editor; onSend: (e: React.MouseEvent) => void }) {
  const [, force] = useState(0)
  useEffect(() => {
    const on = () => force((n) => n + 1)
    editor.on('transaction', on)
    return () => {
      editor.off('transaction', on)
    }
  }, [editor])
  return (
    <div className="sticky top-0 z-10 border-b border-rule bg-surface/95 backdrop-blur">
      <FormatBar
        editor={editor}
        className="flex flex-wrap items-center gap-0.5 px-3 py-1.5"
        extra={
          <button
            type="button"
            disabled={editor.state.selection.empty}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onSend}
            title="Lleva el texto seleccionado a una sección de la estructura"
            className="ml-auto flex h-7 items-center gap-1.5 bg-ink px-2.5 text-[13px] font-medium text-paper disabled:opacity-30"
          >
            <CornerDownRight size={13} /> Llevar a sección
          </button>
        }
      />
    </div>
  )
}

function Structure({ el, setSections }: { el: Script; setSections: (s: ScriptSection[], key?: string) => void }) {
  const secs = el.data.sections
  const latest = () => (useBoard.getState().elements[el.id] as Script).data.sections
  const patch = (id: string, p: Partial<ScriptSection>, key: string) => setSections(latest().map((s) => (s.id === id ? { ...s, ...p } : s)), `${key}:${id}`)
  const move = (i: number, dir: -1 | 1) => {
    const list = [...latest()]
    const j = i + dir
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    setSections(list)
  }
  return (
    <div className="mx-auto max-w-[820px] px-6 py-8">
      <p className="mb-6 text-[14px] leading-relaxed text-ink-2">
        El orden de las secciones es el orden del vídeo. Escribe aquí o trae texto desde la hoja en blanco con «Llevar a sección». Puedes renombrar, reordenar, añadir o quitar secciones.
      </p>
      {secs.map((s, i) => (
        <section key={s.id} className="mb-5 bg-surface shadow-card">
          <div className="flex items-start gap-3 border-b border-rule px-6 pt-4 pb-3">
            <span className="display bracket pt-1 text-[20px] text-ink-3">{String(i + 1).padStart(2, '0')}</span>
            <div className="min-w-0 flex-1">
              <input
                value={s.title}
                placeholder="Nombre de la sección"
                onChange={(e) => patch(s.id, { title: e.target.value }, 'title')}
                className="display w-full bg-transparent text-[26px] outline-none"
              />
              {s.hint && <p className="mt-1 text-[13px] leading-snug text-ink-3">{s.hint}</p>}
            </div>
            <div className="flex items-center gap-0.5 pt-1">
              <span className="meta mr-2">{countWords(s.html)} pal.</span>
              <IconButton label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp size={14} />
              </IconButton>
              <IconButton label="Bajar" disabled={i === secs.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown size={14} />
              </IconButton>
              <IconButton label="Eliminar sección (se puede deshacer)" onClick={() => setSections(latest().filter((x) => x.id !== s.id))}>
                <Trash2 size={14} />
              </IconButton>
            </div>
          </div>
          <div className="px-6 py-4">
            <DocEditor html={s.html} className="rt rt-doc min-h-[60px]" placeholder="Escribe esta parte del guion…" onChange={(html) => patch(s.id, { html }, 'html')} />
          </div>
        </section>
      ))}
      <Button variant="outline" onClick={() => setSections([...latest(), { id: newId(), title: 'Nueva sección', hint: '', html: '' }])}>
        <Plus size={14} /> Añadir sección
      </Button>
    </div>
  )
}

/** The user's storytelling guide (editable; stored as a setting so it is shared by every script). */
function GuidePanel({ onClose }: { onClose: () => void }) {
  const repo = useApp((s) => s.repo)
  const [html, setHtml] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    void repo?.getSetting<string>('storytellingGuide', STORYTELLING_DEFAULT).then(setHtml)
  }, [repo])
  const save = (v: string) => {
    setHtml(v)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void repo?.setSetting('storytellingGuide', v), 400)
  }
  return (
    <aside className="flex w-[380px] shrink-0 flex-col border-l border-rule bg-surface-2">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-rule pr-2 pl-5">
        <span className="meta text-[12.5px]">(Guía de storytelling)</span>
        <div className="flex items-center gap-1">
          <Button onClick={() => setEditing(!editing)}>{editing ? 'Listo' : 'Editar guía'}</Button>
          <IconButton label="Ocultar guía" onClick={onClose}>
            <X size={15} />
          </IconButton>
        </div>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto px-6 py-5" data-scrollable>
        {html === null ? null : editing ? (
          <>
            <p className="mb-3 text-[13px] text-ink-3">Es tu guía: cámbiala o pega aquí la tuya. Se guarda sola y la verás en todos tus guiones.</p>
            <div className="border border-rule bg-surface px-4 py-3">
              <DocEditor html={html} autofocus className="rt rt-guide" onChange={save} />
            </div>
            {html !== STORYTELLING_DEFAULT && (
              <button className="mt-3 text-[13px] text-ink-3 underline hover:text-ink" onClick={() => (save(STORYTELLING_DEFAULT), setEditing(false))}>
                Restaurar la guía original
              </button>
            )}
          </>
        ) : (
          <div className="rt rt-guide" dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </div>
    </aside>
  )
}
