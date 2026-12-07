import { Maximize, Minus, Plus, Redo2, Undo2 } from 'lucide-react'
import { useBoard } from '../store/boardStore'
import { zoomTo, zoomToFit } from '../store/actions'
import { IconButton } from '../components/ui'
import { mod } from './menus'

export function ZoomControls() {
  const zoom = useBoard((s) => s.viewport.zoom)
  const canUndo = useBoard((s) => s.undoStack.length > 0)
  const canRedo = useBoard((s) => s.redoStack.length > 0)
  return (
    <div className="absolute bottom-4 left-3 z-20 flex items-center gap-0.5 rounded-2xl border border-rule bg-surface/95 p-1 shadow-card backdrop-blur" onPointerDown={(e) => e.stopPropagation()}>
      <IconButton label={`Deshacer (${mod}Z)`} disabled={!canUndo} onClick={() => useBoard.getState().undo()}>
        <Undo2 size={15} />
      </IconButton>
      <IconButton label={`Rehacer (${mod}⇧Z)`} disabled={!canRedo} onClick={() => useBoard.getState().redo()}>
        <Redo2 size={15} />
      </IconButton>
      <span className="mx-1 h-4 w-px bg-rule" />
      <IconButton label="Alejar (−)" onClick={() => zoomTo(zoom / 1.25)}>
        <Minus size={15} />
      </IconButton>
      <button title="Restablecer al 100 %" onClick={() => zoomTo(1)} className="h-8 w-12 rounded-lg font-sans tabular-nums text-[12.5px] text-ink-2 tabular-nums hover:bg-ink/[0.06] hover:text-ink">
        {Math.round(zoom * 100)}%
      </button>
      <IconButton label="Acercar (+)" onClick={() => zoomTo(zoom * 1.25)}>
        <Plus size={15} />
      </IconButton>
      <IconButton label="Ver todo (⇧1)" onClick={() => zoomToFit()}>
        <Maximize size={14} />
      </IconButton>
    </div>
  )
}
