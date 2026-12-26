// Takes the small pictures beside the page, one after another.
import { CELL, Studio, type Dots, type Shaders, type Sitter } from './studio'

export interface Order { id: number; shaders: Shaders; sitter: Sitter }
/** No dots means that there is no camera here, and the page has to take the picture itself. */
export interface Print { id: number; dots: Dots | null }

let studio: Studio | undefined
self.onmessage = ({ data: { id, shaders, sitter } }: MessageEvent<Order>) => {
  let dots: Dots | null = null
  try { dots = (studio ??= new Studio(new OffscreenCanvas(CELL, CELL), shaders)).shoot(sitter) } catch { /* Said by the missing dots. */ }
  self.postMessage({ id, dots } satisfies Print, { transfer: dots ? [dots.buffer] : [] })
}
