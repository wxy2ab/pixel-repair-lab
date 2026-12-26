// Something large is built in pieces, so that the page stays alive meanwhile: it can draw, answer clicks and finish what it has begun.

/** So many milliseconds are used at a stretch before everybody else gets a turn. */
const STRETCH = 10
/** Lets go first whatever is waiting. Unlike frames, messages also arrive in a tab that nobody is looking at. */
const breath = () => new Promise<void>(go => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); go() }; port2.postMessage(0) })

/** What a piece can hand over when there is nothing to do but to wait. */
export const rest = (ms: number) => new Promise<void>(go => setTimeout(go, ms))

/** Works its way through the pieces with a breath now and then, and hands over what has come of them. Once `gone` says that nobody waits for it any more, it ends with an Error('gone'). */
export async function unhurried<T>(pieces: Generator<Promise<void> | void, T>, gone = () => false): Promise<T> {
  for (;;) {
    await breath(); if (gone()) throw new Error('gone')
    const since = performance.now(); do { const next = pieces.next(); if (next.done) return next.value; if (next.value) { await next.value; break } } while (performance.now() - since < STRETCH)
  }
}
