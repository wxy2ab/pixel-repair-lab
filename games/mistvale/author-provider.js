// This script is shared by the browser and the optional loopback server. Merely
// loading it never contacts a model, opens storage or reads environment values.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const label = (zh, en) => ({ zh, en })
  const errors = {
    config: label('检查模型名、密钥和接口地址。仅本机模型可用 HTTP 或留空密钥。', 'Check the model, key and URL. Only local models may use HTTP or omit the key.'),
    input: label('请填写设计要求，或缩短内容后再试。', 'Enter a design request or shorten the text.'),
    unavailable: label('本机服务尚未配置模型。请检查启动设置。', 'The local server has no configured model. Check its settings.'),
    auth: label('模型服务拒绝了凭据，请检查密钥和访问权限。', 'The model rejected the credentials. Check the key and permissions.'),
    rate: label('请求过多或额度不足，请稍后再试。', 'Rate limit or quota reached. Try again later.'),
    endpoint: label('请确认模型名和接口地址支持 Chat Completions。', 'Check the model and the Chat Completions endpoint.'),
    upstream: label('模型服务暂时无法处理请求。', 'The model service cannot process this request right now.'),
    network: label('连接失败。请检查网络和跨域设置，或改用本机服务。', 'Connection failed. Check network access and CORS or use the local server.'),
    timeout: label('模型响应超时。可尝试减少章节数。', 'Model request timed out. Try fewer chapters.'),
    aborted: label('已取消生成。', 'Generation canceled.'),
    response: label('模型未返回可读的设计内容。', 'The model did not return a readable design.'),
    large: label('内容过大，请缩短要求或减少章节。', 'Content is too large. Shorten the request or reduce the chapter count.'),
    truncated: label('模型输出被截断。请减少章节数或提高模型输出上限。', 'The response was cut short. Ask for fewer chapters or raise the model output limit.'),
    busy: label('本机服务正在生成另一份设计。', 'The local server is already generating a design.'),
  }
  class AuthorError extends Error {
    constructor(code) {
      super(code)
      this.name = 'AuthorError'
      this.code = code
    }
  }
  const limit = 2 * 1024 * 1024
  const maxTime = 180000
  const bytes = new TextEncoder()
  // Local servers sometimes use a short placeholder such as "test". Look for
  // exact values or authorization lines before treating ordinary text as a leak.
  const echoesKey = (text, key) => key && (text === key || text.includes('Bearer ' + key) ||
    (key.length >= 12 && text.includes(key)))
  function settings(options) {
    if (!options || typeof options !== 'object') return null
    let { baseUrl, model, apiKey = '' } = options
    if ([baseUrl, model, apiKey].some(v => typeof v !== 'string' || /[\x00-\x1f\x7f]/.test(v))) return null
    baseUrl = baseUrl.trim()
    model = model.trim()
    apiKey = apiKey.trim()
    if (!baseUrl || !model || model.length > 256 || apiKey.length > 4096 || baseUrl.length > 2048 ||
        echoesKey(model, apiKey) ||
        /[^\x21-\x7e]/.test(apiKey) || /[?#\\]/.test(baseUrl) || !/^https?:\/\//i.test(baseUrl)) return null
    let url
    try { url = new URL(baseUrl) } catch { return null }
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (url.username || url.password || (!local && (url.protocol !== 'https:' || !apiKey))) return null
    url.pathname = url.pathname.replace(/\/+$/, '')
    if (!url.pathname.endsWith('/chat/completions')) {
      url.pathname = url.pathname.replace(/\/$/, '') + '/chat/completions'
    }
    return { url, model, apiKey }
  }
  function localServer() {
    // The station serves the game as static files, without the optional author server.
    if (globalThis.frameElement?.hasAttribute('data-mistvale')) return null
    try {
      const page = new URL(globalThis.location.href)
      if (page.protocol === 'http:' && page.hostname === '127.0.0.1' && !page.username && !page.password) {
        return page.origin + '/api/author'
      }
    } catch { /* No browser location in the Node adapter. */ }
    return null
  }

  async function readJson(response, max) {
    const reader = response.body?.getReader()
    if (!reader) throw new AuthorError('response')
    let text = '', size = 0
    const decode = new TextDecoder()
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > max) {
          reader.cancel().catch(() => {})
          throw new AuthorError('large')
        }
        text += decode.decode(value, { stream: true })
      }
    } finally {
      reader.releaseLock()
    }
    try { return JSON.parse(text + decode.decode()) } catch { throw new AuthorError('response') }
  }

  // Keep provider error bodies out of the UI. Only the local bridge can return
  // our own small set of error codes. Redirects must never relay credentials.
  function statusError(status) {
    if (status === 401 || status === 403) return 'auth'
    if (status === 429) return 'rate'
    if (status === 408 || status === 504) return 'timeout'
    if (status === 413) return 'large'
    if (status >= 400 && status < 500) return 'endpoint'
    return 'upstream'
  }
  async function request(url, options, signal, ms, bridge = false) {
    if (signal?.aborted) throw new AuthorError('aborted')
    const controller = new AbortController()
    let cause
    function stop(code) {
      if (!controller.signal.aborted) {
        cause = code
        controller.abort()
      }
    }
    const cancel = () => stop('aborted')
    const timer = setTimeout(() => stop('timeout'), ms)
    try {
      signal?.addEventListener('abort', cancel, { once: true })
      const response = await fetch(url, {
        ...options, signal: controller.signal, credentials: 'omit', cache: 'no-store',
        redirect: 'error', referrerPolicy: bridge ? 'same-origin' : 'no-referrer',
      })
      if (!response.ok) {
        if (bridge) {
          const body = await readJson(response, 8192)
          if (typeof body?.error === 'string' && Object.hasOwn(errors, body.error)) throw new AuthorError(body.error)
        } else response.body?.cancel().catch(() => {})
        throw new AuthorError(statusError(response.status))
      }
      return await readJson(response, options.method === 'GET' ? 8192 : limit)
    } catch (error) {
      if (cause) throw new AuthorError(cause)
      if (error instanceof AuthorError) throw error
      throw new AuthorError('network')
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
    }
  }

  async function authorStatus() {
    const url = localServer()
    if (!url) return null
    try {
      const data = await request(url + '/status', { method: 'GET' }, null, 2500)
      if (data?.service === 'mistvale-author' && typeof data.available === 'boolean' &&
          typeof data.model === 'string' && data.model.length <= 256) {
        return { model: data.model, available: data.available }
      }
    } catch { /* The page may be on an ordinary static development server. */ }
    return null
  }

  async function authorRequest(options = {}) {
    if (!options || typeof options !== 'object') throw new AuthorError('input')
    const { system, prompt, signal, server = false, timeoutMs } = options
    if ([system, prompt].some(t => typeof t !== 'string' || !t.trim()) ||
        (signal != null && (typeof signal.addEventListener !== 'function' || typeof signal.removeEventListener !== 'function'))) {
      throw new AuthorError('input')
    }
    if (bytes.encode(system).length > 65536 || bytes.encode(prompt).length > 262144) throw new AuthorError('large')
    const headers = { 'Content-Type': 'application/json' }
    const ms = Number.isInteger(timeoutMs) && timeoutMs > 0 ? Math.min(timeoutMs, maxTime) : maxTime
    let url, body, apiKey
    if (server) {
      url = localServer()
      if (!url) throw new AuthorError('unavailable')
      body = { system, prompt }
    } else {
      const config = settings(options)
      if (!config) throw new AuthorError('config')
      url = config.url
      apiKey = config.apiKey
      if (apiKey) headers.Authorization = 'Bearer ' + apiKey
      body = {
        model: config.model, stream: false,
        messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
      }
    }
    const data = await request(url, { method: 'POST', headers, body: JSON.stringify(body) }, signal, ms, server)
    const choice = Array.isArray(data?.choices) && data.choices[0]
    if (!server && choice?.finish_reason === 'length') throw new AuthorError('truncated')
    let content = server ? data?.content : choice?.message?.content
    if (Array.isArray(content) && !server) {
      content = content.filter(part => part?.type === 'text' && typeof part.text === 'string').map(part => part.text).join('')
    }
    // A misconfigured echo server must not turn credentials into save content.
    if (typeof content !== 'string' || !content.trim() || echoesKey(content, apiKey)) throw new AuthorError('response')
    return content
  }

  Object.assign(M, { authorRequest, authorStatus, authorErrors: errors, authorConfigured: options => !!settings(options) })
})()
