export type SqlValue = string | number | null
export interface Statement {
  sql: string
  params?: SqlValue[]
}

/** Minimal SQL interface implemented by sql.js (browser/tests) and Tauri's SQLite plugin (desktop). */
export interface SqlDriver {
  readonly name: string
  exec(sql: string, params?: SqlValue[]): Promise<void>
  select<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T[]>
  /** Runs statements in order, atomically where the backend allows it. */
  batch(statements: Statement[]): Promise<void>
  /** Forces pending writes to durable storage. */
  flush(): Promise<void>
}
