import type { IncomingMessage, ServerResponse } from 'node:http'
import { parseSokobanSource, sokobanOrigin, sokobanPackApi } from '../shared/sokobanPackSource'
import { json, RequestError } from './http'

export async function handleSokobanOnline(request: IncomingMessage, response: ServerResponse) {
  if (request.method !== 'GET') {
    request.resume()
    response.setHeader('Allow', 'GET')
    return json(response, 405, { error: 'method' })
  }
  const input = new URL(request.url!, 'http://localhost').searchParams.get('source')
  if (!input || input.length > 512) throw new RequestError(400, 'source')
  let source
  try { source = parseSokobanSource(input) } catch { throw new RequestError(400, 'source') }
  const path = source.kind === 'pack' ? sokobanPackApi(source) : '/api/v1/puzzles/' + source.id
  try {
    const reply = await fetch(sokobanOrigin + path, { redirect: 'error', signal: AbortSignal.timeout(15000) })
    if (!reply.ok) throw new RequestError(reply.status === 404 ? 404 : 502, 'upstream')
    const data = (await reply.json()).data
    if (source.kind === 'puzzle') {
      if (!data || data.puzzleid !== source.id) throw new RequestError(502, 'upstream')
      return json(response, 200, { puzzleid: data.puzzleid, name: data.name, position: data.position,
        puzzletype: data.puzzletype, design: typeof data.design === 'string' ? data.design : null })
    }
    if (!Array.isArray(data?.items)) throw new RequestError(502, 'upstream')
    if (data.kind !== 'puzzles') throw new RequestError(422, 'choose-puzzle-pack')
    const puzzles = data.items.map((row: { puzzleid: number; name: string; position: number; puzzletype: string; guestlocked?: boolean }) =>
      ({ puzzleid: row.puzzleid, name: row.name, position: row.position, puzzletype: row.puzzletype, guestlocked: row.guestlocked === true }))
    return json(response, 200, { name: data.pack?.name, page: source.page, puzzles })
  } catch (error) {
    if (error instanceof RequestError) throw error
    throw new RequestError(502, 'upstream')
  }
}
