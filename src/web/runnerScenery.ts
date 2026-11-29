import type { RunnerSetting } from '../shared/types'

const backgrounds: Record<RunnerSetting, string> = {
  harbor: new URL('./assets/runner/harbor.webp', import.meta.url).href,
  alpine: new URL('./assets/runner/alpine.webp', import.meta.url).href,
  observatory: new URL('./assets/runner/observatory.webp', import.meta.url).href,
}

export function loadRunnerScenery(setting: RunnerSetting, onReady: () => void) {
  const background = new Image()
  background.decoding = 'async'
  background.onload = onReady
  background.src = backgrounds[setting]
  return background
}

/** Mirror adjoining landscape tiles so their shoreline stays continuous as the camera travels. */
export function paintPanorama(p: CanvasRenderingContext2D, image: HTMLImageElement, distance: number, width: number, height: number) {
  const zoom = Math.max(height / image.naturalHeight, width / image.naturalWidth)
  const tileW = image.naturalWidth * zoom, tileH = image.naturalHeight * zoom
  const offset = (tileW - width) / 2 + distance * .115
  const y = (height - tileH) * .45
  for (let n = Math.floor(offset / tileW); n * tileW < offset + width; n++) {
    const left = n * tileW - offset
    p.save()
    p.translate(left + (n % 2 ? tileW : 0), y)
    if (n % 2) p.scale(-1, 1)
    p.drawImage(image, 0, 0, tileW + .15, tileH)
    p.restore()
  }
}
