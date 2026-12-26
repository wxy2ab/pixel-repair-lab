// Works out the sounds of the battlefield beside the page, so that no picture has to wait for them.
import { make, type Piece } from './sounds'

export interface Made { piece: Piece; sound: Float32Array<ArrayBuffer> }

self.onmessage = ({ data }: MessageEvent<Piece[]>) => {
  for (const piece of data) {
    const sound = make(piece)
    self.postMessage({ piece, sound } satisfies Made, { transfer: [sound.buffer] })
  }
}
