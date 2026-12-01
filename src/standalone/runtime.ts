import type { HomeCatalog } from '../shared/challengeDirectory'
import type { Catalog } from '../shared/types'
import { bodyRecord, json, LocalApiError } from './http'

const methods: Record<string, string> = {
  '/api/levels': 'GET', '/api/levels/home': 'POST', '/api/program/run': 'POST',
  '/api/ai/status': 'GET', '/api/ai/turn': 'POST', '/api/ai/settings/test': 'POST',
  '/api/ai/levels/validate': 'POST', '/api/ai/levels/generate': 'POST',
}

async function verify(level: unknown, signal: AbortSignal): Promise<Response> {
  signal.throwIfAborted()
  const worker = new Worker(new URL('./verify.worker.ts', import.meta.url), { type: 'module' })
  let abort: () => void
  let timer: ReturnType<typeof setTimeout>
  try {
    return await new Promise<Response>((resolve, reject) => {
      abort = () => reject(signal.reason)
      timer = setTimeout(() => reject(new LocalApiError(504, 'timeout')), 30000)
      worker.onerror = () => reject(new LocalApiError(500, 'internal'))
      worker.onmessage = ({ data }) => resolve(json(data.body, data.status))
      signal.addEventListener('abort', abort, { once: true })
      worker.postMessage(level)
    })
  } finally {
    clearTimeout(timer!)
    signal.removeEventListener('abort', abort!)
    worker.terminate()
  }
}

// Only the native offline build installs this adapter. Assets, Web Workers and
// other URLs continue to use the platform's normal fetch implementation.
let installed = false
export function installStandaloneRuntime() {
  if (installed) return
  installed = true
  const platformFetch = window.fetch.bind(window)
  const asset = async (name: 'levels' | 'home', signal: AbortSignal) => {
    const response = await platformFetch('/offline/' + name + '.json', { signal })
    if (!response.ok) throw new LocalApiError(503, 'catalog-unavailable')
    return response
  }

  async function route(path: string, req: Request): Promise<Response> {
    if (path.startsWith('/api/account/')) return (await import('./accounts')).handleAccount(path.slice('/api/account/'.length), req)
    if (path.startsWith('/api/labs/')) return (await import('./labs')).handleStandaloneLabs(path, req)
    if (path === '/api/ai/settings') {
      return req.method === 'GET' ? json({ available: false, canManage: false, offline: true }) : json({ error: 'offline' }, 503)
    }
    if (!Object.hasOwn(methods, path)) throw new LocalApiError(404, 'unknown-route')
    if (methods[path] !== req.method) throw new LocalApiError(405, 'method')
    if (path === '/api/levels') return asset('levels', req.signal)
    if (path === '/api/ai/status') return json({ available: false, offline: true })
    if (path === '/api/ai/levels/validate') {
      const { level } = await bodyRecord(req)
      if (!level) throw new LocalApiError(400, 'invalid-input')
      return verify(level, req.signal)
    }
    if (path === '/api/levels/home') {
      const { details, index } = await bodyRecord(req)
      if (typeof index !== 'boolean' || !Array.isArray(details) || !details.every(id => typeof id === 'string' && id.length <= 64)) throw new LocalApiError(400, 'invalid-input')
      const home: HomeCatalog = await (await asset('home', req.signal)).json()
      if (!index) home.challengeIndex = []
      if (details.length) {
        const wanted = new Set(details)
        const full: Catalog = await (await asset('levels', req.signal)).json()
        home.levels.push(...full.levels.filter(level => level.unit?.id === 'challenge-zone' && wanted.has(level.id)))
        home.levels.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id, 'en'))
      }
      return json(home)
    }
    if (path === '/api/program/run') {
      const { levelId, input } = await bodyRecord(req)
      if (typeof levelId !== 'string' || typeof input !== 'number' || !Number.isSafeInteger(input)) throw new LocalApiError(400, 'invalid-input')
      const { levels }: HomeCatalog = await (await asset('home', req.signal)).json()
      const level = levels.find(candidate => candidate.id === levelId)
      const execution = level?.kind === 'lecture' ? level.execution : undefined
      if (execution?.intro?.interface !== 'web') throw new LocalApiError(404, 'unknown-program')
      if (!execution.cases.some(example => example.input === input)) throw new LocalApiError(400, 'invalid-input')
      const { runProgramWalkthrough } = await import('../engine/programWalkthrough')
      const result = runProgramWalkthrough(execution.source, input)
      if (result.issue || result.output.length !== 1) throw new LocalApiError(422, 'program-output')
      return json({ input, output: result.output[0] })
    }
    throw new LocalApiError(503, 'offline')
  }

  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href)
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return platformFetch(input, init)
    const request = new Request(input instanceof Request ? input : url, init)
    request.signal.throwIfAborted()
    try {
      const response = await route(url.pathname, request)
      request.signal.throwIfAborted()
      return response
    } catch (error) {
      request.signal.throwIfAborted()
      return error instanceof LocalApiError ? json({ error: error.message }, error.status) : json({ error: 'unavailable' }, 503)
    }
  }
}
