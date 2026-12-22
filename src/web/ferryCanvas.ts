import type { FerryBurst, FerryPulse, FerrySample } from './ferryFx'

type Pen = CanvasRenderingContext2D
const circle = Math.PI * 2

function glint(p: Pen, x: number, y: number, r: number) {
  p.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, d = i % 2 ? r * .3 : r
    p.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  p.fill()
}

function water(p: Pen, { dock, seconds, boarded, departed }: FerrySample) {
  p.save()
  p.translate(dock.x, dock.y + .23)
  p.strokeStyle = boarded ? '#8affb7' : departed ? '#7994a6' : '#57edf5'
  p.fillStyle = '#daffff'
  // Broken crests leave the boat and its cabin windows unobstructed.
  for (const offset of [0, .5]) {
    const t = (seconds * .62 + offset) % 1
    const r = boarded ? .55 + .27 * t : .29 + t * .5, h = .08 + .26 * t
    p.globalAlpha = Math.sin(t * Math.PI) * (departed && !boarded ? .32 : .86)
    p.lineWidth = .045 - .022 * t
    for (const side of [0, Math.PI]) {
      p.beginPath()
      p.ellipse(0, 0, r, h, 0, side - .39, side + 1.24)
      p.stroke()
      if (!departed || boarded) glint(p, Math.cos(side) * r, 0, .06)
    }
  }
  p.restore()
}

function pulse(p: Pen, { from, to, progress }: FerryPulse) {
  const dx = to.x - from.x, dy = to.y - from.y
  const length = Math.hypot(dx, dy), x = progress * length
  p.save()
  p.translate(from.x, from.y)
  p.rotate(Math.atan2(dy, dx))
  // Keep the full dashed danger line legible for the whole turn.
  p.fillStyle = '#ff902e40'
  p.fillRect(0, -.13, length, .26)
  p.fillStyle = '#ffbf6c'
  glint(p, 0, 0, .12 + .16 * Math.max(0, 1 - progress * 4))
  const arrival = Math.max(0, (progress - .75) * 4)
  p.globalAlpha = 1 - arrival * .44
  const heat = p.createRadialGradient(x, 0, 0, x, 0, .4)
  heat.addColorStop(0, '#fffde1')
  heat.addColorStop(.29, '#ffb936ed')
  heat.addColorStop(1, '#ff641100')
  p.fillStyle = heat
  p.fillRect(x - .4, -.4, .8, .8)
  p.fillStyle = '#fffcdb'
  glint(p, x, 0, .175)
  if (progress < 1) {
    p.globalAlpha = 1 - arrival
    const tail = Math.max(0, x - 1.16)
    const streak = p.createLinearGradient(tail, 0, x, 0)
    streak.addColorStop(0, '#ff892100')
    streak.addColorStop(1, '#fffcdd')
    p.fillStyle = streak
    for (const y of [-.113, .071]) p.fillRect(tail, y, x - tail, .042)
    p.fillStyle = '#fff3a7'
    for (let i = 0; i < 6; i++) {
      const d = (progress * 3 + i / 6) % 1
      if (x > d) glint(p, x - d, (i % 2 ? 1 : -1) * (.13 + d * .24), .068 * (1 - d))
    }
    if (arrival) {
      p.globalAlpha = Math.sin(arrival * Math.PI)
      for (let i = -2; i <= 2; i++) {
        const a = i * .69
        glint(p, length - Math.cos(a) * arrival * .43, Math.sin(a) * arrival * .43, .065)
      }
    }
  }
  p.restore()
}

function burst(p: Pen, { x, y, age, from, kind, color }: FerryBurst) {
  const fade = 1 - age, spread = 1 - fade * fade
  p.save()
  p.translate(x, y)
  p.globalAlpha = Math.sqrt(fade)
  p.lineWidth = .044 * fade
  p.strokeStyle = color
  if (kind === 'step' && from) {
    p.rotate(Math.atan2(y - from.y, x - from.x))
    p.globalAlpha *= .75
    for (const side of [-1, 1]) {
      p.beginPath()
      p.moveTo(-.52, side * .13)
      p.quadraticCurveTo(-.65, side * .23, -.76 - .22 * spread, side * (.25 + spread * .1))
      p.stroke()
    }
  } else if (kind === 'wall' || kind === 'place') {
    const d = .36 + .27 * (kind === 'wall' ? spread : fade)
    for (let i = 0; i < 4; i++) {
      p.rotate(Math.PI / 2)
      p.beginPath()
      p.moveTo(d - .18, d); p.lineTo(d, d); p.lineTo(d, d - .18)
      p.stroke()
      p.fillStyle = color
      if (kind === 'place') glint(p, d, d, .098 * fade)
      else p.fillRect(d, d, .1 * fade, .1 * fade)
    }
  } else if (kind === 'miss') {
    // A receding wake below the empty landing, distinct from boarding stars.
    for (const offset of [0, .18]) {
      p.beginPath()
      p.ellipse(0, .28 + offset + .42 * spread, .57 - offset + .36 * spread, .2, 0, 0, Math.PI)
      p.stroke()
    }
  } else {
    const hit = kind === 'hit', board = kind === 'board'
    const r = kind === 'pick' ? 1.04 - .49 * spread : .57 + spread * (kind === 'wait' ? .11 : .36)
    p.beginPath()
    p.arc(0, 0, r, 0, circle)
    p.stroke()
    if (hit || board) {
      p.globalAlpha = .22 * fade
      p.lineWidth = .15 * fade
      p.stroke()
      p.globalAlpha = Math.sqrt(fade)
      p.lineWidth = .052 * fade
    }
    const count = kind === 'wait' ? 2 : board || hit ? 16 : 8
    const lift = board ? -.43 * Math.sin(age * Math.PI) : 0
    for (let i = 0; i < count; i++) {
      const a = circle * (i + .5) / count + (kind === 'wait' ? age * Math.PI : 0)
      const d = r + (i % 3) * .083 * spread
      const u = Math.cos(a), v = Math.sin(a)
      const tint = i % 3 ? color : board ? '#ffe478' : '#fffbe3'
      if (hit || kind === 'blocked') {
        p.strokeStyle = tint
        p.beginPath(); p.moveTo(u * d, v * d)
        const tip = d + (hit ? .34 : .17) * fade
        p.lineTo(u * tip, v * tip); p.stroke()
      } else {
        p.fillStyle = tint
        glint(p, u * d, v * d + (v < 0 ? lift : 0), (board ? .145 : .11) * Math.sqrt(fade))
      }
    }
  }
  p.restore()
}

export function drawFerryEffects(p: Pen, sample: FerrySample) {
  p.save()
  p.lineCap = p.lineJoin = 'round'
  water(p, sample)
  for (const shot of sample.pulses) pulse(p, shot)
  for (const event of sample.bursts) burst(p, event)
  p.restore()
}
