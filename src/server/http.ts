import type { IncomingMessage, ServerResponse } from 'node:http'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'

const gzipAsync = promisify(gzip)

export function acceptsGzip(request: IncomingMessage) {
  const accepts = request.headers['accept-encoding'] ?? ''
  return accepts.split(',').some(entry => {
    const [coding, quality] = entry.trim().toLowerCase().split(/\s*;\s*q\s*=\s*/)
    return coding === 'gzip' && (quality === undefined || Number(quality) > 0)
  })
}

export function compressedBody(value: string | Buffer) {
  return gzipAsync(value, { level: 4 })
}

export async function catalogJson(request: IncomingMessage, response: ServerResponse, value: unknown) {
  response.setHeader('Vary', 'Accept-Encoding, X-Course-Catalog')
  if (!acceptsGzip(request)) return json(response, 200, value)
  const bytes = await compressedBody(JSON.stringify(value))
  response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': 'gzip',
    'Cache-Control': 'no-store', 'Content-Length': bytes.length })
  response.end(bytes)
}

export function json(response: ServerResponse, status: number, value: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(value))
}

export class RequestError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code)
  }
}

export async function readJson(request: IncomingMessage, limit = 16 * 1024, tooLarge = 'invalid-input'): Promise<unknown> {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    request.resume()
    throw new RequestError(415, 'content-type')
  }
  if (Number(request.headers['content-length']) > limit) {
    request.resume()
    throw new RequestError(413, tooLarge)
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > limit) {
      request.resume()
      throw new RequestError(413, tooLarge)
    }
    chunks.push(buffer)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new RequestError(400, 'invalid-input')
  }
}
