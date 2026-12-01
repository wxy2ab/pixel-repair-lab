import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { hasAiProvider, providerConfig, requestProviderJson } from '../ai/provider'
import { projectDirectory } from '../projectDirectory'
import { json, readJson, RequestError } from './http'

const fields = ['AI_API_BASE_URL', 'AI_API_MODEL', 'AI_API_KEY'] as const
type ProviderSettings = Record<typeof fields[number], string>

function loopback(address: string): boolean {
  return address === '::1' || /^127(?:\.\d{1,3}){3}$/.test(address.replace(/^::ffff:/i, ''))
}

export function canManageSettings(request: IncomingMessage): boolean {
  if (!loopback(request.socket.remoteAddress ?? '')) return false
  if (Object.keys(request.headers).some(header => header === 'forwarded' || header === 'x-real-ip' || header.startsWith('x-forwarded-'))) return false
  const host = URL.parse('http://' + (request.headers.host ?? ''))
  return !!host && (host.hostname === 'localhost' || host.hostname === '[::1]' || loopback(host.hostname))
}

function settingsStatus(canManage: boolean) {
  const available = hasAiProvider(process.env)
  if (!canManage) return { canManage, available }
  const url = URL.parse(process.env.AI_API_BASE_URL ?? '')
  return {
    canManage, available, hasKey: !!process.env.AI_API_KEY?.trim(), model: process.env.AI_API_MODEL?.trim() ?? '',
    baseUrl: url && !url.username && !url.password && !url.search && !url.hash ? process.env.AI_API_BASE_URL?.trim() : '',
  }
}

function settingsInput(input: unknown): ProviderSettings {
  if (!input || typeof input !== 'object' || !('baseUrl' in input) || !('model' in input)) throw new RequestError(400, 'invalid-input')
  const key = 'apiKey' in input ? input.apiKey : ''
  const { baseUrl, model } = input
  if (typeof baseUrl !== 'string' || typeof model !== 'string' || typeof key !== 'string'
    || baseUrl.length > 2048 || model.length > 256 || key.length > 4096
    || [baseUrl, model, key].some(value => /[\u0000-\u001f\u007f]/u.test(value))) throw new RequestError(400, 'invalid-input')
  const values = { AI_API_BASE_URL: baseUrl.trim(), AI_API_MODEL: model.trim(), AI_API_KEY: key.trim() }
  const target = providerConfig({ ...values, AI_API_KEY: 'pending' })
  if (!target) throw new RequestError(400, 'invalid-input')
  if (!values.AI_API_KEY) {
    const prior = providerConfig(process.env)
    if (!prior || prior.endpoint.href !== target.endpoint.href) throw new RequestError(400, 'invalid-input')
    values.AI_API_KEY = prior.key
  }
  return values
}

// Match whole dotenv assignments, including multiline quoted values belonging to other settings.
function updateDotenv(original: string, values: ProviderSettings): string {
  const assignments = /^[\t ]*(?:export[\t ]+)?([\w.-]+)[\t ]*=[\t ]*(?:"[^"]*"|'[^']*'|`[^`]*`|[^\r\n]*)[^\r\n]*(?:\r?\n|$)/gm
  const bom = original.startsWith('\uFEFF') ? '\uFEFF' : ''
  const preserved = original.slice(bom.length).replace(assignments, (matched, name) => fields.some(field => field === name) ? '' : matched)
  const eol = original.includes('\r\n') ? '\r\n' : '\n'
  const entries = fields.map(field => {
    const value = values[field]
    const quote = ["'", '"', '`'].find(delimiter => !value.includes(delimiter))
    if (!quote) throw new RequestError(400, 'invalid-input')
    return field + '=' + quote + value + quote
  })
  return bom + preserved + (preserved && !preserved.endsWith('\n') ? eol : '') + entries.join(eol) + eol
}

let pendingSave: Promise<void> = Promise.resolve()
function save(input: unknown): Promise<void> {
  const operation = pendingSave.then(async () => {
    const values = settingsInput(input)
    const path = resolve(process.env.PIXEL_REPAIR_ENV_FILE || resolve(projectDirectory, '.env'))
    const temporary = path + '.' + randomUUID() + '.tmp'
    try {
      const previous = await readFile(path, 'utf8').catch(error => {
        if (error.code === 'ENOENT') return ''
        throw error
      })
      await writeFile(temporary, updateDotenv(previous, values), { encoding: 'utf8', mode: 0o600, flag: 'wx' })
      await rename(temporary, path)
      Object.assign(process.env, values)
    } catch (error) {
      if (error instanceof RequestError) throw error
      throw new RequestError(500, 'save-failed')
    } finally {
      await rm(temporary, { force: true }).catch(() => {})
    }
  })
  pendingSave = operation.catch(() => {})
  return operation
}

export async function handleAiSettings(request: IncomingMessage, response: ServerResponse, pathname: string) {
  const canManage = canManageSettings(request)
  const testing = pathname === '/api/ai/settings/test'
  if (!testing && request.method === 'GET') return json(response, 200, settingsStatus(canManage))
  if (request.method !== (testing ? 'POST' : 'PUT')) {
    request.resume()
    response.setHeader('Allow', testing ? 'POST' : 'GET, PUT')
    return json(response, 405, { error: 'method' })
  }
  if (!canManage) {
    request.resume()
    throw new RequestError(403, 'host-only')
  }
  const input = await readJson(request)
  if (testing) {
    const result = await requestProviderJson(settingsInput(input), [{ role: 'user', content: 'Connection test. Return the JSON object {"ok":true}.' }])
    if (!result || typeof result !== 'object' || !('ok' in result) || result.ok !== true) throw new RequestError(502, 'invalid-response')
    return json(response, 200, { ok: true })
  }
  await save(input)
  return json(response, 200, settingsStatus(true))
}
