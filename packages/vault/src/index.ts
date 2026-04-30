import Database from 'better-sqlite3'
import { chmodSync } from 'fs'

export class Vault {
  private db: Database.Database
  private stmtGet: Database.Statement
  private stmtInsert: Database.Statement
  private stmtResolve: Database.Statement
  private stmtTokenExists: Database.Statement
  private closed = false

  constructor(path: string) {
    this.db = new Database(path)
    try { chmodSync(path, 0o600) } catch {}

    this.db.pragma('journal_mode = WAL')
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS mappings (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_type TEXT NOT NULL,
        real_value  TEXT NOT NULL,
        token       TEXT NOT NULL,
        created_at  TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(entity_type, real_value)
      );
      CREATE INDEX IF NOT EXISTS idx_token ON mappings(token);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_token ON mappings(token);
    `)

    this.stmtGet = this.db.prepare(
      'SELECT token FROM mappings WHERE entity_type = ? AND real_value = ?'
    )
    this.stmtInsert = this.db.prepare(
      'INSERT OR IGNORE INTO mappings (entity_type, real_value, token) VALUES (?, ?, ?)'
    )
    this.stmtResolve = this.db.prepare(
      'SELECT real_value FROM mappings WHERE token = ?'
    )
    this.stmtTokenExists = this.db.prepare(
      'SELECT 1 FROM mappings WHERE token = ?'
    )
  }

  getOrCreate(
    entityType: string,
    realValue: string,
    generate: (attempt: number) => string
  ): string {
    const row = this.stmtGet.get(entityType, realValue) as
      | { token: string }
      | undefined
    if (row) return row.token

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const token = generate(attempt)
      if (this.tokenExists(token)) continue

      this.stmtInsert.run(entityType, realValue, token)
      return token
    }

    throw new Error(`Unable to generate unique token for ${entityType}`)
  }

  resolve(token: string): string | null {
    const row = this.stmtResolve.get(token) as
      | { real_value: string }
      | undefined
    return row?.real_value ?? null
  }

  close(): void {
    if (this.closed) return
    this.db.close()
    this.closed = true
  }

  private tokenExists(token: string): boolean {
    return this.stmtTokenExists.get(token) !== undefined
  }
}
