import { useEffect, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { Bold, Code, Heading1, Heading2, Heading3, Italic, Link2, List, ListOrdered, Quote, Strikethrough, Underline } from 'lucide-react'
import { cx } from './ui'

interface Props {
  html: string
  onChange: (html: string) => void
  onExit: () => void
  placeholder?: string
}

/** Tiptap editor, mounted only while a card is being edited (keeps big boards light). */
export function RichTextEditor({ html, onChange, onExit, placeholder = 'Escribe algo…' }: Props) {
  const editor = useEditor({
    extensions: extensions(placeholder),
    content: html,
    autofocus: 'end',
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: 'rt' } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
  })

  useEffect(() => {
    if (!editor) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onExit()
      }
    }
    const dom = editor.view.dom
    dom.addEventListener('keydown', onKey)
    return () => dom.removeEventListener('keydown', onKey)
  }, [editor, onExit])

  return (
    <div data-no-drag onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      {editor && <FormatBar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  )
}

export function FormatBar({ editor, className, extra }: { editor: Editor; className?: string; extra?: React.ReactNode }) {
  const btn = (label: string, icon: React.ReactNode, active: boolean, run: () => void) => (
    <button
      key={label}
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(e) => {
        e.preventDefault()
        run()
      }}
      className={cx('flex h-7 w-7 items-center justify-center rounded-none text-ink-2 hover:bg-ink/[0.07] hover:text-ink', active && 'bg-ink text-paper hover:bg-ink hover:text-paper')}
    >
      {icon}
    </button>
  )
  const [link, setLink] = useState<string | null>(null)
  const c = () => editor.chain().focus()
  return (
    <div className={className ?? 'pop-in absolute -top-11 left-0 z-10 flex items-center gap-0.5 rounded-none border border-rule bg-surface p-1 shadow-pop'}>
      {btn('Negrita (Ctrl+B)', <Bold size={14} />, editor.isActive('bold'), () => c().toggleBold().run())}
      {btn('Cursiva (Ctrl+I)', <Italic size={14} />, editor.isActive('italic'), () => c().toggleItalic().run())}
      {btn('Subrayado (Ctrl+U)', <Underline size={14} />, editor.isActive('underline'), () => c().toggleUnderline().run())}
      {btn('Tachado', <Strikethrough size={14} />, editor.isActive('strike'), () => c().toggleStrike().run())}
      <span className="mx-1 h-4 w-px bg-rule" />
      {btn('Título grande', <Heading1 size={14} />, editor.isActive('heading', { level: 1 }), () => c().toggleHeading({ level: 1 }).run())}
      {btn('Título', <Heading2 size={14} />, editor.isActive('heading', { level: 2 }), () => c().toggleHeading({ level: 2 }).run())}
      {btn('Etiqueta', <Heading3 size={14} />, editor.isActive('heading', { level: 3 }), () => c().toggleHeading({ level: 3 }).run())}
      <span className="mx-1 h-4 w-px bg-rule" />
      {btn('Lista', <List size={14} />, editor.isActive('bulletList'), () => c().toggleBulletList().run())}
      {btn('Lista numerada', <ListOrdered size={14} />, editor.isActive('orderedList'), () => c().toggleOrderedList().run())}
      {btn('Cita', <Quote size={14} />, editor.isActive('blockquote'), () => c().toggleBlockquote().run())}
      {btn('Código', <Code size={14} />, editor.isActive('code'), () => c().toggleCode().run())}
      {btn('Enlace', <Link2 size={14} />, editor.isActive('link'), () => {
        if (editor.isActive('link')) return c().unsetLink().run()
        setLink('')
      })}
      {link !== null && (
        <input
          autoFocus
          value={link}
          placeholder="https://…"
          className="ml-1 h-7 w-44 rounded-none border border-rule bg-surface-2 px-2 text-[13.5px] outline-none focus:border-ink"
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              const url = link.trim()
              if (url) c().setLink({ href: /^https?:\/\//.test(url) ? url : `https://${url}` }).run()
              setLink(null)
            }
            if (e.key === 'Escape') {
              e.stopPropagation()
              setLink(null)
              editor.commands.focus()
            }
          }}
          onBlur={() => setLink(null)}
        />
      )}
      {extra}
    </div>
  )
}

const extensions = (placeholder: string) => [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, autolink: true, defaultProtocol: 'https' } }),
  Placeholder.configure({ placeholder }),
]

/**
 * Always-mounted document editor (script pages). Content is read once on mount;
 * `onReady` hands the editor to the parent (e.g. to move a selection elsewhere).
 */
export function DocEditor({
  html,
  onChange,
  placeholder = 'Escribe…',
  className = 'rt',
  autofocus = false,
  onReady,
  onFocus,
}: {
  html: string
  onChange: (html: string) => void
  placeholder?: string
  className?: string
  autofocus?: boolean
  onReady?: (e: Editor) => void
  onFocus?: (e: Editor) => void
}) {
  const editor = useEditor({
    extensions: extensions(placeholder),
    content: html,
    autofocus: autofocus ? 'end' : false,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: className } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
    onFocus: ({ editor }) => onFocus?.(editor),
  })
  useEffect(() => {
    if (editor) onReady?.(editor)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])
  return <EditorContent editor={editor} />
}
