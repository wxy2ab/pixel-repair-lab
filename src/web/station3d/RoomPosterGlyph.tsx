import type { RoomActivityReading, RoomTarget } from './roomActivity'
import { edgeImages } from '../../engine/modelSequence'
import { tickets } from '../../engine/modelLanguage'
import './room-poster-glyph.css'

export function RoomPosterGlyph({ target, reading }: { target: RoomTarget; reading: RoomActivityReading }) {
  const { kind, mode, input, output } = reading
  if (target === 'setting') {
    return <span aria-hidden="true" className="room-poster-dial"><i /></span>
  }

  if (kind === 'convolution' && (target === 'sample' || output)) {
    const pixels = target === 'sample' ? edgeImages[input[0]] : output!
    return <span aria-hidden="true" className="room-poster-pixels" style={{ gridTemplateColumns: 'repeat(' + Math.sqrt(pixels.length) + ', 1fr)' }}>
      {pixels.map((value, i) => <i key={i} data-lit={value !== 0} />)}
    </span>
  }
  if (kind === 'token' && target === 'sample') {
    return <span aria-hidden="true" className="room-poster-meter">
      {tickets[input[0]].split(' ').map((word, i) => <i key={i} className="room-poster-token" data-selected={i === reading.setting}>
        {word.slice(0, 1)}
      </i>)}
    </span>
  }
  const values = target === 'sample' ? input : output
  const lamps = kind === 'systems' || kind === 'electronics' || (target === 'run' && (mode === 'mask' || kind === 'thermostat'))
  const scales: Partial<Record<typeof kind, number>> = {
    pixels: 255, vision: 100, thermostat: 35, probe: target === 'sample' ? 2000 : 4095, register: 100,
  }
  const scale = scales[kind] ?? 10
  return <span aria-hidden="true" className="room-poster-meter" data-target={target}>
    {values === null ? <i className="room-poster-play" /> : values.map((value, index) => (
      lamps
        ? <i key={index} className="room-poster-lamp" data-lit={value !== 0} />
        : <i key={index} className="room-poster-column" style={{ height: Math.max(2, 19 * Math.min(1, value / scale)) }} />
    ))}
  </span>
}
