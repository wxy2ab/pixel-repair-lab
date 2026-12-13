// Optional loopback-only bridge. Run "node author-server.mjs [port]" from the
// game directory. Importing this module never reads .env or opens a listener.
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseEnv } from 'node:util'
import './author-provider.js'

const directory = fileURLToPath(new URL('.', import.meta.url))
const { authorRequest, authorConfigured, authorErrors } = globalThis.MV
const fields = ['AI_API_BASE_URL', 'AI_API_MODEL', 'AI_API_KEY']
const maxBody = 2 * 1024 * 1024
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
}
const codes = {
  input: 400, config: 503, unavailable: 503, busy: 409, timeout: 504,
  aborted: 408, large: 413, rate: 429,
}

export function loadAuthorEnv(cwd = process.cwd(), env = process.env, gameDir = directory) {
  const selected = {}
  function merge(source) {
    // Never silently carry a stored key over to a different destination.
    if (source.AI_API_BASE_URL !== undefined && source.AI_API_BASE_URL !== selected.AI_API_BASE_URL) {
      delete selected.AI_API_KEY
    }
    for (const k of fields) if (typeof source[k] === 'string') selected[k] = source[k]
  }
  for (const file of new Set([resolve(gameDir, '.env'), resolve(cwd, '.env')])) {
    try { merge(parseEnv(readFileSync(file, 'utf8'))) }
    catch (error) { if (error.code !== 'ENOENT') throw new Error('Could not load AI settings.') }
  }
  merge(env)
  return selected
}

// Serve only entry-page scripts, styles and the game's actual artwork. This
// deliberately excludes other sources, design notes, server code and .env.
function gameAssets() {
  const files = new Set(['index.html', 'art/crest.svg'])
  const page = readFileSync(resolve(directory, 'index.html'), 'utf8')
  for (const [, filename] of page.matchAll(/\b(?:href|src)="([\w-]+\.(?:js|css))"/g)) files.add(filename)
  for (const art of ['citadel', 'clans', 'faces', 'forest', 'kingdoms', 'portraits', 'sprites', 'valley']) {
    files.add('art/' + art + '.png')
  }
  return files
}

function localRequest(req) {
  const host = '127.0.0.1' + (req.socket.localPort === 80 ? '' : ':' + req.socket.localPort)
  const { origin } = req.headers
  const site = req.headers['sec-fetch-site']
  if (req.socket.remoteAddress !== '127.0.0.1' || req.headers.host !== host) return false
  if (Object.keys(req.headers).some(k => k === 'forwarded' || k === 'x-real-ip' || k.startsWith('x-forwarded-'))) return false
  if (site && site !== 'same-origin' && site !== 'none') return false
  if (req.method === 'POST' || origin !== undefined) return origin === 'http://' + host
  return true
}

function json(res, status, value) {
  if (res.destroyed || res.writableEnded) return
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(value))
}

async function readInput(req) {
  if (Number(req.headers['content-length']) > maxBody) throw new Error('large')
  const chunks = []
  let length = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length
    if (length > maxBody) throw new Error('large')
    chunks.push(chunk)
  }
  const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  if (!value || typeof value.system !== 'string' || typeof value.prompt !== 'string' ||
      Object.keys(value).length !== 2) throw new Error('input')
  return value
}

export function createAuthorServer({ env = process.env, timeoutMs } = {}) {
  const assets = gameAssets()
  const settings = {
    baseUrl: env.AI_API_BASE_URL, model: env.AI_API_MODEL,
    apiKey: env.AI_API_KEY?.trim() ?? '',
  }
  const available = authorConfigured(settings)
  let busy = false
  async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Content-Security-Policy', "base-uri 'none'; frame-ancestors 'none'; object-src 'none'")
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'same-origin')
    if (!localRequest(req)) return json(res, 403, { error: 'auth' })
    const path = req.url.split('?', 1)[0]
    if (path === '/api/author/status' && req.method === 'GET') {
      return json(res, 200, { service: 'mistvale-author', available, model: available ? settings.model.trim() : '' })
    }
    if (path === '/api/author') {
      if (req.method !== 'POST') return json(res, 405, { error: 'input' })
      if (!available) return json(res, 503, { error: 'unavailable' })
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
          req.headers['content-encoding']) return json(res, 415, { error: 'input' })
      if (busy) return json(res, 409, { error: 'busy' })
      let input
      try { input = await readInput(req) }
      catch (error) {
        req.resume()
        return error.message === 'large' ? json(res, 413, { error: 'large' }) : json(res, 400, { error: 'input' })
      }
      if (busy) return json(res, 409, { error: 'busy' })
      if (res.destroyed) return
      busy = true
      const controller = new AbortController()
      const stop = () => controller.abort()
      res.once('close', stop)
      try {
        const content = await authorRequest({ ...settings, ...input, signal: controller.signal, timeoutMs })
        return json(res, 200, { content })
      } catch (error) {
        const code = Object.hasOwn(authorErrors, error.code) ? error.code : 'upstream'
        return json(res, codes[code] ?? 502, { error: code })
      } finally {
        res.removeListener('close', stop)
        busy = false
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'input' })
    const filename = path === '/' ? 'index.html' : path.slice(1)
    if (!assets.has(filename)) return json(res, 404, { error: 'not-found' })
    const file = await readFile(resolve(directory, filename))
    res.writeHead(200, { 'Content-Type': mime[extname(filename)], 'Content-Length': file.length })
    res.end(req.method === 'HEAD' ? undefined : file)
  }
  return createServer({ requestTimeout: 15000, headersTimeout: 10000 }, (req, res) => {
    handle(req, res).catch(() => json(res, 500, { error: 'upstream' }))
  })
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const port = process.argv[2] ?? '8787'
  try {
    if (!/^\d{1,5}$/.test(port) || Number(port) > 65535) throw new Error('port')
    const server = createAuthorServer({ env: loadAuthorEnv() })
    server.once('error', () => {
      console.error('本机端口不可用。Local port unavailable.')
      process.exitCode = 1
    })
    server.listen(Number(port), '127.0.0.1', () => {
      console.log('雾河战记 · Mistvale  http://127.0.0.1:' + server.address().port + '/')
    })
  } catch {
    console.error('请检查端口和 .env。Check the port and .env settings.')
    process.exitCode = 1
  }
}
