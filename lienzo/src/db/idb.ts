// Tiny promise wrapper around IndexedDB (browser build storage for DB image, assets, backups).
const DB_NAME = 'lienzo'
const STORES = ['kv', 'assets', 'backups'] as const
export type StoreName = (typeof STORES)[number]

let dbp: Promise<IDBDatabase> | null = null
const open = () =>
  (dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))

const tx = async <T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode)
    const req = fn(t.objectStore(store))
    t.oncomplete = () => resolve(req.result)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error ?? new Error('IndexedDB transaction aborted'))
  })
}

export const idbGet = <T>(store: StoreName, key: string) => tx<T | undefined>(store, 'readonly', (s) => s.get(key))
export const idbSet = (store: StoreName, key: string, value: unknown) => tx(store, 'readwrite', (s) => s.put(value, key)).then(() => undefined)
export const idbDel = (store: StoreName, key: string) => tx(store, 'readwrite', (s) => s.delete(key)).then(() => undefined)
export const idbKeys = (store: StoreName) => tx<IDBValidKey[]>(store, 'readonly', (s) => s.getAllKeys()).then((k) => k.map(String))
