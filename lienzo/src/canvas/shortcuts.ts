import { useEffect, useState } from 'react'
import { useBoard } from '../store/boardStore'
import { useApp } from '../store/appStore'
import {
  bringToFront,
  copySelection,
  cutSelection,
  deleteSelection,
  duplicateSelection,
  groupSelection,
  nudge,
  pasteFromEvent,
  selectAll,
  sendToBack,
  toggleLock,
  ungroupSelection,
  zoomTo,
  zoomToFit,
} from '../store/actions'
import { CREATE_ITEMS } from './toolbarItems'
import { activate } from './ElementView'

export const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))

/** Canvas keyboard shortcuts. Returns whether the space bar (pan mode) is held. */
export function useCanvasShortcuts() {
  const [space, setSpace] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useApp.getState().dialog || isTyping(e.target)) return
      const s = useBoard.getState()
      const mod = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      const run = (fn: () => void) => {
        e.preventDefault()
        fn()
      }
      if (e.code === 'Space' && !mod) {
        e.preventDefault()
        setSpace(true)
        return
      }
      if (mod && k === 'z') return run(() => (e.shiftKey ? s.redo() : s.undo()))
      if (mod && k === 'y') return run(() => s.redo())
      if (mod && k === 'a') return run(selectAll)
      if (mod && k === 'd') return run(duplicateSelection)
      if (mod && k === 'g') return run(e.shiftKey ? ungroupSelection : groupSelection)
      if (mod && k === 'l') return run(toggleLock)
      if (mod && e.key === ']') return run(bringToFront)
      if (mod && e.key === '[') return run(sendToBack)
      if (mod && e.key === '0') return run(() => zoomTo(1))
      if (mod && (e.key === '=' || e.key === '+')) return run(() => zoomTo(s.viewport.zoom * 1.25))
      if (mod && e.key === '-') return run(() => zoomTo(s.viewport.zoom / 1.25))
      if (mod) return
      if (e.key === 'Delete' || e.key === 'Backspace') return run(deleteSelection)
      if (e.key === 'Escape') return run(() => s.set({ selected: [], selectedConn: null, editingId: null }))
      if (e.key === 'Enter' && s.selected.length === 1) return run(() => activate(s.elements[s.selected[0]]))
      if (e.key.startsWith('Arrow')) {
        const d = e.shiftKey ? 10 : 1
        const map: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }
        return run(() => nudge(...map[e.key]))
      }
      if (e.shiftKey && e.code === 'Digit1') return run(() => zoomToFit())
      if (e.shiftKey && e.code === 'Digit2') return run(() => zoomToFit(s.selected))
      if (e.key === '+' || e.key === '=') return run(() => zoomTo(s.viewport.zoom * 1.25))
      if (e.key === '-') return run(() => zoomTo(s.viewport.zoom / 1.25))
      if (e.shiftKey || e.altKey) return
      const item = CREATE_ITEMS.find((c) => c.key === k)
      if (item) return run(() => item.create())
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpace(false)
    }
    const blocked = (e: Event) => useApp.getState().dialog || isTyping(e.target) || isTyping(document.activeElement)
    const onCopy = (e: ClipboardEvent) => !blocked(e) && copySelection(e)
    const onCut = (e: ClipboardEvent) => !blocked(e) && cutSelection(e)
    const onPaste = (e: ClipboardEvent) => !blocked(e) && void pasteFromEvent(e)
    const onBlur = () => setSpace(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    document.addEventListener('copy', onCopy)
    document.addEventListener('cut', onCut)
    document.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('cut', onCut)
      document.removeEventListener('paste', onPaste)
    }
  }, [])
  return space
}
