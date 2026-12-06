import { TemplateBuilder } from './builder'
import type { Template, TemplateOptions } from './youtube'
import { useApp } from '../store/appStore'
import { useBoard } from '../store/boardStore'

/** Materialises a template as real boards/elements in the database. */
export async function applyTemplate(t: Template, parentId: string | null, title: string, pos?: { x: number; y: number }, opts?: TemplateOptions) {
  const app = useApp.getState()
  if (!app.repo) throw new Error('La base de datos no está lista.')
  const tb = new TemplateBuilder()
  const rootId = t.build(tb, parentId, title.trim() || t.name, opts)
  await useBoard.getState().flush()
  await app.repo.insertAll(tb.snapshot())
  await app.reloadBoards()
  const parent = parentId ? useApp.getState().boards[parentId] : null
  if (parent?.kind === 'board') await app.placeCard(parent.id, rootId, pos)
  if (parentId) app.setExpanded(parentId, true)
  app.bump()
  return rootId
}
