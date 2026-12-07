import {
  CheckSquare,
  Clapperboard,
  Code2,
  Columns3,
  FileUp,
  Film,
  Heading,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  Minus,
  MoveUpRight,
  Palette,
  StickyNote,
  FileText,
  MonitorPlay,
  ScrollText,
  type LucideIcon,
} from 'lucide-react'
import { addElement, addFiles, addFreeLine, viewportCenter } from '../store/actions'
import { useApp } from '../store/appStore'
import { useBoard } from '../store/boardStore'

export interface CreateItem {
  id: string
  label: string
  icon: LucideIcon
  key?: string
  menu: boolean
  group: 'basic' | 'media' | 'youtube' | 'structure'
  create(pos?: { x: number; y: number }): void
}

export const pickFiles = (accept: string, pos?: { x: number; y: number }, columnId?: string) => {
  const input = document.createElement('input')
  input.type = 'file'
  input.multiple = true
  input.accept = accept
  input.onchange = () => {
    const files = [...(input.files ?? [])]
    if (files.length) void addFiles(files, pos ?? viewportCenter(), { columnId })
  }
  input.click()
}

const createBoardCard = async (pos?: { x: number; y: number }) => {
  const parentId = useBoard.getState().boardId
  if (!parentId) return
  const p = pos ?? viewportCenter()
  // The card is added as a regular (undoable) element; undo trashes the board, redo restores it.
  const b = await useApp.getState().createBoard({ title: 'Nuevo tablero', parentId, card: false })
  addElement('board', { x: Math.round(p.x - 84), y: Math.round(p.y - 60) }, { boardId: b.id }, { center: false })
}

export const CREATE_ITEMS: CreateItem[] = [
  { id: 'note', label: 'Nota', icon: StickyNote, key: 'n', menu: true, group: 'basic', create: (p) => addElement('note', p, {}, { edit: true, center: !p }) },
  { id: 'todo', label: 'Lista de tareas', icon: CheckSquare, key: 't', menu: true, group: 'basic', create: (p) => addElement('todo', p, {}, { edit: true, center: !p }) },
  { id: 'doc', label: 'Documento', icon: FileText, key: 'd', menu: true, group: 'basic', create: (p) => {
    const el = addElement('doc', p, {}, { center: !p })
    if (el) useApp.setState({ pageOpen: el.id })
  } },
  { id: 'heading', label: 'Encabezado', icon: Heading, key: 'h', menu: true, group: 'basic', create: (p) => addElement('heading', p, {}, { edit: true, center: !p }) },
  { id: 'column', label: 'Columna', icon: Columns3, key: 'c', menu: true, group: 'structure', create: (p) => addElement('column', p, {}, { edit: true, center: !p }) },
  { id: 'mosaic', label: 'Mosaico (moodboard)', icon: LayoutGrid, key: 'm', menu: true, group: 'structure', create: (p) => addElement('column', p, { title: 'Moodboard', layout: 'masonry' }, { extra: { w: 760 }, center: !p }) },
  { id: 'board', label: 'Tablero', icon: LayoutDashboard, key: 'b', menu: true, group: 'structure', create: (p) => void createBoardCard(p) },
  { id: 'line', label: 'Flecha', icon: MoveUpRight, key: 'l', menu: false, group: 'structure', create: () => addFreeLine() },
  { id: 'divider', label: 'Separador', icon: Minus, menu: true, group: 'structure', create: (p) => addElement('divider', p, {}, { edit: true, center: !p }) },
  { id: 'image', label: 'Imagen', icon: ImageIcon, key: 'i', menu: true, group: 'media', create: (p) => pickFiles('image/*', p) },
  { id: 'video', label: 'Vídeo local', icon: Film, menu: true, group: 'media', create: (p) => pickFiles('video/*', p) },
  { id: 'file', label: 'Archivo', icon: FileUp, key: 'u', menu: true, group: 'media', create: (p) => pickFiles('*/*', p) },
  { id: 'link', label: 'Enlace', icon: Link2, key: 'k', menu: true, group: 'media', create: (p) => addElement('link', p, {}, { edit: true, center: !p }) },
  { id: 'code', label: 'Bloque de código', icon: Code2, menu: true, group: 'media', create: (p) => addElement('code', p, {}, { edit: true, center: !p }) },
  { id: 'swatch', label: 'Color', icon: Palette, menu: true, group: 'media', create: (p) => addElement('swatch', p, {}, { edit: true, center: !p }) },
  { id: 'youtube', label: 'Referencia de YouTube', icon: MonitorPlay, key: 'y', menu: true, group: 'youtube', create: (p) => addElement('youtube', p, {}, { edit: true, center: !p }) },
  { id: 'videoProject', label: 'Proyecto de vídeo', icon: Clapperboard, key: 'p', menu: true, group: 'youtube', create: (p) => {
    const el = addElement('videoProject', p, { title: '' }, { center: !p })
    if (el) useApp.setState({ projectDrawer: { elementId: el.id, boardId: el.boardId } })
  } },
  { id: 'script', label: 'Guion', icon: ScrollText, key: 'g', menu: true, group: 'youtube', create: (p) => {
    const el = addElement('script', p, {}, { center: !p })
    if (el) useApp.setState({ pageOpen: el.id })
  } },
]
