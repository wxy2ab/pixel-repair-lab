import { open as openCamp } from './war-camp.js'
import { planFront } from './war-ai.js'

export { init, order, produce, pay, intelligence, homePower } from './war-camp.js'
export { lock, fight } from './war-front.js'
export { auto } from './war-ai.js'
export { view, action } from './war-ui.js'
export { battleView, battleAction } from './war-play.js'

export function open(s) {
  openCamp(s)
  planFront(s)
}
export function end() {}
