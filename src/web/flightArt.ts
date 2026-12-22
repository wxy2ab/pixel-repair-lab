import {
  FLIGHT_HEIGHT,
  FLIGHT_HULL_RADIUS,
  FLIGHT_PULSE_RADIUS,
  FLIGHT_STEP_MS,
  FLIGHT_WIDTH,
  type FlightEnemy,
  type FlightState,
} from '../shared/flight'
import { flightWingmen, type FlightShopItemId } from '../shared/flightShop'
import { drawPixelEffect } from './pixelEffectSprites'
import { allyHull, flightHulls, type Aircraft } from './flightAircraft'
import { drawFlightBackdrop } from './flightBackdrop'
import { paintFlightImpact, paintFlightShot, paintMissile, paintMissileWake } from './flightOrdnance'

type Pen = CanvasRenderingContext2D
export type FlightFrame = { x: number; y: number; scale: number; width: number; height: number; dpr: number }

export function flightFrame(width: number, height: number, dpr: number): FlightFrame {
  const scale = Math.min(width / FLIGHT_WIDTH, height / FLIGHT_HEIGHT)
  return {
    width,
    height,
    dpr,
    scale,
    x: (width - FLIGHT_WIDTH * scale) / 2,
    y: (height - FLIGHT_HEIGHT * scale) / 2,
  }
}

function local(p: Pen, frame: FlightFrame) {
  const { dpr, scale, x, y } = frame
  p.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * x, dpr * y)
}

function silhouette(p: Pen, kind: Aircraft, bank: number) {
  p.rotate(allyHull(kind) ? bank * 0.12 : Math.PI - bank * 0.1)
  p.scale(1 - Math.abs(bank) * 0.075, 1)
}

const spriteCache = new Map<string, HTMLCanvasElement>()

// Rasterize the static panels once so a squadron costs one canvas blit per aircraft.
function hullSprite(kind: Aircraft, hit: boolean) {
  const key = hit ? kind + '-hit' : kind
  const cached = spriteCache.get(key)
  if (cached) return cached
  const size = ['commander', 'mothership', 'warden', 'dreadnought'].includes(kind) ? 118 : 58
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * 2
  const p = canvas.getContext('2d')!
  p.setTransform(2, 0, 0, 2, size, size)
  p.lineJoin = 'round'
  for (const part of flightHulls[kind]) {
    const lift = allyHull(kind) ? -part.base * 0.15 : part.base * 0.15
    p.beginPath()
    for (const [i, vertex] of part.loop.entries()) {
      if (i === 0) p.moveTo(vertex[0], vertex[1] + lift)
      else p.lineTo(vertex[0], vertex[1] + lift)
    }
    p.closePath()
    if (part.height > 2) {
      p.lineWidth = 2
      p.strokeStyle = '#192e3b'
      p.stroke()
    }
    p.fillStyle = part.color
    p.fill()
    if (hit) {
      p.fillStyle = '#ffe5b861'
      p.fill()
    }
  }
  spriteCache.set(key, canvas)
  return canvas
}

function paintHull(p: Pen, kind: Aircraft, x: number, y: number, bank: number, hit: boolean) {
  const sprite = hullSprite(kind, hit)
  const size = sprite.width / 2
  p.save()
  p.translate(x, y)
  silhouette(p, kind, bank)
  p.drawImage(sprite, -size / 2, -size / 2, size, size)
  p.restore()
}

function engineGlow(p: Pen, x: number, y: number, w: number, h: number, player: boolean) {
  p.fillStyle = player ? '#77ebd575' : '#eeaa8070'
  p.beginPath()
  p.moveTo(x - w, y)
  p.lineTo(x + w, y)
  p.lineTo(x + w * 0.6, y + h * 0.67)
  p.lineTo(x, y + h)
  p.lineTo(x - w * 0.6, y + h * 0.67)
  p.fill()
  p.fillStyle = player ? '#d8fff2' : '#ffe2a5'
  p.fillRect(x - w * 0.55, Math.min(y, y + h * 0.48), w * 1.1, Math.abs(h * 0.48))
}

function airShadow(p: Pen, x: number, y: number, r: number) {
  p.fillStyle = '#13233b4a'
  p.beginPath()
  p.ellipse(x + 7, y + 17, r * 0.96, r * 0.4, -0.12, 0, Math.PI * 2)
  p.fill()
}

function launchDeck(p: Pen, state: FlightState) {
  const top = 491 + state.elapsed * 74
  if (top > FLIGHT_HEIGHT) return
  p.save()
  p.translate(FLIGHT_WIDTH / 2, top)
  p.fillStyle = '#142b4090'
  p.beginPath()
  p.moveTo(-62, 1)
  p.lineTo(41, 1)
  p.lineTo(64, 26)
  p.lineTo(63, 173)
  p.lineTo(-64, 176)
  p.fill()
  p.fillStyle = '#56686c'
  p.beginPath()
  p.moveTo(-55, 0)
  p.lineTo(37, 0)
  p.lineTo(57, 23)
  p.lineTo(57, 170)
  p.lineTo(-56, 170)
  p.lineTo(-61, 17)
  p.fill()
  p.strokeStyle = '#bec1a4'
  p.lineWidth = 2
  p.beginPath()
  p.moveTo(-46, 131)
  p.lineTo(-46, 12)
  p.lineTo(30, 12)
  p.lineTo(46, 28)
  p.lineTo(46, 138)
  p.stroke()
  p.fillStyle = '#aeb9a3'
  for (let y = 20; y < 145; y += 17) p.fillRect(-1, y, 2, 8)
  for (const side of [-1, 1]) {
    for (let y = 32; y <= 152; y += 21) {
      p.fillStyle = '#b8d7b4'
      p.fillRect(side * 49, y, 3, 5)
    }
    p.fillStyle = '#394f59'
    p.fillRect(side < 0 ? -42 : 20, 29, 22, 3)
  }
  p.restore()
}

function paintDefenseRadar(p: Pen, state: FlightState, quiet: boolean) {
  if (!state.config.airDefense) return
  const strike = state.airstrike
  const warning = strike && state.tick < strike.fireTick
  // The ground radar sits at the edge of the sector. Only the marked disc deals damage.
  const x = 14,
    y = 76
  p.save()
  p.fillStyle = '#344459'
  p.fillRect(x - 9, y + 3, 19, 8)
  p.fillStyle = '#91a0aa'
  p.fillRect(x - 3, y - 2, 5, 7)
  p.strokeStyle = strike ? '#f6ad85' : '#93a3ae'
  p.lineWidth = 2.5
  p.beginPath()
  p.arc(x - 1, y - 8, 8, 0.35, 2.75)
  p.moveTo(x - 4, y - 1)
  p.lineTo(x + 4, y - 10)
  p.stroke()
  p.fillStyle = strike ? '#ff9c7d' : '#b5a3a2'
  p.fillRect(x + 3, y - 12, 3, 3)
  if (!strike) {
    p.restore()
    return
  }
  if (warning) {
    p.strokeStyle = '#ffb88e82'
    p.lineWidth = 1
    p.setLineDash([3, 7])
    p.beginPath()
    p.moveTo(x + 5, y - 10)
    p.lineTo(strike.x, strike.y)
    p.stroke()
  }
  p.translate(strike.x, strike.y)
  p.setLineDash(warning ? [8, 4] : [])
  p.strokeStyle = warning ? '#ffbb85' : '#ff927f'
  p.fillStyle = warning ? '#e079641a' : '#ff595a40'
  p.lineWidth = warning ? 2 : 3
  p.beginPath()
  p.arc(0, 0, strike.radius, 0, Math.PI * 2)
  p.fill()
  p.stroke()
  p.clip()
  p.setLineDash([])
  if (warning) {
    const seconds = ((strike.fireTick - state.tick) * FLIGHT_STEP_MS) / 1000
    const gap = quiet ? 9 : 5 + Math.min(1, seconds) * strike.radius * 0.52
    p.lineWidth = 2
    for (let i = 0; i < 4; i++) {
      p.rotate(Math.PI / 2)
      p.beginPath()
      p.moveTo(gap, 0)
      p.lineTo(gap + 8, 0)
      p.stroke()
    }
  } else {
    p.strokeStyle = '#ffd2a153'
    p.lineWidth = 2
    for (let i = -2 * strike.radius; i <= strike.radius * 2; i += 12) {
      p.beginPath()
      p.moveTo(i, strike.radius)
      p.lineTo(i + strike.radius, -strike.radius)
      p.stroke()
    }
    if (!quiet) {
      const cycle = ((state.tick - strike.fireTick) % 20) / 20
      p.strokeStyle = '#ffd6a5ab'
      p.beginPath()
      p.arc(0, 0, 3 + cycle * (strike.radius - 3), 0, Math.PI * 2)
      p.stroke()
    }
  }
  p.restore()
}

export function paintFlightFloor(
  p: Pen,
  frame: FlightFrame,
  tile: HTMLCanvasElement,
  state: FlightState,
  quiet: boolean,
) {
  local(p, frame)
  const arcade = state.config.variant === 'plane-fight-arcade'
  const xmin = -frame.x / frame.scale,
    ymin = -frame.y / frame.scale
  drawFlightBackdrop(
    p,
    tile,
    arcade ? 'orbit' : state.config.setting,
    state.elapsed,
    quiet,
    xmin,
    ymin,
    FLIGHT_WIDTH - xmin,
    FLIGHT_HEIGHT - ymin,
  )
  if (!arcade) launchDeck(p, state)
  p.fillStyle = '#0e2035b8'
  if (xmin < 0) {
    p.fillRect(xmin - 1, ymin - 1, -xmin + 1, FLIGHT_HEIGHT - 2 * ymin + 2)
    p.fillRect(FLIGHT_WIDTH, ymin - 1, -xmin + 1, FLIGHT_HEIGHT - 2 * ymin + 2)
    p.fillStyle = '#a3cfbf52'
    p.fillRect(-1, 0, 1, FLIGHT_HEIGHT)
    p.fillRect(FLIGHT_WIDTH, 0, 1, FLIGHT_HEIGHT)
  } else if (ymin < 0) {
    p.fillRect(-1, ymin - 1, FLIGHT_WIDTH + 2, -ymin + 1)
    p.fillRect(-1, FLIGHT_HEIGHT, FLIGHT_WIDTH + 2, -ymin + 1)
  }
  p.save()
  p.beginPath()
  p.rect(0, 0, FLIGHT_WIDTH, FLIGHT_HEIGHT)
  p.clip()
  if (arcade && !quiet) {
    // Near stars pass faster than the distant planet and remain dim below the projectiles.
    p.fillStyle = '#8999c23c'
    for (let i = 0; i < 23; i++) {
      const x = (i * 157 + 31) % FLIGHT_WIDTH
      const y = (i * 263 + state.elapsed * 113) % (FLIGHT_HEIGHT + 10)
      p.fillRect(x, y - 8, 1, 3 + (i % 5))
    }
  }
  paintDefenseRadar(p, state, quiet)
  const flame = quiet ? 1 : 0.83 + 0.17 * Math.cos(state.tick * 1.2)
  for (const enemy of state.enemies) {
    airShadow(p, enemy.x, enemy.y, enemy.radius)
    const spacing = enemy.radius > 35 ? enemy.radius * 0.53 : enemy.radius > 19 ? 10 : 4
    for (const side of [-1, 1])
      engineGlow(p, enemy.x + spacing * side, enemy.y - enemy.radius * 0.62, 2, -8 * flame, false)
  }
  const ship = state.player
  airShadow(p, ship.x, ship.y, 19)
  if (!quiet && state.tick && ship.hp > 0) {
    const length = (state.loadout.overdriveUntil > state.tick ? 56 : 36) * flame
    p.save()
    p.transform(1, 0, -ship.bank * .28, 1, ship.x - ship.bank * 2, ship.y + 15)
    const plume = p.createLinearGradient(0, 0, 0, length)
    plume.addColorStop(0, '#dbfff5')
    plume.addColorStop(.38, '#53ffe8aa')
    plume.addColorStop(1, '#02b9fc00')
    p.fillStyle = plume
    p.beginPath()
    p.moveTo(-4, 0)
    p.lineTo(0, length)
    p.lineTo(4, 0)
    p.fill()
    p.restore()
  }
  if (state.loadout.overdriveUntil > state.tick) {
    engineGlow(p, ship.x, ship.y + 15, 5, 28 * flame, true)
    for (const side of [-1, 1]) {
      const x = ship.x + side * 12
      p.strokeStyle = '#f9d578'
      p.lineWidth = 2
      p.beginPath()
      p.moveTo(x - 3, ship.y + 21)
      p.lineTo(x, ship.y + 17)
      p.lineTo(x + 3, ship.y + 21)
      p.stroke()
    }
  }
  for (const escort of flightWingmen(state)) {
    airShadow(p, escort.x, escort.y, 10)
    engineGlow(p, escort.x, escort.y + 7, 2, 10 * flame, true)
  }
  for (const side of [-1, 1]) engineGlow(p, ship.x + 10 * side, ship.y + 14, 2.4, 10 * flame, true)
  engineGlow(p, ship.x, ship.y + 15, 3.4, 17 * flame, true)
  p.restore()
}

function pickup(p: Pen, x: number, y: number, kind: FlightState['pickups'][number]['kind']) {
  p.save()
  p.translate(x, y)
  p.lineWidth = 1.8
  const color = {
    core: '#ffd57f',
    repair: '#a9ffc4',
    power: '#9cedff',
    bomb: '#ffbc7b',
    shield: '#97e4ff',
    overdrive: '#f5db77',
  }[kind]
  p.fillStyle = '#263445'
  p.strokeStyle = color
  p.beginPath()
  if (kind === 'core') {
    p.moveTo(0, -8)
    p.lineTo(7, -2)
    p.lineTo(7, 2)
    p.lineTo(0, 8)
    p.lineTo(-7, 2)
    p.lineTo(-7, -2)
    p.closePath()
  } else if (kind === 'bomb') {
    p.roundRect(-9, -9, 18, 18, 4)
  } else p.rect(-8, -8, 16, 16)
  p.fill()
  p.stroke()
  p.fillStyle = color
  if (kind === 'core') {
    p.beginPath()
    p.moveTo(0, -4)
    p.lineTo(4, 0)
    p.lineTo(0, 4)
    p.lineTo(-4, 0)
    p.closePath()
    p.fill()
  } else if (kind === 'repair') {
    p.fillRect(-2, -5, 4, 10)
    p.fillRect(-5, -2, 10, 4)
  } else if (kind === 'bomb') {
    // A pixel B distinguishes the bomb magazine even at small touch-screen scales.
    p.fillRect(-4, -5, 2, 10)
    for (const y of [-5, -1, 3]) p.fillRect(-2, y, 5, 2)
    p.fillRect(3, -4, 2, 3)
    p.fillRect(3, 1, 2, 3)
  } else if (kind === 'shield') {
    p.beginPath()
    p.moveTo(0, -5)
    p.lineTo(5, -3)
    p.lineTo(4, 2)
    p.lineTo(0, 6)
    p.lineTo(-4, 2)
    p.lineTo(-5, -3)
    p.closePath()
    p.stroke()
  } else if (kind === 'overdrive') {
    p.beginPath()
    p.moveTo(1, -6)
    p.lineTo(-5, 1)
    p.lineTo(-1, 1)
    p.lineTo(-2, 6)
    p.lineTo(5, -1)
    p.lineTo(1, -1)
    p.closePath()
    p.fill()
  } else {
    for (const y of [-3, 1]) {
      p.beginPath()
      p.moveTo(-4, y + 2)
      p.lineTo(0, y - 1)
      p.lineTo(4, y + 2)
      p.stroke()
    }
  }
  p.restore()
}

export function paintFlightShopIcon(p: Pen, id: FlightShopItemId) {
  p.save()
  p.translate(24, 24)
  if (id === 'wingman') {
    p.scale(1.45, 1.45)
    paintHull(p, 'wingman', 0, 0, 0, false)
  } else if (id === 'missiles' || id === 'missilePower' || id === 'missileRate') {
    if (id === 'missilePower') {
      p.strokeStyle = '#ef9b66'
      p.lineWidth = 2.5
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3
        p.beginPath()
        p.moveTo(7 + Math.cos(a) * 5, -9 + Math.sin(a) * 5)
        p.lineTo(7 + Math.cos(a) * 10, -9 + Math.sin(a) * 10)
        p.stroke()
      }
    }
    p.rotate(0.42)
    if (id === 'missileRate') {
      p.translate(-6, -2)
      p.scale(1.22, 1.22)
      paintMissile(p)
      p.translate(10, 3)
    } else {
      p.scale(1.65, 1.65)
    }
    paintMissile(p)
  } else if (id === 'speed') {
    p.rotate(.42)
    p.fillStyle = '#85abb9'
    p.fillRect(-8, -11, 16, 18)
    p.fillStyle = '#cadbd7'
    p.fillRect(-5, -14, 10, 4)
    p.fillStyle = '#42637b'
    p.fillRect(-5, -7, 10, 9)
    p.fillStyle = '#75d8d3'
    p.fillRect(-6, 7, 3, 8)
    p.fillRect(-1, 7, 3, 13)
    p.fillRect(4, 7, 3, 8)
  } else if (id === 'magnet') {
    p.rotate(-.35)
    p.strokeStyle = '#db838a'
    p.lineWidth = 7
    p.beginPath()
    p.moveTo(-9, -12)
    p.lineTo(-9, 4)
    p.arc(0, 4, 9, Math.PI, 0, true)
    p.lineTo(9, -12)
    p.stroke()
    p.fillStyle = '#d0e6df'
    p.fillRect(-12.5, -13, 7, 5)
    p.fillRect(5.5, -13, 7, 5)
  } else if (id === 'cannonRate') {
    p.rotate(.4)
    for (const x of [-6, 6]) {
      p.fillStyle = '#94b3ba'
      p.fillRect(x - 3, -3, 6, 14)
      p.fillStyle = '#5e8190'
      p.fillRect(x - 4, 8, 8, 5)
      p.fillStyle = '#9dedca'
      p.fillRect(x - 1.5, -15, 3, 8)
    }
  } else if (id === 'shieldCapacity') {
    p.lineWidth = 2
    for (const offset of [4, 0, -4]) {
      p.fillStyle = '#294d69'
      p.strokeStyle = offset < 0 ? '#b1f0ff' : '#68a6bd'
      p.beginPath()
      p.moveTo(0, -11 + offset)
      p.lineTo(11, -7 + offset)
      p.lineTo(9, 3 + offset)
      p.lineTo(0, 12 + offset)
      p.lineTo(-9, 3 + offset)
      p.lineTo(-11, -7 + offset)
      p.closePath()
      p.fill()
      p.stroke()
    }
  } else {
    p.scale(1.65, 1.65)
    pickup(p, 0, 0, id)
  }
  p.restore()
}

function paintCharge(p: Pen, enemy: FlightEnemy, mothership: boolean, charge: number) {
  const { kind, radius, x, y } = enemy
  if (kind === 'warden') {
    p.strokeStyle = '#ffc2e3'
    p.lineWidth = 1.6
    const beads = enemy.hp <= enemy.maxHp / 2 ? 16 : 12
    const rotor = enemy.volleys * 0.21
    for (let i = 0; i < beads; i++) {
      const a = rotor + (i * Math.PI * 2) / beads
      const inner = 10 + 5 * (1 - charge)
      p.beginPath()
      p.moveTo(x + Math.sin(a) * inner, y + Math.cos(a) * inner)
      p.lineTo(x + Math.sin(a) * (inner + 4), y + Math.cos(a) * (inner + 4))
      p.stroke()
    }
    return
  }
  const spacing =
    kind === 'dreadnought'
      ? radius * 0.82
      : kind === 'interceptor'
        ? radius * 0.55
        : mothership && enemy.volleys % 2 === 1
          ? radius * 0.72
          : 0
  const muzzleY = y + radius * (kind === 'dreadnought' ? 0.55 : 0.65)
  p.strokeStyle = '#fdbc7c'
  p.lineWidth = 1.5
  for (let i = 0; i < (spacing ? 2 : 1); i++) {
    const muzzleX = x + (i === 0 ? -spacing : spacing)
    p.beginPath()
    p.arc(muzzleX, muzzleY, 4 + 5 * (1 - charge), 0, Math.PI * 2)
    p.stroke()
    p.fillStyle = '#ffe0a8'
    p.fillRect(muzzleX - 1.5, muzzleY - 1.5, 3, 3)
  }
}

export function paintFlightObjects(
  p: Pen,
  frame: FlightFrame,
  state: FlightState,
  spatial: boolean,
  quiet: boolean,
) {
  p.setTransform(1, 0, 0, 1, 0, 0)
  p.clearRect(0, 0, p.canvas.width, p.canvas.height)
  local(p, frame)
  p.save()
  p.beginPath()
  p.rect(0, 0, FLIGHT_WIDTH, FLIGHT_HEIGHT)
  p.clip()
  const arcade = state.config.variant === 'plane-fight-arcade'
  if (!quiet) {
    if (!spatial) {
      for (const shot of state.shots) if (shot.kind === 'missile') paintMissileWake(p, shot, state.tick)
    }
    for (const event of state.effects) {
      if (event.kind === 'burst' || (!spatial && event.kind === 'impact')) paintFlightImpact(p, event)
    }
  }
  for (const cell of state.pickups) pickup(p, cell.x, cell.y, cell.kind)
  for (const enemy of state.enemies) {
    const mothership = arcade && enemy.kind === 'commander'
    if (!spatial)
      paintHull(
        p,
        mothership ? 'mothership' : enemy.kind,
        enemy.x,
        enemy.y,
        enemy.bank,
        !quiet && state.tick - enemy.hitAt < 2,
      )
    const charge = 1 - ((enemy.fireAt - state.tick) * FLIGHT_STEP_MS) / 550
    if (charge >= 0 && charge <= 1 && enemy.y > 0 && enemy.y < FLIGHT_HEIGHT - 52) {
      paintCharge(p, enemy, mothership, charge)
    }
    if ((enemy.kind === 'gunship' || enemy.kind === 'bomber') && enemy.hp < enemy.maxHp) {
      const width = enemy.radius * 1.8
      p.fillStyle = '#252e40'
      p.fillRect(enemy.x - width / 2 - 1, enemy.y - enemy.radius - 4, width + 2, 4)
      p.fillStyle = '#f4a384'
      p.fillRect(enemy.x - width / 2, enemy.y - enemy.radius - 3, (width * enemy.hp) / enemy.maxHp, 2)
    }
  }
  const ship = state.player
  if (!spatial) {
    for (const escort of flightWingmen(state)) paintHull(p, 'wingman', escort.x, escort.y, ship.bank, false)
    paintHull(p, arcade ? 'arcade-sprout' : 'sprout', ship.x, ship.y, ship.bank, false)
  }
  if (state.loadout.shield) {
    p.fillStyle = '#7fe9ff13'
    p.strokeStyle = '#a6eeff'
    p.lineWidth = 1.6
    p.beginPath()
    for (let side = 0; side < 6; side++) {
      const a = (side * Math.PI) / 3 - Math.PI / 2
      const x = ship.x + Math.cos(a) * 29,
        y = ship.y + Math.sin(a) * 31
      if (side === 0) p.moveTo(x, y)
      else p.lineTo(x, y)
    }
    p.closePath()
    p.fill()
    p.stroke()
  }
  if (ship.invulnerableUntil > state.tick) {
    p.strokeStyle = '#a8f7eb'
    p.lineWidth = 1.8
    p.beginPath()
    p.ellipse(ship.x, ship.y, 26, 29, 0, 0, Math.PI * 2)
    p.stroke()
  } else if (
    state.shots.some((shot) => shot.owner === 'enemy' && Math.hypot(shot.x - ship.x, shot.y - ship.y) < 80)
  ) {
    // The wings may graze a projectile safely. Mark the vulnerable cockpit during close dodges.
    p.strokeStyle = '#ddffbe'
    p.lineWidth = 1.4
    for (let corner = 0; corner < 4; corner++) {
      p.beginPath()
      const start = (corner * Math.PI) / 2 + 0.45
      p.arc(ship.x, ship.y, FLIGHT_HULL_RADIUS, start, start + 0.64)
      p.stroke()
    }
  }
  p.lineCap = 'round'
  for (const shot of state.shots) paintFlightShot(p, shot, arcade, state.tick, quiet)
  p.lineCap = 'butt'
  for (const effect of state.effects) {
    if (effect.kind === 'impact' || (!quiet && effect.kind === 'burst')) continue
    if (effect.kind === 'shield') {
      // Separate arcs break away on impact; reduced motion keeps them on the hull.
      const t = Math.min(1, effect.age / 0.4)
      p.strokeStyle = '#b8f4ff'
      p.lineWidth = 2.5
      p.globalAlpha = 1 - t
      for (let side = 0; side < 6; side++) {
        const a = (side * Math.PI) / 3
        p.beginPath()
        p.arc(effect.x, effect.y, quiet ? 29 : 29 + 17 * t, a, a + 0.72)
        p.stroke()
      }
      p.globalAlpha = 1
    } else if (effect.kind === 'bomb') {
      const t = Math.min(1, effect.age / 0.55)
      p.globalAlpha = 1 - t
      p.strokeStyle = '#ffd394'
      if (quiet) {
        p.lineWidth = 2
        p.strokeRect(3, 3, FLIGHT_WIDTH - 6, FLIGHT_HEIGHT - 6)
      } else {
        const reach = Math.hypot(
          Math.max(effect.x, FLIGHT_WIDTH - effect.x),
          Math.max(effect.y, FLIGHT_HEIGHT - effect.y),
        )
        for (const lag of [0, 0.075]) {
          const fraction = Math.max(0, Math.min(1, (t - lag) * 1.6))
          p.lineWidth = lag ? 2 : 5
          p.beginPath()
          p.arc(effect.x, effect.y, 8 + reach * fraction, 0, Math.PI * 2)
          p.stroke()
        }
      }
      p.globalAlpha = 1
    } else if (effect.kind === 'pulse') {
      const t = Math.min(1, effect.age / 0.55),
        rad = quiet ? FLIGHT_PULSE_RADIUS : Math.max(6, FLIGHT_PULSE_RADIUS * Math.min(1, t * 2.9))
      p.globalAlpha = Math.max(0, 1 - t)
      p.strokeStyle = '#9df2ff'
      p.lineWidth = quiet ? 1 : 3
      p.beginPath()
      p.arc(effect.x, effect.y, rad, 0, Math.PI * 2)
      p.stroke()
      if (!quiet) {
        p.lineWidth = 1.5
        p.strokeStyle = '#73e4ff'
        for (let i = 0; i < 8; i++) {
          const start = i * Math.PI / 4 + t * .45
          p.beginPath()
          p.arc(effect.x, effect.y, rad * .86, start, start + .53)
          p.stroke()
        }
      }
      p.globalAlpha = 1
    } else {
      const t = effect.age / 0.4,
        burst = effect.kind === 'burst',
        collect = effect.kind === 'collect'
      p.globalAlpha = Math.max(0, 1 - t)
      p.strokeStyle = collect ? '#dfffa2' : '#ffc986'
      p.lineWidth = 1.5
      p.beginPath()
      p.arc(effect.x, effect.y, quiet ? 7 : 4 + t * (burst ? 24 : 11), 0, Math.PI * 2)
      p.stroke()
      p.globalAlpha = 1
      drawPixelEffect(p, burst ? 'impact' : collect ? 'pickup' : 'spark', t, effect.x, effect.y, burst ? 46 : 28)
    }
  }
  p.restore()
}
