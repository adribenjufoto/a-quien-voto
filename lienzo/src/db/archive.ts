import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import type { AnyElement, Board, Connection } from '../model/types'
import { newId } from '../lib/ids'
import type { Repo, Snapshot } from './repo'
import type { BlobStore } from './storage'

/**
 * Archive format (.lienzo = zip):
 *   manifest.json  { app, format, createdAt, scope, rootBoardIds }
 *   data.json      Snapshot (boards, elements, connections, assets)
 *   assets/<key>   media files
 */
export const ARCHIVE_FORMAT = 1

export interface Manifest {
  app: 'lienzo'
  format: number
  createdAt: number
  scope: 'all' | 'boards'
  rootBoardIds: string[]
}

export interface Archive {
  manifest: Manifest
  snapshot: Snapshot
  files: Map<string, Uint8Array>
}

export const assetRefs = (el: AnyElement): string[] => {
  const d = el.data as unknown as Record<string, unknown>
  return [d.assetId, d.thumbnailAssetId].filter((v): v is string => typeof v === 'string' && !!v)
}

/** All boards in the subtrees rooted at `rootIds`. */
export const collectSubtree = (boards: Board[], rootIds: string[]): Board[] => {
  const byParent = new Map<string | null, Board[]>()
  for (const b of boards) byParent.set(b.parentId, [...(byParent.get(b.parentId) ?? []), b])
  const out: Board[] = []
  const stack = boards.filter((b) => rootIds.includes(b.id))
  const seen = new Set<string>()
  while (stack.length) {
    const b = stack.pop()!
    if (seen.has(b.id)) continue
    seen.add(b.id)
    out.push(b)
    stack.push(...(byParent.get(b.id) ?? []))
  }
  return out
}

export async function buildArchive(repo: Repo, assets: BlobStore, rootBoardIds?: string[]): Promise<Uint8Array> {
  const full = await repo.snapshot()
  let snap: Snapshot = full
  if (rootBoardIds) {
    const boards = collectSubtree(full.boards, rootBoardIds)
    const ids = new Set(boards.map((b) => b.id))
    const elements = full.elements.filter((e) => ids.has(e.boardId))
    const used = new Set(elements.flatMap(assetRefs))
    snap = {
      boards,
      elements,
      connections: full.connections.filter((c) => ids.has(c.boardId)),
      assets: full.assets.filter((a) => used.has(a.id)),
    }
  }
  const manifest: Manifest = {
    app: 'lienzo',
    format: ARCHIVE_FORMAT,
    createdAt: Date.now(),
    scope: rootBoardIds ? 'boards' : 'all',
    rootBoardIds: rootBoardIds ?? full.boards.filter((b) => !b.parentId).map((b) => b.id),
  }
  const files: Zippable = {
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
    'data.json': strToU8(JSON.stringify(snap)),
  }
  for (const a of snap.assets) {
    const bytes = await assets.get(a.id)
    // Media is usually already compressed: store without deflate to keep exports fast.
    if (bytes) files[`assets/${a.id}`] = [bytes, { level: 0 }]
  }
  return zipSync(files, { level: 6 })
}

export function readArchive(bytes: Uint8Array): Archive {
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(bytes)
  } catch {
    throw new Error('El archivo no es un paquete de Lienzo válido (zip ilegible).')
  }
  if (!entries['manifest.json'] || !entries['data.json']) throw new Error('Faltan manifest.json o data.json en el archivo.')
  const manifest = JSON.parse(strFromU8(entries['manifest.json'])) as Manifest
  if (manifest.app !== 'lienzo') throw new Error('El archivo no fue creado por Lienzo.')
  if (manifest.format > ARCHIVE_FORMAT) throw new Error('El archivo procede de una versión más reciente de Lienzo.')
  const snapshot = JSON.parse(strFromU8(entries['data.json'])) as Snapshot
  for (const k of ['boards', 'elements', 'connections', 'assets'] as const)
    if (!Array.isArray(snapshot[k])) throw new Error(`data.json no contiene "${k}".`)
  const files = new Map<string, Uint8Array>()
  for (const [k, v] of Object.entries(entries)) if (k.startsWith('assets/') && k.length > 7) files.set(k.slice(7), v)
  return { manifest, snapshot, files }
}

const remapAsset = (id: string) => {
  const dot = id.lastIndexOf('.')
  return newId() + (dot > 0 ? id.slice(dot) : '')
}

/** Gives every entity a fresh id so imported content never collides with existing data. */
export function remapSnapshot(s: Snapshot, rootIds: string[], newParentId: string | null) {
  const bMap = new Map(s.boards.map((b) => [b.id, newId()]))
  const eMap = new Map(s.elements.map((e) => [e.id, newId()]))
  const aMap = new Map(s.assets.map((a) => [a.id, remapAsset(a.id)]))
  const gMap = new Map<string, string>()
  const now = Date.now()

  const boards: Board[] = s.boards.map((b) => ({
    ...b,
    id: bMap.get(b.id)!,
    parentId: rootIds.includes(b.id) ? newParentId : b.parentId ? (bMap.get(b.parentId) ?? newParentId) : newParentId,
    updatedAt: now,
  }))
  const elements: AnyElement[] = s.elements
    .filter((e) => bMap.has(e.boardId))
    .map((e) => {
      const data = { ...(e.data as unknown as Record<string, unknown>) }
      if (typeof data.boardId === 'string') data.boardId = bMap.get(data.boardId) ?? null
      if (typeof data.assetId === 'string') data.assetId = aMap.get(data.assetId) ?? data.assetId
      if (typeof data.thumbnailAssetId === 'string') data.thumbnailAssetId = aMap.get(data.thumbnailAssetId) ?? null
      let groupId = e.groupId
      if (groupId) {
        if (!gMap.has(groupId)) gMap.set(groupId, newId())
        groupId = gMap.get(groupId)!
      }
      return {
        ...e,
        id: eMap.get(e.id)!,
        boardId: bMap.get(e.boardId)!,
        parentId: e.parentId ? (eMap.get(e.parentId) ?? null) : null,
        groupId,
        data: data as AnyElement['data'],
      }
    })
    .filter((e) => !(e.type === 'board' && !(e.data as { boardId: string | null }).boardId))
  const connections: Connection[] = s.connections
    .filter((c) => bMap.has(c.boardId))
    .map((c) => ({
      ...c,
      id: newId(),
      boardId: bMap.get(c.boardId)!,
      from: { ...c.from, elementId: c.from.elementId ? (eMap.get(c.from.elementId) ?? null) : null },
      to: { ...c.to, elementId: c.to.elementId ? (eMap.get(c.to.elementId) ?? null) : null },
    }))
  const assets = s.assets.map((a) => ({ ...a, id: aMap.get(a.id)! }))
  return {
    snapshot: { boards, elements, connections, assets },
    rootIds: rootIds.map((id) => bMap.get(id)).filter((x): x is string => !!x),
    assetMap: aMap,
  }
}

/** Import an archive as new copies placed under `parentId` (null = top level). */
export async function importArchive(repo: Repo, assets: BlobStore, archive: Archive, parentId: string | null) {
  const roots = archive.manifest.rootBoardIds.filter((id) => archive.snapshot.boards.some((b) => b.id === id))
  const { snapshot, rootIds, assetMap } = remapSnapshot(archive.snapshot, roots, parentId)
  for (const a of archive.snapshot.assets) {
    const bytes = archive.files.get(a.id)
    if (bytes) await assets.put(assetMap.get(a.id)!, bytes, a.mime)
  }
  await repo.insertAll(snapshot)
  return rootIds
}

/** Replaces ALL data with the archive's content. Callers must create a safety backup first. */
export async function restoreArchive(repo: Repo, assets: BlobStore, archive: Archive) {
  for (const a of archive.snapshot.assets) {
    const bytes = archive.files.get(a.id)
    if (bytes) await assets.put(a.id, bytes, a.mime)
  }
  await repo.replaceAll(archive.snapshot)
}

// ---------------- backups ----------------
export interface BackupInfo {
  key: string
  size: number
  createdAt: number
  reason: string
}

const pad = (n: number) => String(n).padStart(2, '0')
export const backupKey = (reason: string, d = new Date()) =>
  `lienzo-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${reason}.lienzo`

export const parseBackupKey = (key: string, size: number, modified: number): BackupInfo | null => {
  const m = key.match(/^lienzo-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-([\w-]+)\.lienzo$/)
  if (!m) return null
  const [, y, mo, d, h, mi, s, reason] = m
  const t = new Date(+y, +mo - 1, +d, +h, +mi, +s).getTime()
  return { key, size, createdAt: Number.isFinite(t) ? t : modified, reason }
}

export async function listBackups(backups: BlobStore): Promise<BackupInfo[]> {
  return (await backups.list())
    .map((f) => parseBackupKey(f.key, f.size, f.modified))
    .filter((x): x is BackupInfo => !!x)
    .sort((a, b) => b.createdAt - a.createdAt)
}

export async function createBackup(repo: Repo, assets: BlobStore, backups: BlobStore, reason: 'manual' | 'auto' | 'pre-restore', keepAuto = 15) {
  const bytes = await buildArchive(repo, assets)
  const key = backupKey(reason)
  await backups.put(key, bytes, 'application/zip')
  if (reason === 'auto') {
    const autos = (await listBackups(backups)).filter((b) => b.reason === 'auto')
    for (const old of autos.slice(keepAuto)) await backups.delete(old.key)
  }
  return key
}
