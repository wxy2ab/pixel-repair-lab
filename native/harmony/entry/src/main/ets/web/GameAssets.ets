import { webview, WebNetErrorList } from '@kit.ArkWeb'
import { resourceManager } from '@kit.LocalizationKit'

export const GAME_ORIGIN = 'https://pixelrepair.local'
export const GAME_HOME = GAME_ORIGIN + '/index.html'

export function isGameUrl(url: string): boolean {
  return url === GAME_ORIGIN || url.startsWith(GAME_ORIGIN + '/')
}

function rawPath(url: string): string {
  if (!isGameUrl(url)) return ''
  const relative = url.substring(GAME_ORIGIN.length + 1).split(/[?#]/, 1)[0]
  if (!relative) return 'site/index.html'
  try {
    const path = decodeURIComponent(relative)
    if (/[\\\x00-\x1f]/.test(path)) return ''
    for (const segment of path.split('/')) {
      if (!segment || segment === '.' || segment === '..') return ''
    }
    return 'site/' + path
  } catch {
    return ''
  }
}

function contentType(path: string): string {
  switch (path.substring(path.lastIndexOf('.') + 1).toLowerCase()) {
    case 'html': return 'text/html'
    case 'css': return 'text/css'
    case 'js':
    case 'mjs': return 'application/javascript'
    case 'json': return 'application/json'
    case 'wasm': return 'application/wasm'
    case 'svg': return 'image/svg+xml'
    case 'webp': return 'image/webp'
    case 'jpg':
    case 'jpeg': return 'image/jpeg'
    case 'png': return 'image/png'
    case 'gif': return 'image/gif'
    case 'woff': return 'font/woff'
    case 'woff2': return 'font/woff2'
    case 'mp3': return 'audio/mpeg'
    case 'ogg': return 'audio/ogg'
    case 'txt':
    case 'py':
    case 'md': return 'text/plain'
    default: return 'application/octet-stream'
  }
}

function respond(handler: webview.WebResourceHandler, status: number, mime: string,
  body?: Uint8Array): void {
  const response = new webview.WebSchemeHandlerResponse()
  response.setNetErrorCode(WebNetErrorList.NET_OK)
  response.setStatus(status)
  response.setStatusText(status === 200 ? 'OK' : status === 405 ? 'Method Not Allowed' : 'Not Found')
  response.setMimeType(mime)
  if (mime.startsWith('text/') || mime === 'application/javascript' || mime === 'application/json') {
    response.setEncoding('utf-8')
  }
  response.setHeaderByName('Content-Type', mime, true)
  response.setHeaderByName('Cache-Control', 'no-store', true)
  response.setHeaderByName('Content-Length', String(body?.byteLength ?? 0), true)
  handler.didReceiveResponse(response)
  if (body && body.byteLength > 0) handler.didReceiveResponseBody(body.buffer)
  handler.didFinish()
}

async function serve(manager: resourceManager.ResourceManager, url: string, method: string,
  handler: webview.WebResourceHandler): Promise<void> {
  const path = rawPath(url)
  if (!path || method !== 'GET') {
    respond(handler, path ? 405 : 404, 'text/plain')
    return
  }
  let bytes: Uint8Array
  try {
    bytes = await manager.getRawFileContent(path)
  } catch {
    respond(handler, 404, 'text/plain')
    return
  }
  respond(handler, 200, contentType(path), bytes)
}

export function installGameAssets(controller: webview.WebviewController, manager: resourceManager.ResourceManager): void {
  const handler = new webview.WebSchemeHandler()
  handler.onRequestStart((request: webview.WebSchemeHandlerRequest, resource: webview.WebResourceHandler) => {
    serve(manager, request.getRequestUrl(), request.getRequestMethod(), resource).catch((error: Error) => {
      // A navigation can cancel this request while ResourceManager is reading the asset.
      console.warn('ArkWeb resource response ended: ' + error.message)
    })
    return true
  })
  for (const scheme of ['https', 'http']) {
    controller.setWebSchemeHandler(scheme, handler)
    webview.WebviewController.setServiceWorkerWebSchemeHandler(scheme, handler)
  }
}
