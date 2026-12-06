import Database from '@tauri-apps/plugin-sql'
import type { SqlDriver, SqlValue, Statement } from './driver'

/** Native SQLite file in the app data directory (desktop build). Writes are durable immediately. */
export class TauriSqlDriver implements SqlDriver {
  readonly name = 'tauri-sqlite'
  private constructor(private db: Database) {}

  /** Opens <appData>/lienzo.db so the database sits next to assets/ and backups/. */
  static async open() {
    const [{ appDataDir, join }, { exists, mkdir }] = await Promise.all([import('@tauri-apps/api/path'), import('@tauri-apps/plugin-fs')])
    const dir = await appDataDir()
    if (!(await exists(dir))) await mkdir(dir, { recursive: true })
    const db = await Database.load(`sqlite:${await join(dir, 'lienzo.db')}`)
    await db.execute('PRAGMA journal_mode = WAL')
    return new TauriSqlDriver(db)
  }

  async exec(sql: string, params: SqlValue[] = []) {
    await this.db.execute(sql, params)
  }

  async select<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    return this.db.select<T[]>(sql, params)
  }

  async batch(statements: Statement[]) {
    // The plugin uses a connection pool, so BEGIN/COMMIT across calls is not
    // guaranteed to share a connection. Statements are idempotent upserts/deletes.
    for (const s of statements) await this.db.execute(s.sql, s.params ?? [])
  }

  async flush() {}
}
