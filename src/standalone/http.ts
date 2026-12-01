export class LocalApiError extends Error {
  constructor(readonly status: number, code: string) { super(code) }
}

export function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}

export async function bodyRecord(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LocalApiError(400, 'invalid-input')
  return body
}
