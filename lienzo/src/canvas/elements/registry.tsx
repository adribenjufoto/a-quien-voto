import type { ComponentType } from 'react'
import type { ElementType } from '../../model/types'
import type { CardProps } from './types'
import { CodeCard, DividerCard, HeadingCard, NoteCard } from './TextCards'
import { FileCard, ImageCard, LinkCard, SwatchCard, VideoCard, YouTubeCard } from './MediaCards'
import { BoardCard, ColumnCard, TodoCard } from './StructureCards'
import { VideoProjectCard } from './VideoProjectCard'
import { ScriptCard } from './ScriptCard'
import { DocCard } from './DocCard'

export const RENDERERS: { [K in ElementType]: ComponentType<CardProps<K>> } = {
  note: NoteCard,
  todo: TodoCard,
  image: ImageCard,
  video: VideoCard,
  link: LinkCard,
  youtube: YouTubeCard,
  file: FileCard,
  column: ColumnCard,
  board: BoardCard,
  heading: HeadingCard,
  divider: DividerCard,
  code: CodeCard,
  swatch: SwatchCard,
  videoProject: VideoProjectCard,
  script: ScriptCard,
  doc: DocCard,
}

/** Types that are edited in place on double-click (others open something). */
export const EDITABLE: ReadonlySet<ElementType> = new Set(['note', 'todo', 'image', 'video', 'link', 'youtube', 'column', 'heading', 'divider', 'code', 'swatch'])
