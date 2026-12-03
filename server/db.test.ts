import { describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { MIGRATIONS, openDatabase, runMigrations } from './db'
import { AuthStore } from './auth/store'

describe('database', () => {
  it('applies each migration once and remembers its place', () => {
    const db = new DatabaseSync(':memory:')
    const migrations = ['CREATE TABLE a (id INTEGER)', 'CREATE TABLE b (id INTEGER)']
    runMigrations(db, migrations.slice(0, 1))
    runMigrations(db, migrations)
    runMigrations(db, migrations)
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()
    expect(tables.map((t) => t.name)).toEqual(['a', 'b'])
    expect(db.prepare('PRAGMA user_version').get()).toEqual({ user_version: 2 })
  })

  it('rolls back a migration that fails', () => {
    const db = new DatabaseSync(':memory:')
    expect(() =>
      runMigrations(db, ['CREATE TABLE a (id INTEGER); INSERT INTO nope VALUES (1)']),
    ).toThrow()
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'a'").all()).toEqual([])
    expect(db.prepare('PRAGMA user_version').get()).toEqual({ user_version: 0 })
  })

  it('upgrades existing sessions and leaves expiry cleanup to the pruner', () => {
    const db = new DatabaseSync(':memory:')
    runMigrations(db, MIGRATIONS.slice(0, -1))
    let now = 0
    const store = new AuthStore(db, () => now)
    const session = store.startAnonymous()
    runMigrations(db)
    expect(db.prepare("PRAGMA index_info('sessions_expires')").get()).toMatchObject({
      name: 'expires',
    })
    expect(store.playerForSession(session.token)).toMatchObject({ id: session.player.id })
    now = Number(db.prepare('SELECT expires FROM sessions').get()?.expires)
    expect(store.playerForSession(session.token)).toBeNull()
    expect(db.prepare('SELECT count(*) AS count FROM sessions').get()).toEqual({ count: 1 })
    store.pruneAnonymous()
    expect(db.prepare('SELECT count(*) AS count FROM sessions').get()).toEqual({ count: 0 })
    db.close()
  })

  it('uses write-ahead logging on a file', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const dir = mkdtempSync(join(tmpdir(), 'wg-db-'))
    try {
      const db = openDatabase(join(dir, 'nested', 'game.sqlite'))
      expect(db.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' })
      db.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
