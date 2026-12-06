import { idbDel, idbGet, idbKeys, idbSet, type StoreName } from './idb'
import type { BlobStore } from './storage'

interface Rec {
  bytes: Uint8Array
  mime: string
  modified: number
}

export class IdbBlobStore implements BlobStore {
  private urls = new Map<string, string>()
  constructor(private store: StoreName) {}

  async put(key: string, bytes: Uint8Array, mime: string) {
    await idbSet(this.store, key, { bytes, mime, modified: Date.now() } satisfies Rec)
  }
  async get(key: string) {
    return (await idbGet<Rec>(this.store, key))?.bytes ?? null
  }
  async url(key: string) {
    const cached = this.urls.get(key)
    if (cached) return cached
    const rec = await idbGet<Rec>(this.store, key)
    if (!rec) return null
    const u = URL.createObjectURL(new Blob([rec.bytes as BlobPart], { type: rec.mime }))
    this.urls.set(key, u)
    return u
  }
  async delete(key: string) {
    const u = this.urls.get(key)
    if (u) URL.revokeObjectURL(u)
    this.urls.delete(key)
    await idbDel(this.store, key)
  }
  async list() {
    const keys = await idbKeys(this.store)
    const out = []
    for (const key of keys) {
      const r = await idbGet<Rec>(this.store, key)
      if (r) out.push({ key, size: r.bytes.byteLength, modified: r.modified })
    }
    return out
  }
  async location() {
    return null
  }
}
