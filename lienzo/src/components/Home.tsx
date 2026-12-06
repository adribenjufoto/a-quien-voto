import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, Folder, FolderPlus, Plus, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useApp, isHiddenBoard } from '../store/appStore'
import { useMenu } from './ContextMenu'
import { boardMenu } from './Sidebar'
import { accentHex } from '../lib/colors'
import { formatDate } from '../lib/text'
import { TEMPLATES } from '../templates/youtube'
import { Button, Empty, cx } from './ui'
import type { Board } from '../model/types'

function useCounts(ids: string[]) {
  const repo = useApp((s) => s.repo)
  const revision = useApp((s) => s.revision)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const key = ids.join(',')
  useEffect(() => {
    if (!repo || !ids.length) return
    let alive = true
    void repo.countElements(ids).then((c) => alive && setCounts(c))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, key, revision])
  return counts
}

export function BoardTile({ b, count, index }: { b: Board; count?: number; index?: number }) {
  const hex = accentHex(b.color)
  const sub = Object.values(useApp.getState().boards).filter((x) => x.parentId === b.id && !x.trashedAt).length
  return (
    <button
      onClick={() => void useApp.getState().openBoard(b.id)}
      onContextMenu={(e) => {
        e.preventDefault()
        useMenu.getState().open(e.clientX, e.clientY, boardMenu(b))
      }}
      className="group/tile fade-in flex flex-col text-left"
    >
      <div className="relative aspect-[5/4] w-full overflow-hidden rounded-[3px] shadow-card transition-all duration-300 ease-out-soft group-hover/tile:-translate-y-0.5 group-hover/tile:shadow-lift" style={{ background: hex ?? 'var(--surface)' }}>
        <div className={cx('absolute inset-0 p-4', hex ? 'text-white' : 'text-ink')}>
          <div className="flex items-start justify-between">
            <span className={cx('meta', hex && '!text-white/70')}>{index !== undefined ? String(index + 1).padStart(2, '0') : ''}</span>
            {b.kind === 'folder' ? <Folder size={14} className="opacity-60" /> : <ArrowUpRight size={14} className="opacity-0 transition group-hover/tile:opacity-70" />}
          </div>
          <div className="absolute right-4 bottom-3 left-4">
            <div className="display text-[64px] leading-none opacity-90">{(b.title || 'T').slice(0, 1)}</div>
          </div>
        </div>
        {!hex && <div className="absolute inset-x-4 top-11 h-px bg-rule" />}
      </div>
      <div className="mt-2.5 truncate text-[14px] font-semibold">{b.title || 'Sin título'}</div>
      <div className="meta mt-0.5">
        {b.kind === 'folder' ? `${sub} ${sub === 1 ? 'tablero' : 'tableros'}` : `${count ?? 0} elementos${sub ? ` · ${sub} sub` : ''}`}
      </div>
    </button>
  )
}

function Grid({ boards }: { boards: Board[] }) {
  const counts = useCounts(boards.map((b) => b.id))
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-6 gap-y-8">
      {boards.map((b, i) => (
        <BoardTile key={b.id} b={b} count={counts[b.id]} index={i} />
      ))}
    </div>
  )
}

function SectionTitle({ index, title, action }: { index: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between border-b border-rule pb-2.5">
      <div className="flex items-baseline gap-3">
        <span className="meta">{index}</span>
        <h2 className="display text-[30px]">{title}</h2>
      </div>
      {action}
    </div>
  )
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'
}

export function HomeView() {
  const boards = useApp((s) => s.boards)
  const app = useApp.getState()
  const { roots, recents } = useMemo(() => {
    const visible = Object.values(boards).filter((b) => !isHiddenBoard(boards, b.id) && !b.archived)
    return {
      roots: visible.filter((b) => !b.parentId).sort((a, b) => a.sort - b.sort),
      recents: visible.filter((b) => b.openedAt && b.kind === 'board').sort((a, b) => b.openedAt! - a.openedAt!).slice(0, 6),
    }
  }, [boards])
  const today = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="scroll-thin h-full overflow-y-auto" data-scrollable>
      <div className="mx-auto max-w-[1120px] px-10 pt-14 pb-24">
        <div className="meta">{today}</div>
        <h1 className="display mt-3 text-[84px] leading-[0.9]">{greeting()}.</h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-2">Tu mesa de trabajo: ideas, guiones, referencias y proyectos, guardados solo en este ordenador.</p>
        <div className="mt-7 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void app.createBoard({ title: 'Nuevo proyecto', parentId: null }).then((b) => app.openBoard(b.id))}>
            <Plus size={14} /> Nuevo tablero
          </Button>
          <Button variant="outline" onClick={() => useApp.setState({ dialog: 'templates', templateTarget: { parentId: null } })}>
            Plantillas YouTube
          </Button>
          <Button variant="ghost" onClick={() => void app.createBoard({ title: 'Nueva carpeta', parentId: null, kind: 'folder' })}>
            <FolderPlus size={14} /> Carpeta
          </Button>
          <Button variant="ghost" onClick={() => void app.importFile(null)}>
            <Upload size={14} /> Importar
          </Button>
        </div>

        {recents.length > 0 && (
          <section className="mt-16">
            <SectionTitle index="01" title="Recientes" />
            <Grid boards={recents} />
          </section>
        )}

        <section className="mt-16">
          <SectionTitle index={recents.length ? '02' : '01'} title="Proyectos" />
          {roots.length ? <Grid boards={roots} /> : <Empty title="Aún no hay proyectos.">Crea un tablero en blanco o empieza con una plantilla pensada para YouTube.</Empty>}
        </section>

        <section className="mt-16">
          <SectionTitle index={recents.length ? '03' : '02'} title="Empezar con una plantilla" />
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-px overflow-hidden rounded-[3px] border border-rule bg-rule">
            {TEMPLATES.slice(0, 8).map((t, i) => (
              <button key={t.id} onClick={() => useApp.setState({ dialog: 'templates', templateTarget: { parentId: null, templateId: t.id } })} className="group/tp flex flex-col bg-surface p-5 text-left transition-colors hover:bg-surface-2">
                <div className="flex items-center justify-between">
                  <span className="meta">{String(i + 1).padStart(2, '0')} — {t.category}</span>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.accent }} />
                </div>
                <div className="display mt-6 text-[26px]">{t.name}</div>
                <div className="mt-2 text-[12px] leading-relaxed text-ink-3">{t.description}</div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export function FolderView({ id }: { id: string }) {
  const boards = useApp((s) => s.boards)
  const folder = boards[id]
  const app = useApp.getState()
  const kids = useMemo(() => Object.values(boards).filter((b) => b.parentId === id && !b.trashedAt).sort((a, b) => a.sort - b.sort), [boards, id])
  if (!folder) return null
  return (
    <div className="scroll-thin h-full overflow-y-auto" data-scrollable>
      <div className="mx-auto max-w-[1120px] px-10 pt-14 pb-24">
        <div className="meta">Carpeta</div>
        <h1 className="display mt-3 text-[72px] leading-[0.92]">{folder.title}</h1>
        <div className="mt-6 flex gap-2">
          <Button variant="primary" onClick={() => void app.createBoard({ title: 'Nuevo tablero', parentId: id }).then((b) => app.openBoard(b.id))}>
            <Plus size={14} /> Nuevo tablero
          </Button>
          <Button variant="outline" onClick={() => useApp.setState({ dialog: 'templates', templateTarget: { parentId: id } })}>
            Desde plantilla
          </Button>
        </div>
        <div className="mt-12">{kids.length ? <Grid boards={kids} /> : <Empty title="Carpeta vacía.">Crea un tablero o arrastra uno desde la barra lateral.</Empty>}</div>
      </div>
    </div>
  )
}

export function TrashView() {
  const boards = useApp((s) => s.boards)
  const app = useApp.getState()
  const trashed = Object.values(boards).filter((b) => b.trashedAt).sort((a, b) => b.trashedAt! - a.trashedAt!)
  const [confirm, setConfirm] = useState(false)
  return (
    <ListPage
      kicker="Papelera"
      title="Elementos eliminados"
      intro="Los tableros eliminados se quedan aquí hasta que vacíes la papelera. Restaurarlos devuelve también su tarjeta al tablero padre."
      action={
        trashed.length > 0 &&
        (confirm ? (
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-ink-2">¿Eliminar definitivamente {trashed.length}?</span>
            <Button variant="danger" onClick={() => void app.emptyTrash().then(() => setConfirm(false))}>
              Vaciar
            </Button>
            <Button onClick={() => setConfirm(false)}>Cancelar</Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setConfirm(true)}>
            <Trash2 size={14} /> Vaciar papelera
          </Button>
        ))
      }
    >
      {trashed.length === 0 && <Empty title="La papelera está vacía." />}
      {trashed.map((b) => (
        <Row key={b.id} b={b} meta={`Eliminado ${formatDate(b.trashedAt!)}`}>
          <Button onClick={() => void app.restoreBoard(b.id)}>
            <RotateCcw size={13} /> Restaurar
          </Button>
          <Button className="text-signal" onClick={() => void app.purgeBoard(b.id)}>
            Eliminar
          </Button>
        </Row>
      ))}
    </ListPage>
  )
}

export function ArchiveView() {
  const boards = useApp((s) => s.boards)
  const app = useApp.getState()
  const archived = Object.values(boards).filter((b) => b.archived && !isHiddenBoard(boards, b.id))
  return (
    <ListPage kicker="Archivo" title="Proyectos archivados" intro="Fuera de la vista diaria, pero intactos y buscables.">
      {archived.length === 0 && <Empty title="Nada archivado." />}
      {archived.map((b) => (
        <Row key={b.id} b={b} meta={`Actualizado ${formatDate(b.updatedAt)}`}>
          <Button onClick={() => void app.openBoard(b.id)}>Abrir</Button>
          <Button onClick={() => void app.updateBoard(b.id, { archived: false })}>Desarchivar</Button>
        </Row>
      ))}
    </ListPage>
  )
}

function ListPage({ kicker, title, intro, action, children }: { kicker: string; title: string; intro: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="scroll-thin h-full overflow-y-auto" data-scrollable>
      <div className="mx-auto max-w-[900px] px-10 pt-14 pb-24">
        <div className="meta">{kicker}</div>
        <div className="mt-3 flex items-end justify-between gap-6">
          <h1 className="display text-[64px] leading-[0.92]">{title}</h1>
          {action}
        </div>
        <p className="mt-4 max-w-xl text-[14px] text-ink-2">{intro}</p>
        <div className="mt-10 border-t border-rule">{children}</div>
      </div>
    </div>
  )
}

function Row({ b, meta, children }: { b: Board; meta: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-b border-rule py-3.5">
      <span className="h-3 w-3 rounded-[2px]" style={{ background: accentHex(b.color) ?? 'var(--rule-2)' }} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-medium">{b.title || 'Sin título'}</div>
        <div className="meta mt-0.5">{meta}</div>
      </div>
      <div className="flex gap-1">{children}</div>
    </div>
  )
}
