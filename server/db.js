// Database access. Uses Postgres (Neon) when DATABASE_URL is set,
// otherwise a local file-based Postgres (PGlite) so the app runs without setup.
import 'dotenv/config'
import { closeSync, openSync, readFileSync, unlinkSync, writeSync } from 'node:fs'
import { readFile, rm } from 'node:fs/promises'

let ready

const LOCAL_DIR = process.env.PGLITE_DIR || './.pglite'
const LOCK_FILE = `${LOCAL_DIR}.lock`
let locked = false

const isRunning = (pid) => {
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return err.code === 'EPERM'
  }
}

// Only one program may open the local database at a time (two at once can damage it),
// e.g. `npm run db:seed` while `npm run dev` is still running.
function lockLocalDb() {
  if (locked) return
  try {
    const fd = openSync(LOCK_FILE, 'wx')
    writeSync(fd, String(process.pid))
    closeSync(fd)
  } catch (err) {
    if (err.code !== 'EEXIST') throw err
    const pid = Number(readFileSync(LOCK_FILE, 'utf8'))
    if (pid && pid !== process.pid && isRunning(pid)) {
      throw new Error(
        `The local database is already open in another window (process ${pid}). ` +
          'Stop `npm run dev` with Ctrl+C first. If nothing else is running, delete the file .pglite.lock.',
      )
    }
    // Left behind by a window that was closed without Ctrl+C: take it over.
    unlinkSync(LOCK_FILE)
    return lockLocalDb()
  }
  locked = true
  process.on('exit', () => {
    try {
      unlinkSync(LOCK_FILE)
    } catch {}
  })
}

// `npm run db:seed`: start the local database from scratch (also fixes a damaged one).
export async function wipeLocalDb() {
  if (process.env.DATABASE_URL) return false
  lockLocalDb()
  await rm(LOCAL_DIR, { recursive: true, force: true })
  return true
}

async function connect() {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg')
    const url = process.env.DATABASE_URL
    const pool = new pg.Pool({
      connectionString: url,
      ssl: url.includes('localhost') ? false : { rejectUnauthorized: false },
      max: 5,
    })
    // Neon closes idle connections when it pauses; without a listener that error would crash Node.
    pool.on('error', (err) => console.error('Idle database connection closed:', err.message))
    return {
      query: (text, params) => pool.query(text, params),
      exec: (sql) => pool.query(sql),
      async tx(fn) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const result = await fn((t, p) => client.query(t, p))
          await client.query('COMMIT')
          return result
        } catch (err) {
          await client.query('ROLLBACK')
          throw err
        } finally {
          client.release()
        }
      },
    }
  }

  if (process.env.VERCEL) {
    throw new Error('DATABASE_URL is not set. Add it in the Vercel project settings.')
  }
  lockLocalDb()
  const { PGlite } = await import('@electric-sql/pglite')
  const db = new PGlite(LOCAL_DIR)
  return {
    query: (text, params) => db.query(text, params),
    exec: (sql) => db.exec(sql),
    tx: (fn) => db.transaction((t) => fn((text, params) => t.query(text, params))),
  }
}

async function getDb() {
  if (!ready) {
    ready = (async () => {
      const db = await connect()
      // Create tables on first use (safe to run repeatedly).
      const schema = await readFile(new URL('./sql/schema.sql', import.meta.url), 'utf8')
      await db.exec(schema)
      return db
    })()
    // A failed start is not kept: the next request tries again (e.g. while Neon wakes up).
    ready.catch(() => {
      ready = null
    })
  }
  return ready
}

export async function query(text, params = []) {
  const db = await getDb()
  return db.query(text, params)
}

export async function tx(fn) {
  const db = await getDb()
  return db.tx(fn)
}

export async function exec(sql) {
  const db = await getDb()
  return db.exec(sql)
}
