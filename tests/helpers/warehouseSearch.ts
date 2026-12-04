import type { Page } from '@playwright/test'

// Force the first search to expire without relying on device speed. Once the scripted
// expanded replies run out, the real worker solves the board with the requested budget.
export async function forceWarehouseSearchLimit(page: Page, expandedReplies: ('limit' | 'hold')[]) {
  await page.addInitScript(replies => {
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (message) {
      if (message?.board && (message.search === 'standard' || message.search === 'expanded')) {
        const reply = message.search === 'standard' ? 'limit' : replies.shift()
        if (reply === 'hold') return
        if (reply === 'limit') {
          queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: { status: 'limit' } })))
          return
        }
      }
      Reflect.apply(post, this, arguments)
    }
  }, expandedReplies)
}
