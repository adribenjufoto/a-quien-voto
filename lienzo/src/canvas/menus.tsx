import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDownToLine,
  ArrowUpToLine,
  ClipboardPaste,
  Copy,
  CopyPlus,
  FolderOpen,
  Group,
  LayoutGrid,
  Lock,
  Palette,
  PanelRightOpen,
  Pencil,
  Scissors,
  Trash2,
  Ungroup,
  Maximize,
  MousePointer2,
  Download,
} from 'lucide-react'
import { useMenu, type MenuItem } from '../components/ContextMenu'
import { useBoard } from '../store/boardStore'
import { useApp } from '../store/appStore'
import {
  addTextContent,
  align,
  bringToFront,
  copySelection,
  cutSelection,
  deleteSelection,
  duplicateSelection,
  groupSelection,
  pasteClip,
  selectAll,
  sendToBack,
  setColor,
  toggleLock,
  ungroupSelection,
  updateConnection,
  updateData,
  zoomToFit,
} from '../store/actions'
import { ACCENTS } from '../lib/colors'
import { activate } from './ElementView'
import { CREATE_ITEMS } from './toolbarItems'
import type { Connection } from '../model/types'

export const mod = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+'

export const colorPicker = (current: string | null, onPick: (c: string | null) => void): MenuItem => ({
  kind: 'custom',
  render: (close) => (
    <div className="flex flex-wrap gap-1.5 px-3 py-2">
      <button
        title="Sin color"
        onClick={() => {
          onPick(null)
          close()
        }}
        className="h-5 w-5 rounded-full border border-rule-2 bg-surface"
        style={{ backgroundImage: 'linear-gradient(135deg, transparent 45%, var(--signal) 45%, var(--signal) 55%, transparent 55%)' }}
      />
      {ACCENTS.map((a) => (
        <button
          key={a.id}
          title={a.name}
          onClick={() => {
            onPick(a.id)
            close()
          }}
          className="h-5 w-5 rounded-full transition-transform hover:scale-110"
          style={{ background: a.hex, outline: current === a.id ? '2px solid var(--ink)' : undefined, outlineOffset: 2 }}
        />
      ))}
    </div>
  ),
})

export function openElementMenu(x: number, y: number, id: string) {
  const s = useBoard.getState()
  const el = s.elements[id]
  if (!el) return
  const multi = s.selected.length > 1
  const items: MenuItem[] = []
  if (!multi) {
    if (el.type === 'board') items.push({ label: 'Abrir tablero', icon: <FolderOpen size={14} />, onSelect: () => activate(el) })
    else if (el.type === 'videoProject') items.push({ label: 'Abrir ficha', icon: <PanelRightOpen size={14} />, onSelect: () => activate(el) })
    else items.push({ label: 'Editar', icon: <Pencil size={14} />, shortcut: 'Enter', onSelect: () => activate(el), disabled: el.locked })
    if (el.type === 'heading')
      items.push({
        kind: 'submenu',
        label: 'Tamaño',
        items: ([1, 2, 3] as const).map((level) => ({ label: ['Display', 'Título', 'Etiqueta'][level - 1], onSelect: () => updateData<'heading'>(id, { level }) })),
      })
    if (el.type === 'board')
      items.push({ label: 'Exportar tablero…', icon: <Download size={14} />, onSelect: () => void useApp.getState().exportBoard((el.data as { boardId: string }).boardId) })
    items.push({ kind: 'separator' })
  }
  items.push(
    { label: 'Cortar', icon: <Scissors size={14} />, shortcut: `${mod}X`, onSelect: () => cutSelection() },
    { label: 'Copiar', icon: <Copy size={14} />, shortcut: `${mod}C`, onSelect: () => copySelection() },
    { label: 'Duplicar', icon: <CopyPlus size={14} />, shortcut: `${mod}D`, onSelect: duplicateSelection },
    { kind: 'separator' },
    { kind: 'submenu', label: 'Color', icon: <Palette size={14} />, items: [colorPicker(el.color, setColor)] },
    { label: 'Traer al frente', icon: <ArrowUpToLine size={14} />, shortcut: `${mod}]`, onSelect: bringToFront },
    { label: 'Enviar al fondo', icon: <ArrowDownToLine size={14} />, shortcut: `${mod}[`, onSelect: sendToBack },
  )
  if (multi)
    items.push({
      kind: 'submenu',
      label: 'Alinear',
      icon: <AlignStartVertical size={14} />,
      items: [
        { label: 'Izquierda', icon: <AlignStartVertical size={14} />, onSelect: () => align('left') },
        { label: 'Centro horizontal', icon: <AlignCenterVertical size={14} />, onSelect: () => align('hcenter') },
        { label: 'Derecha', icon: <AlignEndVertical size={14} />, onSelect: () => align('right') },
        { label: 'Arriba', icon: <AlignStartHorizontal size={14} />, onSelect: () => align('top') },
        { label: 'Centro vertical', icon: <AlignCenterHorizontal size={14} />, onSelect: () => align('vcenter') },
        { label: 'Abajo', icon: <AlignEndHorizontal size={14} />, onSelect: () => align('bottom') },
        { kind: 'separator' },
        { label: 'Distribuir en horizontal', onSelect: () => align('hdist') },
        { label: 'Distribuir en vertical', onSelect: () => align('vdist') },
        { label: 'Ordenar en cuadrícula', icon: <LayoutGrid size={14} />, onSelect: () => align('tidy') },
      ],
    })
  if (multi) items.push({ label: 'Agrupar', icon: <Group size={14} />, shortcut: `${mod}G`, onSelect: groupSelection })
  if (s.selected.some((sid) => s.elements[sid]?.groupId)) items.push({ label: 'Desagrupar', icon: <Ungroup size={14} />, shortcut: `${mod}⇧G`, onSelect: ungroupSelection })
  items.push(
    { label: el.locked ? 'Desbloquear' : 'Bloquear', icon: <Lock size={14} />, shortcut: `${mod}L`, onSelect: toggleLock },
    { label: 'Centrar en pantalla', icon: <Maximize size={14} />, onSelect: () => zoomToFit(s.selected) },
    { kind: 'separator' },
    { label: el.type === 'board' && !multi ? 'Mover a la papelera' : 'Eliminar', icon: <Trash2 size={14} />, shortcut: 'Supr', danger: true, onSelect: deleteSelection },
  )
  useMenu.getState().open(x, y, items)
}

export function openCanvasMenu(clientX: number, clientY: number, world: { x: number; y: number }) {
  const items: MenuItem[] = CREATE_ITEMS.filter((c) => c.menu).map((c) => ({
    label: c.label,
    icon: <c.icon size={14} />,
    shortcut: c.key?.toUpperCase(),
    onSelect: () => c.create(world),
  }))
  items.push(
    { kind: 'separator' },
    {
      label: 'Pegar',
      icon: <ClipboardPaste size={14} />,
      shortcut: `${mod}V`,
      onSelect: async () => {
        try {
          const text = await navigator.clipboard.readText()
          if (text.startsWith('lienzo-clip:')) await pasteClip(JSON.parse(text.slice(12)), world)
          else if (text) await addTextContent(text, world)
        } catch {
          useApp.getState().toast(`Usa ${mod}V para pegar desde el portapapeles`)
        }
      },
    },
    { label: 'Seleccionar todo', icon: <MousePointer2 size={14} />, shortcut: `${mod}A`, onSelect: selectAll },
    { label: 'Ver todo', icon: <Maximize size={14} />, shortcut: '⇧1', onSelect: () => zoomToFit() },
  )
  useMenu.getState().open(clientX, clientY, items)
}

export function openConnectionMenu(x: number, y: number, c: Connection) {
  const set = (p: Partial<Connection>) => updateConnection(c.id, p)
  useMenu.getState().open(x, y, [
    { label: 'Editar etiqueta', icon: <Pencil size={14} />, onSelect: () => useBoard.getState().set({ editingId: c.id, selectedConn: c.id }) },
    { kind: 'separator' },
    { label: c.headEnd === 'arrow' ? 'Quitar punta final' : 'Añadir punta final', onSelect: () => set({ headEnd: c.headEnd === 'arrow' ? 'none' : 'arrow' }) },
    { label: c.headStart === 'arrow' ? 'Quitar punta inicial' : 'Añadir punta inicial', onSelect: () => set({ headStart: c.headStart === 'arrow' ? 'none' : 'arrow' }) },
    { label: c.dashed ? 'Línea continua' : 'Línea discontinua', onSelect: () => set({ dashed: !c.dashed }) },
    { label: 'Enderezar', disabled: !c.curve, onSelect: () => set({ curve: 0 }) },
    { kind: 'submenu', label: 'Color', icon: <Palette size={14} />, items: [colorPicker(c.color, (color) => set({ color }))] },
    { kind: 'separator' },
    { label: 'Eliminar', icon: <Trash2 size={14} />, danger: true, onSelect: () => useBoard.getState().apply({ connections: { [c.id]: null } }) },
  ])
}

