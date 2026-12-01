import { isProgressCategory, isProgressEntries, isProgressLevelId, removeSelectedProgress, type ProgressEntries } from '../shared/progressBackup'
import { bodyRecord, json, LocalApiError } from './http'

type Profile = { username: string; salt: string; hash: string }
type Backup = { revision: number; savedAt: number | null; entries: ProgressEntries }
let connection: Promise<IDBDatabase> | undefined

function database() {
  if (!connection) connection = new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('pixel-repair-offline-accounts', 1)
    open.onupgradeneeded = () => {
      for (const name of ['profiles', 'session', 'backups', 'reports']) open.result.createObjectStore(name)
    }
    open.onsuccess = () => {
      const db = open.result
      db.onversionchange = () => { db.close(); connection = undefined }
      resolve(db)
    }
    open.onerror = () => reject(open.error)
  }).catch(error => { connection = undefined; throw error })
  return connection
}

function read<T>(store: IDBObjectStore, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const operation = store.get(key)
    operation.onsuccess = () => resolve(operation.result)
    operation.onerror = () => reject(operation.error)
  })
}

// Keep the session check, revision check and write together across tabs. Resolve
// only after commit, including quota errors reported by IndexedDB at commit time.
async function transaction<T>(stores: string[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => Promise<T>) {
  const tx = (await database()).transaction(stores, mode)
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('transaction-aborted'))
  })
  try {
    const result = await work(tx)
    await done
    return result
  } catch (error) {
    try { tx.abort() } catch { /* Already completed or aborted. */ }
    await done.catch(() => {})
    throw error
  }
}

const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')

async function passwordHash(password: string, salt: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const hash = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 210000, salt: encoder.encode(salt) }, key, 256)
  return hex(new Uint8Array(hash))
}

async function authenticate(request: Request, registering: boolean) {
  const { username, password } = await bodyRecord(request)
  const display = typeof username === 'string' ? username.normalize('NFKC').trim() : ''
  if (!/^[\p{L}\p{M}\p{N} _-]{2,32}$/u.test(display)) throw new LocalApiError(400, 'invalid-username')
  if (typeof password !== 'string' || [...password].length < 8 || [...password].length > 128) throw new LocalApiError(400, 'invalid-password')
  const key = display.toLowerCase()
  const profile = await transaction(['profiles'], 'readonly', tx => read<Profile>(tx.objectStore('profiles'), key))
  if (registering && profile) throw new LocalApiError(409, 'username-taken')
  const salt = profile?.salt ?? hex(crypto.getRandomValues(new Uint8Array(16)))
  const hash = await passwordHash(password, salt)
  if (!registering && (!profile || profile.hash !== hash)) throw new LocalApiError(401, 'invalid-credentials')
  const user = profile?.username ?? display
  return transaction(['profiles', 'session'], 'readwrite', async tx => {
    if (registering) {
      const profiles = tx.objectStore('profiles')
      if (await read(profiles, key)) throw new LocalApiError(409, 'username-taken')
      profiles.add({ username: user, salt, hash } satisfies Profile, key)
    }
    tx.objectStore('session').put(user, 'current')
    return json({ user }, registering ? 201 : 200)
  })
}

const routes: Record<string, string[]> = { register: ['POST'], login: ['POST'], logout: ['POST'],
  session: ['GET'], 'progress-info': ['GET'], reports: ['POST'], progress: ['GET', 'PUT', 'DELETE'] }

export async function handleAccount(name: string, request: Request) {
  if (!Object.hasOwn(routes, name)) throw new LocalApiError(404, 'unknown-route')
  if (!routes[name].includes(request.method)) throw new LocalApiError(405, 'method')
  if (name === 'register' || name === 'login') return authenticate(request, name === 'register')
  const writing = request.method !== 'GET'
  const body = writing && name !== 'logout' ? await bodyRecord(request) : {}
  const stores = name === 'session' || name === 'logout' ? ['session'] : ['session', 'backups']
  if (name === 'reports') stores.push('reports')
  return transaction(stores, writing ? 'readwrite' : 'readonly', async tx => {
    const session = tx.objectStore('session')
    const user = await read<string>(session, 'current')
    if (name === 'session') return json({ user: user ?? null })
    if (!user) throw new LocalApiError(401, 'unauthorized')
    const expected = request.headers.get('X-Progress-User')
    if ((writing || expected !== null) && expected !== encodeURIComponent(user)) throw new LocalApiError(409, 'account-changed')
    if (name === 'logout') { session.delete('current'); return json({ user: null }) }
    const backups = tx.objectStore('backups')
    const saved = await read<Backup>(backups, user) ?? { revision: 0, savedAt: null, entries: {} }
    if (name === 'progress-info') return json({ revision: saved.revision, savedAt: saved.savedAt })
    if (name === 'reports') {
      const message = typeof body.message === 'string' ? body.message.trim() : ''
      if (!isProgressCategory(body.category) || !message || [...message].length > 1000) throw new LocalApiError(400, 'invalid-input')
      const id = crypto.randomUUID()
      tx.objectStore('reports').add({ user, message, category: body.category, revision: saved.revision, createdAt: Date.now() }, id)
      return json({ id }, 201)
    }
    if (!writing) return json(saved)
    if (typeof body.revision !== 'number' || !Number.isSafeInteger(body.revision) || body.revision < 0) throw new LocalApiError(400, 'invalid-input')
    if (body.revision !== saved.revision) throw new LocalApiError(409, 'conflict')
    let entries: ProgressEntries
    if (request.method === 'DELETE') {
      const { categories, levelId } = body
      if (!Array.isArray(categories) || !categories.length || !categories.every(isProgressCategory)
        || (levelId !== undefined && (!isProgressLevelId(levelId) || categories.includes('algorithms')))) throw new LocalApiError(400, 'invalid-input')
      entries = removeSelectedProgress(saved.entries, categories, levelId)
      if (entries === saved.entries) return json(saved)
    } else {
      if (!isProgressEntries(body.entries)) throw new LocalApiError(400, 'invalid-input')
      entries = body.entries
    }
    const next = { entries, revision: saved.revision + 1, savedAt: Date.now() }
    backups.put(next, user)
    return json(next)
  })
}
