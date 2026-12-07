import type { FlightShot } from '../shared/flight'

type Pen = CanvasRenderingContext2D

/** Local coordinates point the nose upwards, both in the hangar and while steering. */
export function paintMissile(p: Pen) {
  p.fillStyle = '#ec9a65'
  p.beginPath()
  p.moveTo(-2, 3)
  p.lineTo(0, 12)
  p.lineTo(2, 3)
  p.fill()
  p.fillStyle = '#f9e7ac'
  p.beginPath()
  p.moveTo(0, -8)
  p.lineTo(2.5, -3.5)
  p.lineTo(2.5, 1)
  p.lineTo(5, 5)
  p.lineTo(2, 4)
  p.lineTo(0, 5)
  p.lineTo(-2, 4)
  p.lineTo(-5, 5)
  p.lineTo(-2.5, 1)
  p.lineTo(-2.5, -3.5)
  p.fill()
  p.fillStyle = '#d47757'
  p.fillRect(-2, -3, 4, 2)
}

function disc(p: Pen, x: number, y: number, radius: number, color: string) {
  p.fillStyle = color
  p.beginPath()
  p.arc(x, y, radius, 0, Math.PI * 2)
  p.fill()
}

function paintMine(p: Pen, shot: FlightShot, tick: number, quiet: boolean) {
  const remaining = Math.max(0, shot.detonateAt! - tick)
  const radius = shot.radius
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    p.strokeStyle = '#ffb483'
    p.lineWidth = 2
    p.beginPath()
    p.moveTo(shot.x + Math.cos(a) * (radius - 1), shot.y + Math.sin(a) * (radius - 1))
    p.lineTo(shot.x + Math.cos(a) * (radius + 3), shot.y + Math.sin(a) * (radius + 3))
    p.stroke()
  }
  disc(p, shot.x, shot.y, radius, '#522e4f')
  p.strokeStyle = '#ffb281'
  p.lineWidth = 2
  p.beginPath()
  p.arc(shot.x, shot.y, radius - 1, 0, Math.PI * 2)
  p.stroke()
  disc(p, shot.x, shot.y, remaining > 12 || quiet ? 2.5 : 4.5, remaining > 12 ? '#f5959f' : '#ffedc1')
}

export function paintFlightShot(p: Pen, shot: FlightShot, arcade: boolean, tick: number, quiet: boolean) {
  if (shot.kind === 'missile') {
    p.save()
    p.translate(shot.x, shot.y)
    p.rotate(Math.atan2(shot.vx, -shot.vy))
    paintMissile(p)
    p.restore()
    return
  }
  if (shot.owner === 'player') {
    const escort = shot.kind === 'wingman'
    const length = (escort ? 6 : 10) / (Math.hypot(shot.vx, shot.vy) || 1)
    p.strokeStyle = escort ? '#69d8a0' : arcade ? '#62acfa' : '#58cbbd'
    p.lineWidth = escort ? 3.8 : 4.8
    p.beginPath()
    p.moveTo(shot.x, shot.y)
    p.lineTo(shot.x - shot.vx * length, shot.y - shot.vy * length)
    p.stroke()
    p.strokeStyle = escort || !arcade ? '#e5ffdc' : '#c9ffff'
    p.lineWidth = 2
    p.stroke()
    return
  }
  if (shot.detonateAt !== undefined) {
    paintMine(p, shot, tick, quiet)
    return
  }
  if (shot.sourceKind === 'interceptor' || shot.sourceKind === 'dreadnought') {
    const r = shot.radius
    p.save()
    p.translate(shot.x, shot.y)
    p.rotate(Math.atan2(shot.vx, -shot.vy))
    p.fillStyle = shot.sourceKind === 'interceptor' ? '#fc869e' : '#ffad75'
    p.strokeStyle = '#512b45'
    p.lineWidth = 2
    p.beginPath()
    p.moveTo(0, -r - 2)
    p.lineTo(r, r * 0.5)
    p.lineTo(0, r + 2)
    p.lineTo(-r, r * 0.5)
    p.closePath()
    p.stroke()
    p.fill()
    p.fillStyle = '#ffeed2'
    p.fillRect(-1, -r * 0.6, 2, r * 1.2)
    p.restore()
    return
  }
  disc(p, shot.x, shot.y, shot.radius + 1.5, '#421d3a')
  if (shot.sourceKind === 'warden') {
    disc(p, shot.x, shot.y, shot.radius, '#ed90c7')
    disc(p, shot.x, shot.y, Math.max(1, shot.radius - 2.4), '#56324b')
  } else {
    disc(p, shot.x, shot.y, shot.radius, shot.sourceKind === 'bomber' ? '#fdad79' : arcade ? '#ff70a2' : '#fa795f')
    disc(p, shot.x, shot.y, shot.radius * 0.48, '#ffedac')
  }
}
