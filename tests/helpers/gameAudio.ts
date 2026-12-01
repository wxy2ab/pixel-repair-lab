import type { Page } from '@playwright/test'

// Observe the real Web Audio sources while allowing the browser to schedule and play them.
export async function recordGameAudio(page: Page) {
  await page.addInitScript(() => {
    const voices: string[] = []
    Object.assign(window, { gameAudioVoices: voices })
    const tone = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when) {
      voices.push(this.type)
      tone.call(this, when)
    }
    const noise = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      voices.push('noise')
      noise.apply(this, args)
    }
  })
  return () => page.evaluate(() => Reflect.get(window, 'gameAudioVoices') as string[])
}
