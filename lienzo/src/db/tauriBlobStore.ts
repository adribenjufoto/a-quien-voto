import { appDataDir, join } from '@tauri-apps/api/path'
import { convertFileSrc } from '@tauri-apps/api/core'
import { exists, mkdir, readDir, readFile, remove, stat, writeFile } from '@tauri-apps/plugin-fs'
import type { BlobStore } from './storage'

/** Files in <appData>/<folder>/ — real files on disk, easy to back up by hand. */
export class TauriBlobStore implements BlobStore {
  private dirP: Promise<string> | null = null
  constructor(private folder: string) {}

  private dir() {
    return (this.dirP ??= (async () => {
      const d = await join(await appDataDir(), this.folder)
      if (!(await exists(d))) await mkdir(d, { recursive: true })
      return d
    })())
  }
  private async path(key: string) {
    return join(await this.dir(), key)
  }
  async put(key: string, bytes: Uint8Array) {
    await writeFile(await this.path(key), bytes)
  }
  async get(key: string) {
    const p = await this.path(key)
    return (await exists(p)) ? readFile(p) : null
  }
  async url(key: string) {
    const p = await this.path(key)
    return (await exists(p)) ? convertFileSrc(p) : null
  }
  async delete(key: string) {
    const p = await this.path(key)
    if (await exists(p)) await remove(p)
  }
  async list() {
    const d = await this.dir()
    const entries = await readDir(d)
    const out = []
    for (const e of entries) {
      if (!e.isFile) continue
      const s = await stat(await join(d, e.name))
      out.push({ key: e.name, size: s.size, modified: s.mtime ? new Date(s.mtime).getTime() : 0 })
    }
    return out
  }
  async location() {
    return this.dir()
  }
}
