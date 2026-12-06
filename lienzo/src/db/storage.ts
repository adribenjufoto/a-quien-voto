/** Binary storage for media files and backup archives. */
export interface BlobStore {
  put(key: string, bytes: Uint8Array, mime: string): Promise<void>
  get(key: string): Promise<Uint8Array | null>
  /** URL usable in <img>/<video> src. */
  url(key: string, mime: string): Promise<string | null>
  delete(key: string): Promise<void>
  list(): Promise<{ key: string; size: number; modified: number }[]>
  /** Human-readable location, when there is one on disk. */
  location(): Promise<string | null>
}

export class MemoryBlobStore implements BlobStore {
  private m = new Map<string, { bytes: Uint8Array; mime: string; modified: number }>()
  async put(key: string, bytes: Uint8Array, mime: string) {
    this.m.set(key, { bytes, mime, modified: Date.now() })
  }
  async get(key: string) {
    return this.m.get(key)?.bytes ?? null
  }
  async url() {
    return null
  }
  async delete(key: string) {
    this.m.delete(key)
  }
  async list() {
    return [...this.m].map(([key, v]) => ({ key, size: v.bytes.byteLength, modified: v.modified }))
  }
  async location() {
    return null
  }
}
