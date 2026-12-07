import { useEffect, useState } from 'react'
import { Moon, MoreHorizontal, PanelLeftOpen, Search, Star, Sun, Keyboard, WifiOff } from 'lucide-react'
import { useApp, breadcrumbOf } from '../store/appStore'
import { useBoard } from '../store/boardStore'
import { useMenu } from './ContextMenu'
import { boardMenu } from './Sidebar'
import { mod } from '../canvas/menus'
import { useOnline } from '../lib/hooks'
import { cx, IconButton } from './ui'

function SaveStatus() {
  const saving = useBoard((s) => s.saving)
  const last = useBoard((s) => s.lastSavedAt)
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15000)
    return () => clearInterval(t)
  }, [])
  const label = saving ? 'Guardando…' : last ? (Date.now() - last < 60000 ? 'Guardado' : `Guardado ${new Date(last).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`) : 'Local'
  return (
    <span className="meta flex items-center gap-1.5" title="Los cambios se guardan automáticamente en tu ordenador">
      <span className={cx('h-1.5 w-1.5 rounded-none', saving ? 'animate-pulse bg-signal' : 'bg-[#8b9a7c]')} />
      {label}
    </span>
  )
}

export function Topbar() {
  const view = useApp((s) => s.view)
  const boards = useApp((s) => s.boards)
  const sidebarOpen = useApp((s) => s.sidebarOpen)
  const theme = useApp((s) => s.theme)
  const online = useOnline()
  const app = useApp.getState()
  const [renaming, setRenaming] = useState(false)

  const id = view.kind === 'board' || view.kind === 'folder' ? view.id : null
  const crumbs = id ? breadcrumbOf(boards, id) : []
  const current = id ? boards[id] : null
  const title =
    view.kind === 'home' ? 'Inicio' : view.kind === 'studio' ? 'Estudio YouTube' : view.kind === 'trash' ? 'Papelera' : view.kind === 'archive' ? 'Archivo' : null
  const dark = document.documentElement.classList.contains('dark')

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-rule bg-paper/80 px-4 backdrop-blur">
      {!sidebarOpen && (
        <IconButton label={`Mostrar barra lateral (${mod}\\)`} onClick={() => app.setSidebar(true)}>
          <PanelLeftOpen size={15} />
        </IconButton>
      )}
      <nav aria-label="Ruta" className="flex min-w-0 flex-1 items-center gap-1.5 text-[14.5px]">
        {title && <span className="font-medium">{title}</span>}
        {crumbs.map((b, i) => {
          const last = i === crumbs.length - 1
          return (
            <span key={b.id} className="flex min-w-0 items-center gap-1.5">
              {i > 0 && <span className="text-ink-3">/</span>}
              {last && renaming ? (
                <input
                  autoFocus
                  defaultValue={b.title}
                  onBlur={(e) => {
                    void app.updateBoard(b.id, { title: e.target.value.trim() || b.title })
                    setRenaming(false)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                    if (e.key === 'Escape') setRenaming(false)
                  }}
                  className="w-56 rounded-none bg-surface px-1.5 py-0.5 font-medium outline-none ring-1 ring-ink"
                />
              ) : (
                <button
                  onClick={() => (last ? setRenaming(true) : void app.openBoard(b.id))}
                  title={last ? 'Renombrar' : `Ir a ${b.title}`}
                  className={cx('truncate rounded-none px-1 py-0.5 hover:bg-ink/[0.05]', last ? 'font-medium text-ink' : 'text-ink-2')}
                >
                  {b.title || 'Sin título'}
                </button>
              )}
            </span>
          )
        })}
        {current && (
          <button
            aria-label={current.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            title={current.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            onClick={() => void app.updateBoard(current.id, { favorite: !current.favorite })}
            className="ml-1 text-ink-3 hover:text-ink"
          >
            <Star size={14} className={cx(current.favorite && 'fill-current text-ink')} />
          </button>
        )}
      </nav>

      {!online && (
        <span className="meta flex items-center gap-1" title="Sin conexión: todo sigue funcionando en local">
          <WifiOff size={12} /> Sin conexión
        </span>
      )}
      {view.kind === 'board' && <SaveStatus />}
      <button onClick={() => app.setDialog('search')} className="flex h-8 items-center gap-2 rounded-none border border-rule px-2.5 text-[13.5px] text-ink-3 transition-colors hover:border-rule-2 hover:text-ink">
        <Search size={13} /> Buscar
        <span className="font-sans tabular-nums text-[11.5px]">{mod}K</span>
      </button>
      <IconButton label="Atajos de teclado (?)" onClick={() => app.setDialog('shortcuts')}>
        <Keyboard size={15} />
      </IconButton>
      <IconButton label={dark ? 'Modo claro' : 'Modo oscuro'} onClick={() => app.setTheme(dark ? 'light' : 'dark')}>
        {dark || theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
      </IconButton>
      {current && (
        <IconButton
          label="Más opciones"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            useMenu.getState().open(r.right - 220, r.bottom + 4, boardMenu(current, () => setRenaming(true)).slice(1))
          }}
        >
          <MoreHorizontal size={15} />
        </IconButton>
      )}
    </header>
  )
}
