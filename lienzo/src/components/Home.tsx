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
  const dark = index !== undefined && index % 5 === 3 && !hex
  return (
    <button
      onClick={() => void useApp.getState().openBoard(b.id)}
      onContextMenu={(e) => {
        e.preventDefault()
        useMenu.getState().open(e.clientX, e.clientY, boardMenu(b))
      }}
      className="group/tile fade-in flex flex-col text-left"
    >
      <div className={cx('relative aspect-[4/5] w-full overflow-hidden rounded-2xl transition-colors duration-300', dark ? 'panel' : 'bg-surface group-hover/tile:bg-surface-2')}>
        {/* plan & elevation guides */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-current opacity-[0.12]" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-current opacity-[0.12]" />
        <div className="absolute top-3 right-3 left-3 flex items-start justify-between">
          <span className="meta !text-current opacity-60">{b.kind === 'folder' ? '(Carpeta)' : '(Tablero)'}</span>
          {b.kind === 'folder' ? <Folder size={13} className="opacity-50" /> : <ArrowUpRight size={14} className="opacity-0 transition group-hover/tile:opacity-70" />}
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="flex aspect-[3/4] w-[38%] items-end justify-start rounded-lg p-2 transition-transform duration-500 ease-out-soft group-hover/tile:-translate-y-1"
            style={{ background: hex ?? (dark ? 'var(--maple)' : 'var(--oak)') }}
          >
            <span className={cx('wordmark text-[28px]', hex || dark ? 'text-[#131316]' : 'text-[#e4e2dd]')}>{(b.title || 'T').slice(0, 1)}</span>
          </div>
        </div>
        <div className="absolute right-3 bottom-3 left-3 flex justify-between">
          <span className="meta !text-current opacity-60">
            {b.kind === 'folder' ? `${sub} ${sub === 1 ? 'tablero' : 'tableros'}` : `${count ?? 0} el.`}
          </span>
          {sub > 0 && b.kind !== 'folder' && <span className="meta !text-current opacity-60">+{sub}</span>}
        </div>
      </div>
      <div className="mt-2 flex items-baseline gap-2 border-t border-ink pt-1.5">
        <span className="meta shrink-0 !text-ink">{index !== undefined ? String(index + 1).padStart(2, '0') : '—'} /</span>
        <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{b.title || 'Sin título'}</span>
      </div>
    </button>
  )
}

function Grid({ boards }: { boards: Board[] }) {
  const counts = useCounts(boards.map((b) => b.id))
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-x-3 gap-y-7">
      {boards.map((b, i) => (
        <BoardTile key={b.id} b={b} count={counts[b.id]} index={i} />
      ))}
    </div>
  )
}

function SectionTitle({ count, title, action }: { count?: number; title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <h2 className="display text-[44px]">{title}</h2>
      <div className="flex items-center gap-4">
        {action}
        {count !== undefined && <span className="display bracket text-[44px]">{String(count).padStart(2, '0')}</span>}
      </div>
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
  const { roots, recents, total } = useMemo(() => {
    const visible = Object.values(boards).filter((b) => !isHiddenBoard(boards, b.id) && !b.archived)
    return {
      roots: visible.filter((b) => !b.parentId).sort((a, b) => a.sort - b.sort),
      recents: visible.filter((b) => b.openedAt && b.kind === 'board').sort((a, b) => b.openedAt! - a.openedAt!).slice(0, 6),
      total: visible.filter((b) => b.kind === 'board').length,
    }
  }, [boards])
  const now = new Date()
  const today = now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="scroll-thin h-full overflow-y-auto" data-scrollable>
      <div className="mx-auto max-w-[1180px] px-8 pt-8 pb-24">
        <header className="panel @container relative overflow-hidden px-[3cqw] pt-5 pb-[1.2cqw]">
          <div className="flex items-start justify-between text-[12.5px] font-medium opacity-70">
            <span>Mesa de trabajo local · {total} {total === 1 ? 'tablero' : 'tableros'}</span>
            <span className="first-letter:uppercase">{today}</span>
          </div>
          <h1 className="wordmark -mx-[0.6cqw] mt-[9cqw] text-[21.2cqw] whitespace-nowrap" aria-label="Lienzo">
            Lienzo
          </h1>
        </header>

        <div className="grid grid-cols-1 gap-6 border-b border-rule py-5 md:grid-cols-[1fr_1.3fr_1.6fr]">
          <div className="meta !text-ink">({greeting()})</div>
          <p className="max-w-sm text-[14.5px] leading-snug text-ink-2">Ideas, guiones, referencias y proyectos dibujados como un plano: en planta y en alzado. Todo se guarda solo en este ordenador.</p>
          <div className="flex flex-wrap items-start gap-1.5 md:justify-end">
            <Button variant="primary" onClick={() => void app.createBoard({ title: 'Nuevo proyecto', parentId: null }).then((b) => app.openBoard(b.id))}>
              <Plus size={14} /> Nuevo tablero
            </Button>
            <Button variant="outline" onClick={() => useApp.setState({ dialog: 'templates', templateTarget: { parentId: null } })}>
              Plantillas
            </Button>
            <Button variant="ghost" onClick={() => void app.createBoard({ title: 'Nueva carpeta', parentId: null, kind: 'folder' })}>
              <FolderPlus size={14} /> Carpeta
            </Button>
            <Button variant="ghost" onClick={() => void app.importFile(null)}>
              <Upload size={14} /> Importar
            </Button>
          </div>
        </div>

        {recents.length > 0 && (
          <section className="mt-14">
            <SectionTitle title="Recientes" count={recents.length} />
            <Grid boards={recents} />
          </section>
        )}

        <section className="mt-16">
          <SectionTitle title="Proyectos" count={roots.length} />
          {roots.length ? <Grid boards={roots} /> : <Empty title="Aún no hay proyectos.">Crea un tablero en blanco o empieza con una plantilla pensada para YouTube.</Empty>}
        </section>

        <section className="mt-16">
          <SectionTitle title="Empezar con una plantilla" count={TEMPLATES.length} />
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] border-t border-l border-rule">
            {TEMPLATES.slice(0, 8).map((t, i) => (
              <button
                key={t.id}
                onClick={() => useApp.setState({ dialog: 'templates', templateTarget: { parentId: null, templateId: t.id } })}
                className={cx('group/tp flex min-h-[200px] flex-col border-r border-b border-rule p-4 text-left transition-colors', i === 0 ? 'panel' : 'bg-surface hover:bg-surface-2')}
              >
                <div className="flex items-center justify-between">
                  <span className="meta !text-current opacity-60">T_{String(i + 1).padStart(2, '0')}</span>
                  <span className="meta !text-current opacity-60">({t.category})</span>
                </div>
                <div className="display mt-auto pt-10 text-[26px]">{t.name}</div>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <div className="text-[13.5px] leading-snug opacity-60">{t.description}</div>
                  <span className="h-3 w-3 shrink-0" style={{ background: t.accent }} />
                </div>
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
        <div className="meta">(Carpeta) · {kids.length} {kids.length === 1 ? 'elemento' : 'elementos'}</div>
        <h1 className="display mt-3 border-b border-ink pb-4 text-[72px] leading-[0.92]">{folder.title}</h1>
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
            <span className="text-[13.5px] text-ink-2">¿Eliminar definitivamente {trashed.length}?</span>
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
          <Button className="text-[#b23a26]" onClick={() => void app.purgeBoard(b.id)}>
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
        <div className="meta">({kicker})</div>
        <div className="mt-3 flex items-end justify-between gap-6">
          <h1 className="display text-[64px] leading-[0.92]">{title}</h1>
          {action}
        </div>
        <p className="mt-4 max-w-xl text-[15.5px] text-ink-2">{intro}</p>
        <div className="mt-10 border-t border-rule">{children}</div>
      </div>
    </div>
  )
}

function Row({ b, meta, children }: { b: Board; meta: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-b border-rule py-3.5">
      <span className="h-3 w-3 rounded-none" style={{ background: accentHex(b.color) ?? 'var(--rule-2)' }} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15.5px] font-medium">{b.title || 'Sin título'}</div>
        <div className="meta mt-0.5">{meta}</div>
      </div>
      <div className="flex gap-1">{children}</div>
    </div>
  )
}
