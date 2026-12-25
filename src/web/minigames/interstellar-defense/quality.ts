// How much a machine is asked to draw. The name of its graphics card decides at first; the player has the last word.
import type { Quality } from './scene/stage'
import { t, type Text } from './types'

export const QUALITIES: readonly { name: Text; tip: Text }[] = [
  { name: t('省电', 'Light'), tip: t('最流畅，没有影子和辉光', 'Smoothest, without shadows and glow') },
  { name: t('标准', 'Standard'), tip: t('有影子和辉光，手机也跑得动', 'Shadows and glow, fine on a phone') },
  { name: t('精细', 'Fine'), tip: t('更锐利，碎片和火花更多', 'Sharper, with more debris and sparks') },
  { name: t('极致', 'Ultra'), tip: t('全部细节，适合独立显卡', 'Every detail, for a strong graphics card') },
]
/** Read once: asking the graphics card for its name costs a moment. */
let fitting: Quality | undefined, painted = false
/** Whether the processor has to paint every pixel, as far as anybody has asked. */
export const cardless = () => painted
export function fittingQuality(): Quality {
  if (fitting !== undefined) return fitting
  const asked = Number(new URLSearchParams(location.search).get('quality') ?? NaN)
  if (asked >= 0 && asked <= 3) return fitting = Math.floor(asked) as Quality
  let card = ''
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info')
    if (gl) card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { /* Then it is treated like an ordinary one. */ }
  painted = /swiftshader|llvmpipe|software|basic render/i.test(card)
  if (painted) return fitting = 0
  return fitting = matchMedia('(pointer: coarse)').matches || /intel(?!.*arc)|mali|adreno [1-6]|powervr/i.test(card) ? 1 : 2
}
