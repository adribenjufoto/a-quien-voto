import { useEffect, useMemo, useRef, useState } from 'react'
import { CornerDownLeft, Download, HardDrive, LayoutDashboard, RotateCcw, Search, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useApp, breadcrumbOf, isHiddenBoard, type Theme } from '../store/appStore'
import { useBoard } from '../store/boardStore'
import { focusElement } from '../store/actions'
import { TEMPLATES } from '../templates/youtube'
import { applyTemplate } from '../templates/apply'
import { TYPE_LABEL } from '../model/factory'
import { formatBytes, formatDate } from '../lib/text'
import { mod } from '../canvas/menus'
import { Button, Kbd, Modal, cx } from './ui'
import type { BackupInfo } from '../db/archive'
import type { SearchHit } from '../model/types'

// ------------------------------------------------------------------ search
export function SearchDialog() {
  const open = useApp((s) => s.dialog === 'search')
  const close = () => useApp.getState().setDialog(null)
  return (
    <Modal open={open} onClose={close} width={640} label="Buscar">
      <SearchBody onClose={close} />
    </Modal>
  )
}

function SearchBody({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [active, setActive] = useState(0)
  const boards = useApp((s) => s.boards)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    const t = setTimeout(async () => {
      await useBoard.getState().flush()
      const res = (await useApp.getState().repo?.search(q)) ?? []
      if (alive) {
        setHits(res.filter((h) => boards[h.boardId] && !isHiddenBoard(boards, h.boardId)))
        setActive(0)
      }
    }, 120)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q, boards])

  const go = async (h: SearchHit) => {
    onClose()
    const app = useApp.getState()
    await app.openBoard(h.boardId)
    if (h.kind === 'element') {
      // Wait for the board to render, then centre on the element.
      const wait = (n: number) => {
        const s = useBoard.getState()
        if (s.boardId === h.boardId && !s.loading && s.elements[h.id] && s.measured[h.id]) focusElement(h.id)
        else if (n > 0) setTimeout(() => wait(n - 1), 60)
        else focusElement(h.id)
      }
      wait(30)
    }
  }

  const empty = !q.trim()
  const recent = useMemo(
    () => Object.values(boards).filter((b) => b.openedAt && !isHiddenBoard(boards, b.id)).sort((a, b) => b.openedAt! - a.openedAt!).slice(0, 6),
    [boards],
  )
  const list: SearchHit[] = empty ? recent.map((b) => ({ kind: 'board', id: b.id, boardId: b.id, title: b.title, snippet: '' })) : hits

  return (
    <div>
      <div className="flex items-center gap-3 border-b border-rule px-5">
        <Search size={16} className="text-ink-3" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(list.length - 1, a + 1))
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(0, a - 1))
            }
            if (e.key === 'Enter' && list[active]) void go(list[active])
          }}
          placeholder="Buscar en todos los tableros, notas, tareas, guiones…"
          className="h-14 flex-1 bg-transparent text-[16px] outline-none"
        />
        <Kbd>Esc</Kbd>
      </div>
      <div ref={listRef} className="scroll-thin max-h-[52vh] overflow-y-auto p-2">
        <div className="meta px-3 py-2">{empty ? 'Recientes' : `${hits.length} resultados`}</div>
        {list.map((h, i) => {
          const crumbs = breadcrumbOf(boards, h.boardId)
          return (
            <button
              key={`${h.kind}-${h.id}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => void go(h)}
              className={cx('flex w-full items-start gap-3 rounded-none px-3 py-2.5 text-left', i === active && 'bg-ink/[0.06]')}
            >
              <span className="meta mt-0.5 w-20 shrink-0">{h.kind === 'board' ? 'Tablero' : TYPE_LABEL[h.type!]}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15.5px] font-medium">{h.title || 'Sin título'}</span>
                {h.snippet && <span className="mt-0.5 block truncate text-[13.5px] text-ink-2">{h.snippet}</span>}
                <span className="meta mt-1 block truncate normal-case">{crumbs.map((c) => c.title).join(' / ')}</span>
              </span>
              {i === active && <CornerDownLeft size={13} className="mt-1 text-ink-3" />}
            </button>
          )
        })}
        {!empty && !hits.length && <div className="px-3 py-6 text-[14.5px] text-ink-3">Sin resultados para «{q}».</div>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ templates
export function TemplatesDialog() {
  const open = useApp((s) => s.dialog === 'templates')
  const target = useApp((s) => s.templateTarget)
  const boards = useApp((s) => s.boards)
  const [sel, setSel] = useState(TEMPLATES[0].id)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => useApp.setState({ dialog: null, templateTarget: null })
  useEffect(() => {
    if (open) {
      setSel(target?.templateId ?? TEMPLATES[0].id)
      setTitle('')
    }
  }, [open, target?.templateId])
  const t = TEMPLATES.find((x) => x.id === sel)!
  const parent = target?.parentId ? boards[target.parentId] : null

  const create = async () => {
    setBusy(true)
    try {
      const rootId = await applyTemplate(t, target?.parentId ?? null, title || t.name)
      close()
      if (!parent || parent.kind === 'folder') await useApp.getState().openBoard(rootId)
      else useApp.getState().toast(`Plantilla «${t.name}» añadida a este tablero`, 'success')
    } catch (e) {
      useApp.getState().toast(e instanceof Error ? e.message : 'No se pudo crear la plantilla', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} width={880} title="Plantillas" label="Plantillas">
      <div className="flex h-[520px]">
        <div className="scroll-thin w-[300px] shrink-0 overflow-y-auto border-r border-rule p-2">
          {(['YouTube', 'General'] as const).map((cat) => (
            <div key={cat} className="mb-3">
              <div className="meta px-3 py-2">{cat}</div>
              {TEMPLATES.filter((x) => x.category === cat).map((x) => (
                <button key={x.id} onClick={() => setSel(x.id)} onDoubleClick={() => void create()} className={cx('flex w-full items-center gap-3 rounded-none px-3 py-2 text-left text-[14.5px]', sel === x.id ? 'bg-ink text-paper' : 'hover:bg-ink/[0.05]')}>
                  <span className="h-2 w-2 shrink-0 rounded-none" style={{ background: x.accent }} />
                  {x.name}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-1 flex-col p-8">
          <div className="meta">{t.category}</div>
          <div className="display mt-3 text-[48px] leading-[0.95]">{t.name}</div>
          <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-ink-2">{t.description}</p>
          <div className="mt-6 h-24 w-full rounded-none" style={{ background: `linear-gradient(90deg, ${t.accent} 0 30%, var(--surface-2) 30% 100%)` }} />
          <label className="mt-8 block">
            <span className="meta">Nombre</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void create()} placeholder={t.name} className="field mt-1 text-[16.5px]" />
          </label>
          <div className="mt-auto flex items-center justify-between pt-6">
            <span className="text-[13.5px] text-ink-3">{parent ? `Se creará dentro de «${parent.title}»` : 'Se creará como proyecto nuevo'}</span>
            <Button variant="primary" disabled={busy} onClick={() => void create()}>
              <LayoutDashboard size={14} /> Crear
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

// ------------------------------------------------------------------ settings / data
export function SettingsDialog() {
  const open = useApp((s) => s.dialog === 'settings')
  return (
    <Modal open={open} onClose={() => useApp.getState().setDialog(null)} width={720} title="Ajustes y datos" label="Ajustes">
      {open && <SettingsBody />}
    </Modal>
  )
}

function SettingsBody() {
  const app = useApp.getState()
  const theme = useApp((s) => s.theme)
  const platform = useApp((s) => s.platform)
  const [backups, setBackups] = useState<BackupInfo[]>([])
  const [location, setLocation] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const refresh = () => void app.listBackups().then(setBackups)
  useEffect(() => {
    refresh()
    void platform?.backups.location().then(setLocation)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), 'error')
    } finally {
      setBusy(false)
      refresh()
    }
  }
  const reasonLabel: Record<string, string> = { manual: 'Manual', auto: 'Automática', 'pre-restore': 'Antes de restaurar' }

  return (
    <div className="scroll-thin max-h-[calc(80vh-70px)] overflow-y-auto">
      <section className="border-b border-rule px-6 py-5">
        <div className="meta mb-3">Apariencia</div>
        <div className="inline-flex rounded-none border border-rule p-0.5">
          {(['light', 'dark', 'system'] as Theme[]).map((t) => (
            <button key={t} onClick={() => app.setTheme(t)} className={cx('h-7 rounded-none px-3 text-[13.5px]', theme === t ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink')}>
              {{ light: 'Claro', dark: 'Oscuro', system: 'Sistema' }[t]}
            </button>
          ))}
        </div>
      </section>

      <section className="border-b border-rule px-6 py-5">
        <div className="meta mb-3">Exportar e importar</div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void run(app.exportAll)}>
            <Download size={14} /> Exportar todo (.lienzo)
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => void run(() => app.importFile(null))}>
            <Upload size={14} /> Importar proyecto
          </Button>
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed text-ink-3">Un archivo .lienzo es un zip con tus datos en JSON y todos los archivos multimedia. Importar añade copias, nunca sobrescribe lo existente.</p>
      </section>

      <section className="px-6 py-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="meta">Copias de seguridad</div>
          <div className="flex gap-2">
            <Button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const f = await platform!.openFile(['.lienzo', '.zip'])
                  if (f) {
                    pendingFile = f.bytes
                    setConfirm(`file:${f.name}`)
                  }
                })
              }
            >
              <Upload size={13} /> Restaurar desde archivo
            </Button>
            <Button variant="primary" disabled={busy} onClick={() => void run(() => app.backupNow('manual'))}>
              Crear copia ahora
            </Button>
          </div>
        </div>
        <p className="mb-3 text-[13.5px] leading-relaxed text-ink-3">
          Se crea una copia automática al día (se conservan las 15 últimas). Restaurar reemplaza todos los datos actuales, pero antes se guarda una copia de seguridad del estado actual.
          {location && (
            <>
              <br />
              <HardDrive size={11} className="mr-1 inline" /> <span className="font-sans tabular-nums">{location}</span>
            </>
          )}
        </p>
        {confirm && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-none border border-signal bg-signal-soft px-4 py-3">
            <span className="text-[14.5px]">¿Reemplazar todos los datos por {confirm.startsWith('file:') ? `«${confirm.slice(5)}»` : 'esta copia'}?</span>
            <div className="flex gap-2">
              <Button
                variant="danger"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    if (confirm.startsWith('file:')) await app.restoreBackup({ bytes: pendingFile! })
                    else await app.restoreBackup({ key: confirm })
                    setConfirm(null)
                    app.setDialog(null)
                  })
                }
              >
                Restaurar
              </Button>
              <Button onClick={() => setConfirm(null)}>Cancelar</Button>
            </div>
          </div>
        )}
        <div className="border-t border-rule">
          {backups.length === 0 && <div className="py-4 text-[14.5px] text-ink-3">Todavía no hay copias.</div>}
          {backups.map((b) => (
            <div key={b.key} className="flex items-center gap-3 border-b border-rule py-2.5">
              <div className="min-w-0 flex-1">
                <div className="text-[14.5px] font-medium">{formatDate(b.createdAt)}</div>
                <div className="meta mt-0.5">
                  {reasonLabel[b.reason] ?? b.reason} · {formatBytes(b.size)}
                </div>
              </div>
              <Button onClick={() => setConfirm(b.key)}>
                <RotateCcw size={13} /> Restaurar
              </Button>
              <Button onClick={() => void run(() => app.downloadBackup(b.key))} title="Guardar una copia del archivo">
                <Download size={13} />
              </Button>
              <Button onClick={() => void run(() => app.deleteBackup(b.key))} title="Eliminar copia">
                <Trash2 size={13} />
              </Button>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-rule bg-surface-2 px-6 py-5">
        <div className="flex items-start gap-3">
          <ShieldCheck size={16} className="mt-0.5 text-ink-2" />
          <div className="text-[13.5px] leading-relaxed text-ink-2">
            <strong className="text-ink">Privado y local.</strong> Sin cuentas, sin servidores, sin telemetría. Todo se guarda en {platform?.kind === 'desktop' ? 'una base de datos SQLite en tu carpeta de datos de la aplicación' : 'el almacenamiento local de este navegador (SQLite + IndexedDB)'}. Solo se usa Internet, si está disponible, para miniaturas y títulos de YouTube.
          </div>
        </div>
      </section>
    </div>
  )
}
let pendingFile: Uint8Array | null = null

// ------------------------------------------------------------------ shortcuts
const SHORTCUTS: [string, [string, string][]][] = [
  [
    'Crear',
    [
      ['N', 'Nota'],
      ['T', 'Lista de tareas'],
      ['H', 'Encabezado'],
      ['C', 'Columna'],
      ['B', 'Tablero'],
      ['I', 'Imagen'],
      ['K', 'Enlace'],
      ['U', 'Archivo'],
      ['Y', 'Referencia de YouTube'],
      ['P', 'Proyecto de vídeo'],
      ['L', 'Flecha'],
      ['Doble clic', 'Nota en el lienzo'],
    ],
  ],
  [
    'Editar',
    [
      [`${mod}Z`, 'Deshacer'],
      [`${mod}⇧Z`, 'Rehacer'],
      [`${mod}C / X / V`, 'Copiar / cortar / pegar'],
      [`${mod}D`, 'Duplicar'],
      [`${mod}G`, 'Agrupar'],
      [`${mod}⇧G`, 'Desagrupar'],
      [`${mod}L`, 'Bloquear'],
      [`${mod}] / [`, 'Frente / fondo'],
      ['Supr', 'Eliminar'],
      ['Enter', 'Editar / abrir'],
      ['Esc', 'Terminar / deseleccionar'],
      ['Flechas', 'Mover 1 px (⇧ 10 px)'],
    ],
  ],
  [
    'Navegar',
    [
      ['Rueda', 'Desplazar'],
      [`${mod} + rueda`, 'Zoom'],
      ['Espacio + arrastrar', 'Mover el lienzo'],
      ['+ / −', 'Acercar / alejar'],
      [`${mod}0`, 'Zoom 100 %'],
      ['⇧1', 'Ver todo'],
      ['⇧2', 'Ver selección'],
      [`${mod}K`, 'Buscar'],
      [`${mod}\\`, 'Barra lateral'],
      ['Alt al arrastrar', 'Sin alineación'],
      ['?', 'Esta ayuda'],
    ],
  ],
]

export function ShortcutsDialog() {
  const open = useApp((s) => s.dialog === 'shortcuts')
  return (
    <Modal open={open} onClose={() => useApp.getState().setDialog(null)} width={820} title="Atajos de teclado" label="Atajos">
      <div className="grid grid-cols-3 gap-8 px-6 py-6">
        {SHORTCUTS.map(([group, rows]) => (
          <div key={group}>
            <div className="meta mb-3">{group}</div>
            {rows.map(([k, label]) => (
              <div key={label} className="flex items-center justify-between gap-3 border-b border-rule py-1.5 text-[13.5px]">
                <span className="text-ink-2">{label}</span>
                <Kbd>{k}</Kbd>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  )
}
