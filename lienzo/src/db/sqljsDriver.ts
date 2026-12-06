import type { Database, SqlJsStatic } from 'sql.js'
import type { SqlDriver, SqlValue, Statement } from './driver'

/**
 * sql.js (SQLite compiled to WASM). The database lives in memory and, through
 * `persist`, is written as a whole file image after each change (debounced).
 */
export class SqlJsDriver implements SqlDriver {
  readonly name = 'sqljs'
  private db: Database
  private timer: ReturnType<typeof setTimeout> | null = null
  private dirty = false

  constructor(
    SQL: SqlJsStatic,
    bytes: Uint8Array | null,
    private persist: ((bytes: Uint8Array) => Promise<void>) | null = null,
    private delayMs = 250,
  ) {
    this.db = bytes ? new SQL.Database(bytes) : new SQL.Database()
    this.db.run('PRAGMA foreign_keys = OFF')
  }

  async exec(sql: string, params: SqlValue[] = []) {
    this.db.run(sql, params)
    this.markDirty()
  }

  async select<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    const stmt = this.db.prepare(sql)
    try {
      stmt.bind(params)
      const rows: T[] = []
      while (stmt.step()) rows.push(stmt.getAsObject() as T)
      return rows
    } finally {
      stmt.free()
    }
  }

  async batch(statements: Statement[]) {
    if (!statements.length) return
    this.db.run('BEGIN')
    try {
      for (const s of statements) this.db.run(s.sql, s.params ?? [])
      this.db.run('COMMIT')
    } catch (e) {
      this.db.run('ROLLBACK')
      throw e
    }
    this.markDirty()
  }

  export(): Uint8Array {
    return this.db.export()
  }

  private markDirty() {
    if (!this.persist) return
    this.dirty = true
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), this.delayMs)
  }

  async flush() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    if (!this.dirty || !this.persist) return
    this.dirty = false
    await this.persist(this.db.export())
  }
}
