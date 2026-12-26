// One step back, as phones and browsers ask for it: a swipe from the edge of the screen, the arrow beside the address.
// The game changes its pages without the browser knowing, so without this such a swipe would leave the whole game, even from the middle of a battle.
import { useEffect } from 'react'

/** The browser's own word for "close what is open": Escape on a keyboard, the back gesture on Android. Older browsers do not have it. */
interface Closer { onclose: (() => void) | null; destroy: () => void }

const KEY = 'starClaw'
/** How many steps the present page is away from the title, and how many more what is open on it. */
let page = 0, inner = 0
/** The game itself is turning the browser's pages right now. */
let turning = false, rest = 0
const here = () => Number((history.state as Record<string, unknown> | null)?.[KEY]) || 0

/** Brings the browser's history in line with where the player is: an entry for every step away from the title. */
function settle() {
  if (turning) return
  const at = here(), goal = page + inner
  if (at < goal) for (let k = at + 1; k <= goal; k++) history.pushState({ [KEY]: k }, '')
  else if (at > goal) {
    turning = true; history.go(goal - at)
    // A tab that was copied or restored may not have the entries it remembers.
    setTimeout(() => { if (turning) { turning = false; history.replaceState({ [KEY]: page + inner }, '') } }, 700)
  }
}

/** Does what the page's own way back does, and where there is none, what Escape does. */
function stepBack() {
  const question = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop(), way = document.querySelector<HTMLElement>('.sl-back')
  if (question) question.dispatchEvent(new Event('cancel', { cancelable: true }))
  else if (way) way.click()
  else (document.querySelector('.sl-arena .star-claw') ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
}

addEventListener('popstate', () => {
  if (turning) { turning = false; settle(); return }
  if (here() < page + inner) stepBack()
  // A battle that only paused is still going on, so it gets its entry back.
  clearTimeout(rest); rest = window.setTimeout(settle, 150)
})

/** Told by whoever switches the pages: how far the present one is from the title. */
export function stand(steps: number) { page = steps; settle() }
/** Something on a page that counts as a step of its own as long as it is open. */
export function useDeeper(open = true) { useEffect(() => { if (!open) return; inner++; settle(); return () => { inner--; settle() } }, [open]) }

// ---- a battle
// Whoever swipes back in a battle wants the menu and not to leave, however often. A closer answers that without touching the history.
let battles = 0, questions = 0, closer: Closer | null = null
function guard() {
  const due = battles > 0 && !questions
  if (due === !!closer) return
  if (!due) { closer!.destroy(); closer = null; return }
  const Make = (window as { CloseWatcher?: new () => Closer }).CloseWatcher
  if (!Make) return
  closer = new Make(); closer.onclose = () => { closer = null; stepBack(); setTimeout(guard, 60) }
}
/** While a battle is on the screen. */
export function useGuard() { useEffect(() => { battles++; guard(); return () => { battles--; guard() } }, []) }
/** While a question is open, which has a closer of its own. */
export function asking() { questions++; guard(); return () => { questions--; guard() } }
