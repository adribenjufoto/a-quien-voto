import { useMemo, useState } from 'react'
import {
  Archive,
  ChevronRight,
  Clapperboard,
  Copy,
  Download,
  Folder,
  FolderPlus,
  Home,
  LayoutTemplate,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Upload,
  CornerLeftUp,
} from 'lucide-react'
import { useApp, isHiddenBoard, type View } from '../store/appStore'
import { useMenu, type MenuItem } from './ContextMenu'
import { accentHex } from '../lib/colors'
import { colorPicker, mod } from '../canvas/menus'
import { cx, IconButton } from './ui'
import type { Board } from '../model/types'

const DRAG_BOARD = 'application/x-lienzo-board'

export function boardMenu(b: Board, onRename?: () => void): MenuItem[] {
  const app = useApp.getState()
  return [
    { label: 'Abrir', onSelect: () => void app.openBoard(b.id) },
    ...(onRename ? [{ label: 'Renombrar', icon: <Pencil size={14} />, onSelect: onRename }] : []),
    { label: b.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos', icon: <Star size={14} />, onSelect: () => void app.updateBoard(b.id, { favorite: !b.favorite }) },
    { kind: 'submenu', label: 'Color', items: [colorPicker(b.color, (color) => void app.updateBoard(b.id, { color }))] },
    { kind: 'separator' },
    { label: b.kind === 'folder' ? 'Nuevo tablero dentro' : 'Nuevo subtablero', icon: <Plus size={14} />, onSelect: () => void app.createBoard({ title: 'Nuevo tablero', parentId: b.id }).then((nb) => app.openBoard(nb.id)) },
    { label: 'Desde plantilla…', icon: <LayoutTemplate size={14} />, onSelect: () => useApp.setState({ dialog: 'templates', templateTarget: { parentId: b.id } }) },
    { label: 'Duplicar', icon: <Copy size={14} />, onSelect: () => void app.duplicateBoard(b.id) },
    { label: 'Exportar…', icon: <Download size={14} />, onSelect: () => void app.exportBoard(b.id) },
    { label: 'Importar aquí…', icon: <Upload size={14} />, onSelect: () => void app.importFile(b.id) },
    ...(b.parentId ? [{ label: 'Mover al nivel superior', icon: <CornerLeftUp size={14} />, onSelect: () => void app.moveBoard(b.id, null) }] : []),
    { kind: 'separator' },
    { label: b.archived ? 'Desarchivar' : 'Archivar', icon: <Archive size={14} />, onSelect: () => void app.updateBoard(b.id, { archived: !b.archived }) },
    { label: 'Mover a la papelera', icon: <Trash2 size={14} />, danger: true, onSelect: () => void app.trashBoard(b.id) },
  ]
}

function NavItem({ icon, label, active, onClick, count, shortcut }: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void; count?: number; shortcut?: string }) {
  return (
    <button onClick={onClick} className={cx('relative flex h-9 w-full items-center gap-2.5 rounded-none px-2 text-[14.5px] transition-colors', active ? 'bg-surface font-medium text-ink before:absolute before:inset-y-0 before:left-0 before:w-[2px] before:bg-ink' : 'text-ink-2 hover:bg-ink/[0.05] hover:text-ink')}>
      <span className="flex w-4 justify-center text-ink-3">{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {count !== undefined && count > 0 && <span className="meta bracket">{count}</span>}
      {shortcut && <span className="font-sans tabular-nums text-[11.5px] text-ink-3">{shortcut}</span>}
    </button>
  )
}

function TreeItem({ b, depth, childrenOf, activeId }: { b: Board; depth: number; childrenOf: Map<string | null, Board[]>; activeId: string | null }) {
  const expanded = useApp((s) => !!s.expanded[b.id])
  const [renaming, setRenaming] = useState(false)
  const [dropping, setDropping] = useState(false)
  const kids = childrenOf.get(b.id) ?? []
  const hex = accentHex(b.color)
  const active = activeId === b.id
  const app = useApp.getState()
  return (
    <div>
      <div
        draggable={!renaming}
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_BOARD, b.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(DRAG_BOARD)) return
          e.preventDefault()
          setDropping(true)
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={(e) => {
          setDropping(false)
          const id = e.dataTransfer.getData(DRAG_BOARD)
          if (id && id !== b.id) void app.moveBoard(id, b.id)
        }}
        onClick={() => void app.openBoard(b.id)}
        onContextMenu={(e) => {
          e.preventDefault()
          useMenu.getState().open(e.clientX, e.clientY, boardMenu(b, () => setRenaming(true)))
        }}
        className={cx(
          'group/ti relative flex h-[33px] items-center gap-1 rounded-none pr-1.5 text-[14.5px] transition-colors',
          active ? 'bg-surface font-medium text-ink before:absolute before:inset-y-0 before:left-0 before:w-[2px] before:bg-ink' : 'text-ink-2 hover:bg-ink/[0.05] hover:text-ink',
          dropping && 'ring-1 ring-signal',
        )}
        style={{ paddingLeft: 4 + depth * 14 }}
      >
        <button
          aria-label={expanded ? 'Contraer' : 'Expandir'}
          onClick={(e) => {
            e.stopPropagation()
            app.setExpanded(b.id, !expanded)
          }}
          className={cx('flex h-5 w-5 shrink-0 items-center justify-center rounded-none text-ink-3 hover:text-ink', !kids.length && 'invisible')}
        >
          <ChevronRight size={12} className={cx('transition-transform duration-150', expanded && 'rotate-90')} />
        </button>
        {b.kind === 'folder' ? (
          <Folder size={13} className="shrink-0 text-ink-3" style={hex ? { color: hex } : undefined} />
        ) : (
          <span className="h-2 w-2 shrink-0 rounded-none" style={{ background: hex ?? 'var(--rule-2)' }} />
        )}
        {renaming ? (
          <input
            autoFocus
            defaultValue={b.title}
            onClick={(e) => e.stopPropagation()}
            onBlur={(e) => {
              void app.updateBoard(b.id, { title: e.target.value.trim() || b.title })
              setRenaming(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
              if (e.key === 'Escape') setRenaming(false)
            }}
            className="ml-1 min-w-0 flex-1 rounded-none bg-surface px-1 outline-none ring-1 ring-ink"
          />
        ) : (
          <span className="ml-1 min-w-0 flex-1 truncate" onDoubleClick={() => setRenaming(true)}>
            {b.title || 'Sin título'}
          </span>
        )}
        {b.favorite && <Star size={10} className="shrink-0 fill-current text-ink-3" />}
      </div>
      {expanded && kids.map((k) => <TreeItem key={k.id} b={k} depth={depth + 1} childrenOf={childrenOf} activeId={activeId} />)}
    </div>
  )
}

export function Sidebar() {
  const boards = useApp((s) => s.boards)
  const view = useApp((s) => s.view)
  const app = useApp.getState()
  const [dropRoot, setDropRoot] = useState(false)
  const activeId = view.kind === 'board' || view.kind === 'folder' ? view.id : null

  const { childrenOf, favorites, recents, trashCount, archivedCount } = useMemo(() => {
    const visible = Object.values(boards).filter((b) => !isHiddenBoard(boards, b.id))
    const childrenOf = new Map<string | null, Board[]>()
    for (const b of visible) {
      if (b.archived && !b.parentId) continue
      const list = childrenOf.get(b.parentId) ?? []
      list.push(b)
      childrenOf.set(b.parentId, list)
    }
    for (const list of childrenOf.values()) list.sort((a, b) => (a.kind === b.kind ? a.sort - b.sort : a.kind === 'folder' ? -1 : 1))
    return {
      childrenOf,
      favorites: visible.filter((b) => b.favorite && !b.archived),
      recents: visible.filter((b) => b.openedAt && !b.archived).sort((a, b) => b.openedAt! - a.openedAt!).slice(0, 5),
      trashCount: Object.values(boards).filter((b) => b.trashedAt).length,
      archivedCount: visible.filter((b) => b.archived).length,
    }
  }, [boards])

  const go = (v: View) => void app.navigate(v)
  const roots = childrenOf.get(null) ?? []

  const newMenu = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    useMenu.getState().open(r.left, r.bottom + 4, [
      { label: 'Nuevo tablero', icon: <Plus size={14} />, onSelect: () => void app.createBoard({ title: 'Nuevo proyecto', parentId: null }).then((b) => app.openBoard(b.id)) },
      { label: 'Nueva carpeta', icon: <FolderPlus size={14} />, onSelect: () => void app.createBoard({ title: 'Nueva carpeta', parentId: null, kind: 'folder' }) },
      { label: 'Desde plantilla…', icon: <LayoutTemplate size={14} />, onSelect: () => useApp.setState({ dialog: 'templates', templateTarget: { parentId: null } }) },
      { kind: 'separator' },
      { label: 'Importar proyecto…', icon: <Upload size={14} />, onSelect: () => void app.importFile(null) },
    ])
  }

  return (
    <aside className="flex h-full w-[268px] shrink-0 flex-col border-r border-rule bg-paper-2/60">
      <div className="flex h-14 items-center justify-between border-b border-rule pr-2 pl-4">
        <button onClick={() => go({ kind: 'home' })} className="flex items-end gap-2" title="Inicio">
          <span className="wordmark text-[19px]">Lienzo</span>
          <span className="meta leading-none">(v{__APP_VERSION__})</span>
        </button>
        <IconButton label={`Ocultar barra lateral (${mod}\\)`} onClick={() => app.setSidebar(false)}>
          <PanelLeftClose size={15} />
        </IconButton>
      </div>

      <div className="space-y-0.5 px-2 pt-2">
        <NavItem icon={<Search size={14} />} label="Buscar" shortcut={`${mod}K`} onClick={() => app.setDialog('search')} />
        <NavItem icon={<Home size={14} />} label="Inicio" active={view.kind === 'home'} onClick={() => go({ kind: 'home' })} />
        <NavItem icon={<Clapperboard size={14} />} label="Estudio YouTube" active={view.kind === 'studio'} onClick={() => go({ kind: 'studio', tab: 'projects' })} />
      </div>

      <div className="scroll-thin mt-4 flex-1 overflow-y-auto px-2 pb-4">
        {favorites.length > 0 && (
          <Section title="Favoritos">
            {favorites.map((b) => (
              <NavItem key={b.id} icon={<Star size={12} className="fill-current" />} label={b.title || 'Sin título'} active={activeId === b.id} onClick={() => void app.openBoard(b.id)} />
            ))}
          </Section>
        )}
        {recents.length > 0 && (
          <Section title="Recientes">
            {recents.map((b) => (
              <NavItem key={b.id} icon={<span className="h-1.5 w-1.5 rounded-none" style={{ background: accentHex(b.color) ?? 'var(--rule-2)' }} />} label={b.title || 'Sin título'} active={activeId === b.id} onClick={() => void app.openBoard(b.id)} />
            ))}
          </Section>
        )}
        <div
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes(DRAG_BOARD)) return
            e.preventDefault()
            setDropRoot(true)
          }}
          onDragLeave={() => setDropRoot(false)}
          onDrop={(e) => {
            setDropRoot(false)
            const id = e.dataTransfer.getData(DRAG_BOARD)
            if (id) void app.moveBoard(id, null)
          }}
          className={cx('mt-3 mb-1 flex items-center justify-between rounded-none px-2', dropRoot && 'ring-1 ring-signal')}
        >
          <span className="meta">(Proyectos) <span className="bracket">{String(roots.length).padStart(2, '0')}</span></span>
          <button aria-label="Nuevo" title="Nuevo proyecto, carpeta o plantilla" onClick={newMenu} className="flex h-6 w-6 items-center justify-center rounded-none text-ink-3 hover:bg-ink/[0.06] hover:text-ink">
            <Plus size={14} />
          </button>
        </div>
        {roots.length === 0 && <div className="px-2 py-2 text-[13.5px] text-ink-3">Crea tu primer proyecto con el botón +.</div>}
        {roots.map((b) => (
          <TreeItem key={b.id} b={b} depth={0} childrenOf={childrenOf} activeId={activeId} />
        ))}
      </div>

      <div className="space-y-0.5 border-t border-rule px-2 py-2">
        <NavItem icon={<Archive size={14} />} label="Archivo" count={archivedCount} active={view.kind === 'archive'} onClick={() => go({ kind: 'archive' })} />
        <NavItem icon={<Trash2 size={14} />} label="Papelera" count={trashCount} active={view.kind === 'trash'} onClick={() => go({ kind: 'trash' })} />
        <NavItem icon={<Settings size={14} />} label="Ajustes y copias" onClick={() => app.setDialog('settings')} />
      </div>
    </aside>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="meta mb-1 px-2">({title})</div>
      <div className="space-y-0.5">{children}</div>
    </div>
  )
}
