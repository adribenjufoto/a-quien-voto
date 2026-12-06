import initSqlJs from 'sql.js'
import { SqlJsDriver } from '../src/db/sqljsDriver'
import { Repo } from '../src/db/repo'

export async function memoryRepo(bytes: Uint8Array | null = null, persist?: (b: Uint8Array) => Promise<void>) {
  const SQL = await initSqlJs()
  const driver = new SqlJsDriver(SQL, bytes, persist ?? null, 0)
  const repo = new Repo(driver)
  await repo.migrate()
  return { repo, driver }
}
