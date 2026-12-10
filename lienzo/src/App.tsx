import { useEffect } from 'react'
import { useApp } from './store/appStore'
import { useBoard, hasPendingChanges } from './store/boardStore'
import { createPlatform } from './db/platform'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { Canvas } from './canvas/Canvas'
import { ArchiveView, FolderView, HomeView, TrashView } from './components/Home'
import { StudioView } from './components/Studio'
import { ProjectDrawer } from './components/ProjectDrawer'
import { ProjectBar } from './components/ProjectBar'
import { ScriptView } from './components/ScriptView'
import { DocView } from './components/DocView'
import { AskHost } from './components/Ask'
import { SearchDialog, SettingsDialog, ShortcutsDialog, TemplatesDialog } from './components/Dialogs'
import { ContextMenuHost } from './components/ContextMenu'
import { isTyping } from './canvas/shortcuts'
import { cx } from './components/ui'

function Toasts() {
  const toasts = useApp((s) => s.toasts)
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 flex-col items-center gap-2" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cx('pop-in pointer-events-auto max-w-md rounded-none px-4 py-2.5 text-[14.5px] shadow-pop', t.kind === 'error' ? 'bg-signal text-white' : 'bg-ink text-paper')}>
          {t.text}
        </div>
      ))}
    </div>
  )
}

function useGlobalShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const app = useApp.getState()
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        app.setDialog(app.dialog === 'search' ? null : 'search')
      } else if (mod && e.key === '\\') {
        e.preventDefault()
        app.setSidebar(!app.sidebarOpen)
      } else if (!mod && (e.key === '?' || e.key === '/') && !isTyping(e.target) && !app.dialog) {
        e.preventDefault()
        app.setDialog('shortcuts')
      }
    }
    window.addEventListener('keydown', onKey)
    // Last-chance flush when the window closes.
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      void useBoard.getState().flush()
      if (hasPendingChanges()) e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [])
}

/** A board: project tabs (if it belongs to a video project) over the canvas or, for scripts, the document. */
function BoardScreen({ id }: { id: string }) {
  const role = useApp((s) => s.boards[id]?.role)
  const canvasMode = useApp((s) => !!s.canvasMode[id])
  const pageOpen = useApp((s) => s.pageOpen)
  const docId = useBoard((s) => (role === 'video:script' && !canvasMode ? Object.values(s.elements).find((e) => e.type === 'script')?.id : undefined))
  const overlay = pageOpen && pageOpen !== docId ? pageOpen : null
  const overlayType = useBoard((s) => (overlay ? s.elements[overlay]?.type : undefined))
  return (
    <div className="flex h-full flex-col">
      <ProjectBar boardId={id} />
      <div className="relative min-h-0 flex-1">
        {docId ? <ScriptView elementId={docId} asPage /> : <Canvas key={id} />}
        {overlay && (
          <div className="fade-in absolute inset-0 z-30">
            {overlayType === 'doc' ? (
              <DocView elementId={overlay} onClose={() => useApp.setState({ pageOpen: null })} />
            ) : (
              <ScriptView elementId={overlay} onClose={() => useApp.setState({ pageOpen: null })} />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function Main() {
  const view = useApp((s) => s.view)
  const boardReady = useBoard((s) => view.kind === 'board' && s.boardId === view.id)
  switch (view.kind) {
    case 'board':
      return boardReady ? <BoardScreen id={view.id} /> : null
    case 'folder':
      return <FolderView id={view.id} />
    case 'studio':
      return <StudioView tab={view.tab} />
    case 'trash':
      return <TrashView />
    case 'archive':
      return <ArchiveView />
    default:
      return <HomeView />
  }
}

export default function App() {
  const ready = useApp((s) => s.ready)
  const fatal = useApp((s) => s.fatal)
  const sidebarOpen = useApp((s) => s.sidebarOpen)
  useGlobalShortcuts()

  useEffect(() => {
    createPlatform()
      .then((p) => useApp.getState().init(p))
      .catch((e) => useApp.setState({ fatal: e instanceof Error ? e.message : String(e) }))
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => useApp.getState().theme === 'system' && useApp.getState().setTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  if (fatal)
    return (
      <div className="flex h-full items-center justify-center p-10">
        <div className="max-w-lg">
          <div className="meta">Error al iniciar</div>
          <div className="display mt-3 text-[44px]">No se pudo abrir la base de datos.</div>
          <pre className="mt-4 rounded-none bg-surface-2 p-3 font-mono text-[13.5px] whitespace-pre-wrap text-ink-2">{fatal}</pre>
          <p className="mt-3 text-[14.5px] text-ink-3">Tus datos no se han modificado. Cierra y vuelve a abrir la aplicación; si el problema persiste, restaura una copia desde la carpeta de copias de seguridad.</p>
        </div>
      </div>
    )

  if (!ready)
    return (
      <div className="flex h-full items-center justify-center">
        <div className="display animate-pulse text-[40px] text-ink-3">Lienzo</div>
      </div>
    )

  return (
    <div className="flex h-full">
      {sidebarOpen && <Sidebar />}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="relative min-h-0 flex-1">
          <Main />
          <ProjectDrawer />
        </main>
      </div>
      <SearchDialog />
      <TemplatesDialog />
      <SettingsDialog />
      <ShortcutsDialog />
      <ContextMenuHost />
      <Toasts />
      <AskHost />
    </div>
  )
}
