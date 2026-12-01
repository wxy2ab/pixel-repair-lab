import { parseDemoRequest } from '../labs/contracts'
import { parseDataRequest } from '../shared/dataCourse'
import { parseVisionRequest } from '../shared/vision'

type Reply = { id: number; result?: unknown; error?: string }
type Pending = { resolve: (value: Response) => void; cleanup: () => void }
const pending = new Map<number, Pending>()
let worker: Worker | undefined
let serial = 0
let idle: ReturnType<typeof setTimeout> | undefined

function stop(error: string) {
  clearTimeout(idle)
  worker?.terminate()
  worker = undefined
  for (const { resolve, cleanup } of pending.values()) {
    cleanup()
    resolve(Response.json({ error }, { status: error === 'lab-timeout' ? 504 : 503 }))
  }
  pending.clear()
}

function labWorker() {
  clearTimeout(idle)
  if (worker) return worker
  worker = new Worker('/offline/labs-worker.js')
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    const active = pending.get(data.id)
    if (!active) return
    pending.delete(data.id)
    active.cleanup()
    active.resolve(data.error ? Response.json({ error: data.error }, { status: 500 }) : Response.json({ result: data.result }))
    // Give the WASM heap and model back to games after the learner leaves the bench.
    if (!pending.size) idle = setTimeout(() => stop('lab-unavailable'), 90_000)
  }
  worker.onerror = () => stop('lab-unavailable')
  return worker
}

export async function handleStandaloneLabs(pathname: string, request: Request): Promise<Response> {
  const route = pathname.slice('/api/labs/'.length)
  if (!['status', 'data', 'vision', 'run'].includes(route)) return Response.json({ error: 'unknown-route' }, { status: 404 })
  if (request.method !== (route === 'status' ? 'GET' : 'POST')) return Response.json({ error: 'method' }, { status: 405 })
  if (route === 'status') return Response.json({ available: true,
    recipes: { numpy: true, pandas: true, analysis: true, sql: true, opencv: true, yolox: true } })
  const body: unknown = await request.json().catch(() => null)
  const input = route === 'data' ? parseDataRequest(body) : route === 'vision' ? parseVisionRequest(body) : parseDemoRequest(body)
  if (!input) return Response.json({ error: 'invalid-input' }, { status: 400 })
  request.signal.throwIfAborted()
  if (pending.size >= 2) return Response.json({ error: 'lab-busy' }, { status: 429 })
  const active = labWorker()
  const id = ++serial
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => stop('lab-timeout'), 180_000)
    const abort = () => {
      clearTimeout(timer)
      pending.delete(id)
      if (!pending.size) stop('lab-unavailable')
      reject(request.signal.reason)
    }
    request.signal.addEventListener('abort', abort, { once: true })
    pending.set(id, { resolve, cleanup: () => {
      clearTimeout(timer)
      request.signal.removeEventListener('abort', abort)
    } })
    active.postMessage({ id, route, input })
  })
}
