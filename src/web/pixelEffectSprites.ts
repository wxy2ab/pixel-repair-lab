// Each locally baked PixelFX strip contains 16 square frames (see scripts/bake-pixelfx.py).
export const pixelEffectFrames = 16
export const pixelEffectSprites = {
  impact: { url: new URL('./assets/pixelfx/impact.webp', import.meta.url).href, duration: 450 },
  spark: { url: new URL('./assets/pixelfx/spark.webp', import.meta.url).href, duration: 480 },
  lock: { url: new URL('./assets/pixelfx/lock.webp', import.meta.url).href, duration: 600 },
  pickup: { url: new URL('./assets/pixelfx/pickup.webp', import.meta.url).href, duration: 580 },
  shield: { url: new URL('./assets/pixelfx/shield.webp', import.meta.url).href, duration: 560 },
  frost: { url: new URL('./assets/pixelfx/frost.webp', import.meta.url).href, duration: 700 },
  portal: { url: new URL('./assets/pixelfx/portal.webp', import.meta.url).href, duration: 760 },
  success: { url: new URL('./assets/pixelfx/success.webp', import.meta.url).href, duration: 1150 },
} as const
export type PixelEffectName = keyof typeof pixelEffectSprites

let motionPreference: MediaQueryList | undefined
export function pixelMotionReduced() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  motionPreference ??= window.matchMedia('(prefers-reduced-motion: reduce)')
  return motionPreference.matches
}

const images = new Map<PixelEffectName, HTMLImageElement>()

function spriteImage(effect: PixelEffectName) {
  let image = images.get(effect)
  if (!image) {
    image = new Image()
    image.src = pixelEffectSprites[effect].url
    images.set(effect, image)
  }
  return image
}

/** Warm just this challenge's strips before its first short-lived interaction. */
export function preloadPixelEffects(...effects: PixelEffectName[]) {
  if (pixelMotionReduced()) return
  for (const effect of effects) {
    if (!images.has(effect)) void spriteImage(effect).decode().catch(() => images.delete(effect))
  }
}

/** The game's playback clock supplies progress, so effects pause and seek with the scene. */
export function drawPixelEffect(ctx: CanvasRenderingContext2D, effect: PixelEffectName,
  progress: number, x: number, y: number, size: number) {
  if (!(progress >= 0 && progress < 1 && size > 0) || pixelMotionReduced()) return
  const image = spriteImage(effect)
  if (!image.complete || !image.naturalWidth) return
  const tile = image.naturalHeight
  const frame = Math.floor(progress * pixelEffectFrames)
  const smoothing = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(image, frame * tile, 0, tile, tile, x - size / 2, y - size / 2, size, size)
  ctx.imageSmoothingEnabled = smoothing
}
