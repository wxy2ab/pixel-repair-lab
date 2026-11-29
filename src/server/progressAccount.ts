import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { closeSync, mkdirSync, openSync, realpathSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import { projectDirectory } from '../projectDirectory'
import { isProgressCategory, isProgressEntries, isProgressLevelId, maxProgressBytes, removeSelectedProgress, type ProgressEntries } from '../shared/progressBackup'
import { json, readJson, RequestError } from './http'

const hashPassword = promisify(scrypt)
const cookieName = 'pixel_repair_session'
const lifetime = 30 * 24 * 60 * 60
const attempts = new Map<string, { count: number; until: number }>()
const routes: Record<string, readonly string[]> = {
  session: ['GET'], register: ['POST'], login: ['POST'], logout: ['POST'],
  progress: ['GET', 'PUT', 'DELETE'], 'progress-info': ['GET'], reports: ['POST'],
}
export const privateAccountFile = /(?:^|[/\\])accounts\.sqlite3(?:[-.][^/\\]*)?(?:$|[/\\])/i

function accountDirectory() {
  if (process.env.PIXEL_REPAIR_DATA_DIR) return resolve(process.env.PIXEL_REPAIR_DATA_DIR)
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', 'PixelRepairLab')
  if (process.platform === 'win32') return join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'PixelRepairLab')
  return join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'pixel-repair-lab')
}

function under(path: string, root: string) {
  const part = relative(root, path)
  return part !== '..' && !part.startsWith('..' + sep) && !isAbsolute(part)
}

let connection: Promise<DatabaseSync> | undefined
function database(): Promise<DatabaseSync> {
  return connection ??= import('node:sqlite').then(({ DatabaseSync }) => {
    const directory = accountDirectory()
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    const parent = realpathSync(directory)
    const project = realpathSync(projectDirectory)
    if (['dist', 'public'].some(folder => under(parent, join(project, folder)))) {
      throw new Error('Account storage must be outside the public and build output directories.')
    }
    const filename = join(parent, 'accounts.sqlite3')
    closeSync(openSync(filename, 'a', 0o600))
    const db = new DatabaseSync(filename)
    try {
      db.exec(`
        PRAGMA busy_timeout = 5000;
        PRAGMA foreign_keys = ON;
        PRAGMA secure_delete = ON;
        CREATE TABLE IF NOT EXISTS accounts (
          id INTEGER PRIMARY KEY, user_key TEXT UNIQUE NOT NULL, username TEXT NOT NULL,
          salt TEXT NOT NULL, password_hash TEXT NOT NULL,
          entries TEXT NOT NULL DEFAULT '{}', revision INTEGER NOT NULL DEFAULT 0, saved_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id), expires_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS session_expiration ON sessions(expires_at);
        CREATE TABLE IF NOT EXISTS progress_reports (
          id TEXT PRIMARY KEY, username TEXT NOT NULL, category TEXT NOT NULL,
          message TEXT NOT NULL, revision INTEGER NOT NULL, created_at INTEGER NOT NULL
        );
      `)
      return db
    } catch (error) {
      db.close()
      throw error
    }
  }).catch(error => { connection = undefined; throw error })
}

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new RequestError(400, 'invalid-input')
  return value as Record<string, unknown>
}

function currentToken(request: IncomingMessage) {
  const value = (request.headers.cookie ?? '').split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1)
  if (value && /^[\da-f]{64}$/.test(value)) return digest(value)
}

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function sessionCookie(request: IncomingMessage, token: string, maxAge: number) {
  const secure = request.headers.origin?.startsWith('https://') ? '; Secure' : ''
  return `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/api/account; Max-Age=${maxAge}${secure}`
}

type User = { id: number; username: string }
async function session(request: IncomingMessage) {
  const token = currentToken(request)
  if (!token) return
  return (await database()).prepare(`
    SELECT accounts.id, username FROM sessions JOIN accounts ON account_id = accounts.id
    WHERE token_hash = ? AND expires_at > ?
  `).get(token, Date.now()) as User | undefined
}

function checkExpectedUser(request: IncomingMessage, user: User, required: boolean) {
  const expected = request.headers['x-progress-user']
  if (expected === undefined && !required) return
  if (expected !== encodeURIComponent(user.username)) throw new RequestError(409, 'account-changed')
}

function countAttempt(request: IncomingMessage) {
  const now = Date.now()
  for (const [key, state] of attempts) if (state.until <= now) attempts.delete(key)
  const address = request.socket.remoteAddress ?? ''
  const state = attempts.get(address) ?? { count: 0, until: now + 60_000 }
  if (state.count >= 25) throw new RequestError(429, 'too-many-attempts')
  state.count++
  attempts.set(address, state)
  return state
}

async function authenticate(request: IncomingMessage, response: ServerResponse, registering: boolean) {
  const { username, password } = record(await readJson(request, undefined, 'too-large'))
  const display = typeof username === 'string' ? username.normalize('NFKC').trim() : ''
  if (!/^[\p{L}\p{M}\p{N} _-]{2,32}$/u.test(display)) throw new RequestError(400, 'invalid-username')
  if (typeof password !== 'string' || [...password].length < 8 || [...password].length > 128) throw new RequestError(400, 'invalid-password')
  const attempt = countAttempt(request)
  const db = await database()
  const key = display.toLowerCase()
  const previous = db.prepare('SELECT id, username, salt, password_hash FROM accounts WHERE user_key = ?').get(key) as
    (User & { salt: string; password_hash: string }) | undefined
  if (registering && previous) throw new RequestError(409, 'username-taken')
  const salt = previous?.salt ?? randomBytes(16).toString('hex')
  const hashed = await hashPassword(password, salt, 64) as Buffer
  if (!registering && (!previous || !timingSafeEqual(Buffer.from(previous.password_hash, 'hex'), hashed))) {
    throw new RequestError(401, 'invalid-credentials')
  }
  const token = randomBytes(32).toString('hex')
  let user: User | undefined = previous
  db.exec('BEGIN IMMEDIATE')
  try {
    if (registering) {
      const added = db.prepare('INSERT INTO accounts (user_key, username, salt, password_hash) VALUES (?, ?, ?, ?) ON CONFLICT(user_key) DO NOTHING RETURNING id, username')
        .get(key, display, salt, hashed.toString('hex'))
      if (!added) throw new RequestError(409, 'username-taken')
      user = { id: Number(added.id), username: display }
    }
    if (!user) throw new RequestError(401, 'invalid-credentials')
    db.prepare('DELETE FROM sessions WHERE token_hash = ? OR expires_at <= ?').run(currentToken(request) ?? '', Date.now())
    db.prepare('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)').run(digest(token), user.id, Date.now() + lifetime * 1000)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  attempt.count--
  response.setHeader('Set-Cookie', sessionCookie(request, token, lifetime))
  json(response, registering ? 201 : 200, { user: user.username })
}

function progress(db: DatabaseSync, user: User) {
  const row = db.prepare('SELECT revision, entries, saved_at FROM accounts WHERE id = ?').get(user.id)!
  return { revision: Number(row.revision), entries: JSON.parse(String(row.entries)) as ProgressEntries, savedAt: row.saved_at }
}

export async function handleAccountApi(request: IncomingMessage, response: ServerResponse, pathname: string) {
  const name = pathname.slice('/api/account/'.length)
  const methods = Object.hasOwn(routes, name) ? routes[name] : undefined
  if (!methods || !methods.includes(request.method ?? '')) {
    request.resume()
    if (methods) response.setHeader('Allow', methods.join(', '))
    throw new RequestError(methods ? 405 : 404, methods ? 'method' : 'unknown-route')
  }
  if (name === 'login' || name === 'register') return authenticate(request, response, name === 'register')
  const user = await session(request)
  if (name === 'session') return json(response, 200, { user: user?.username ?? null })
  if (!user) {
    request.resume()
    throw new RequestError(401, 'unauthorized')
  }
  checkExpectedUser(request, user, request.method !== 'GET')
  const db = await database()
  if (name === 'logout') {
    request.resume()
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(currentToken(request)!)
    response.setHeader('Set-Cookie', sessionCookie(request, '', 0))
    return json(response, 200, { user: null })
  }
  if (name === 'progress-info') {
    const info = db.prepare('SELECT revision, saved_at AS savedAt FROM accounts WHERE id = ?').get(user.id)
    return json(response, 200, info)
  }
  if (request.method === 'GET') return json(response, 200, progress(db, user))
  const body = record(await readJson(request, request.method === 'PUT' ? maxProgressBytes + 1024 : undefined, 'too-large'))
  if (name === 'reports') {
    const message = typeof body.message === 'string' ? body.message.trim() : ''
    if (!isProgressCategory(body.category) || !message || [...message].length > 1000) throw new RequestError(400, 'invalid-input')
    const id = randomUUID()
    db.prepare('INSERT INTO progress_reports (id, username, category, message, revision, created_at) SELECT ?, username, ?, ?, revision, ? FROM accounts WHERE id = ?')
      .run(id, body.category, message, Date.now(), user.id)
    return json(response, 201, { id })
  }
  if (typeof body.revision !== 'number' || !Number.isSafeInteger(body.revision) || body.revision < 0) throw new RequestError(400, 'invalid-input')
  let entries: ProgressEntries
  if (request.method === 'DELETE') {
    const { categories, levelId } = body
    if (!Array.isArray(categories) || !categories.length || !categories.every(isProgressCategory)) throw new RequestError(400, 'invalid-input')
    if (levelId !== undefined && (!isProgressLevelId(levelId) || categories.includes('algorithms'))) throw new RequestError(400, 'invalid-input')
    const saved = progress(db, user)
    if (body.revision !== saved.revision) throw new RequestError(409, 'conflict')
    entries = removeSelectedProgress(saved.entries, categories, levelId)
    if (entries === saved.entries) return json(response, 200, saved)
  } else {
    if (!isProgressEntries(body.entries)) throw new RequestError(400, 'invalid-input')
    entries = body.entries
  }
  const savedAt = Date.now()
  const updated = db.prepare('UPDATE accounts SET entries = ?, revision = revision + 1, saved_at = ? WHERE id = ? AND revision = ?')
    .run(JSON.stringify(entries), savedAt, user.id, body.revision)
  if (!updated.changes) throw new RequestError(409, 'conflict')
  json(response, 200, { revision: body.revision + 1, entries, savedAt })
}
