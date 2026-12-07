import type { SqlDriver } from './driver'
import type { BlobStore } from './storage'

export const isTauri = (): boolean => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export interface Platform {
  kind: 'desktop' | 'browser'
  driver: SqlDriver
  assets: BlobStore
  backups: BlobStore
  /** Save a file chosen by the user (export). Returns false if cancelled. */
  saveFile(name: string, bytes: Uint8Array): Promise<boolean>
  /** Opens a file picker and returns the chosen file's bytes. */
  openFile(accept: string[]): Promise<{ name: string; bytes: Uint8Array } | null>
  openExternal(url: string): Promise<void>
  /**
   * Plays a YouTube video in its own window (desktop). Returns false where the card
   * should play it inline instead (browser, where the embedded player works).
   */
  playYouTube(videoId: string, title: string): Promise<boolean>
  /** Opens a stored asset with the system's default app (desktop) or a new tab (browser). */
  openAsset(key: string, mime: string): Promise<void>
}

export async function createPlatform(): Promise<Platform> {
  if (isTauri()) {
    const [{ TauriSqlDriver }, { TauriBlobStore }, dialog, fs, opener] = await Promise.all([
      import('./tauriDriver'),
      import('./tauriBlobStore'),
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
      import('@tauri-apps/plugin-opener'),
    ])
    return {
      kind: 'desktop',
      driver: await TauriSqlDriver.open(),
      assets: new TauriBlobStore('assets'),
      backups: new TauriBlobStore('backups'),
      async saveFile(name, bytes) {
        const path = await dialog.save({ defaultPath: name, filters: [{ name: 'Lienzo', extensions: ['lienzo', 'zip'] }] })
        if (!path) return false
        await fs.writeFile(path, bytes)
        return true
      },
      async openFile(accept) {
        const path = await dialog.open({ multiple: false, filters: [{ name: 'Lienzo', extensions: accept.map((a) => a.replace(/^\./, '')) }] })
        if (!path || Array.isArray(path)) return null
        return { name: String(path).split(/[\\/]/).pop() ?? 'archivo', bytes: await fs.readFile(path) }
      },
      openExternal: (url) => opener.openUrl(url),
      async playYouTube(videoId, title) {
        const { invoke } = await import('@tauri-apps/api/core')
        try {
          await invoke('play_youtube', { videoId, title })
        } catch {
          await opener.openUrl(`https://www.youtube.com/watch?v=${videoId}`)
        }
        return true
      },
      async openAsset(key) {
        const { appDataDir, join } = await import('@tauri-apps/api/path')
        await opener.openPath(await join(await appDataDir(), 'assets', key))
      },
    }
  }

  const [{ default: initSqlJs }, { default: wasmUrl }, { SqlJsDriver }, { IdbBlobStore }, idb] = await Promise.all([
    import('sql.js'),
    import('sql.js/dist/sql-wasm.wasm?url'),
    import('./sqljsDriver'),
    import('./idbBlobStore'),
    import('./idb'),
  ])
  const SQL = await initSqlJs({ locateFile: () => wasmUrl })
  const image = await idb.idbGet<Uint8Array>('kv', 'db')
  const driver = new SqlJsDriver(SQL, image ?? null, (bytes) => idb.idbSet('kv', 'db', bytes), 300)
  const flush = () => void driver.flush()
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())
  if (navigator.storage?.persist) void navigator.storage.persist().catch(() => {})

  const assets = new IdbBlobStore('assets')
  return {
    kind: 'browser',
    driver,
    assets,
    backups: new IdbBlobStore('backups'),
    async saveFile(name, bytes) {
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }))
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      return true
    },
    openFile(accept) {
      return new Promise((resolve) => {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = accept.join(',')
        input.onchange = async () => {
          const f = input.files?.[0]
          resolve(f ? { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) } : null)
        }
        input.oncancel = () => resolve(null)
        input.click()
      })
    },
    async openExternal(url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    },
    async playYouTube() {
      return false
    },
    async openAsset(key) {
      const url = await assets.url(key)
      if (url) window.open(url, '_blank', 'noopener')
    },
  }
}
