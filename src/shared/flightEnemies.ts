import type { Position } from './types'
import type { FlightEnemy, FlightShot, FlightState } from './flight'
import { FLIGHT_WIDTH, FLIGHT_HZ } from './flightConstants'

export type FlightEnemyKind = 'scout' | 'striker' | 'gunship' | 'commander' | 'interceptor' | 'bomber' | 'warden' | 'dreadnought'
export function isFlightBoss(kind: FlightEnemyKind) {
  return kind === 'commander' || kind === 'warden' || kind === 'dreadnought'
}
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
export const specs = {
  scout:     { hp: 2, radius: 14, speed: 75, reload: 69, points: 100 },
  striker:   { hp: 3, radius: 16, speed: 90, reload: 65, points: 160 },
  gunship:   { hp: 6, radius: 22, speed: 48, reload: 80, points: 300 },
  commander: { hp: 112, radius: 41, speed: 76, reload: 51, points: 1500 },
  interceptor: { hp: 4, radius: 16, speed: 94, reload: 66, points: 220 },
  bomber: { hp: 10, radius: 24, speed: 43, reload: 112, points: 390 },
  warden: { hp: 154, radius: 43, speed: 60, reload: 55, points: 1750 },
  dreadnought: { hp: 225, radius: 49, speed: 53, reload: 39, points: 2600 },
}

export function addShot(state: FlightState, owner: FlightShot['owner'], x: number, y: number, angle: number, speed: number, radius: number) {
  const shot: FlightShot = { id: state.nextId++, owner, x, y, vx: Math.sin(angle) * speed, vy: Math.cos(angle) * speed, radius }
  state.shots.push(shot)
  return shot
}

export function enemyPosition(enemy: FlightEnemy, tick: number): Position {
  const seconds = (tick - enemy.born) / FLIGHT_HZ
  const y = enemy.originY + specs[enemy.kind].speed * seconds
  if (enemy.kind === 'commander') {
    const entryPhase = Math.asin(clamp((enemy.originX - FLIGHT_WIDTH / 2) / 155, -1, 1))
    return { x: FLIGHT_WIDTH / 2 + Math.sin(entryPhase + seconds * .63) * 155, y: Math.min(y, 105 + Math.sin(seconds * .8) * 12) }
  }
  if (enemy.kind === 'warden' || enemy.kind === 'dreadnought') {
    const guarding = enemy.kind === 'warden'
    const width = guarding ? 105 : 147
    const entry = Math.asin(clamp((enemy.originX - FLIGHT_WIDTH / 2) / width, -1, 1))
    return { x: FLIGHT_WIDTH / 2 + Math.sin(entry + seconds * (guarding ? .58 : .38)) * width,
      y: Math.min(y, guarding ? 145 + Math.sin(seconds * 1.16) * 24 : 98 + Math.sin(seconds * .4) * 12) }
  }
  let drift = 0
  if (enemy.formation === 'sweep') drift = Math.sin(seconds * 1.22) * (enemy.kind === 'striker' ? 92 : 66)
  if (enemy.formation === 'pincer') drift = enemy.flank * (Math.cos(seconds * .9) - 1) * 51
  if (enemy.formation === 'vee') drift = Math.sin(seconds * .76) * 22
  if (enemy.kind === 'interceptor') {
    const inward = enemy.originX < FLIGHT_WIDTH / 2 ? 1 : -1
    drift = drift * .25 + inward * (1 - Math.cos(seconds * 1.4)) * 72
  }
  if (enemy.kind === 'bomber') drift = drift * .4 + Math.sin(seconds * .65 + enemy.flank) * 16
  return { x: clamp(enemy.originX + drift, enemy.radius, FLIGHT_WIDTH - enemy.radius), y }
}

function mothershipVolley(state: FlightState, enemy: FlightEnemy, muzzleY: number, speed: number) {
  if (enemy.volleys % 2 === 0) {
    // Alternate the safe lanes in the sweeping curtain; keep the gaps wide enough to cross.
    const offset = enemy.volleys % 4 === 0 ? -.09 : .09
    for (let lane = -3; lane <= 3; lane++) addShot(state, 'enemy', enemy.x, muzzleY, lane * .34 + offset, speed, 5.5)
    return
  }
  for (const side of [-1, 1]) {
    const x = enemy.x + side * enemy.radius * .72
    const aimed = Math.atan2(state.player.x - x, state.player.y - muzzleY)
    for (const angle of [aimed - .29, aimed, aimed + .29]) addShot(state, 'enemy', x, muzzleY, angle, speed, 5.5)
  }
}

export function enemyFire(state: FlightState, enemy: FlightEnemy) {
  const aimed = Math.atan2(state.player.x - enemy.x, state.player.y - enemy.y)
  const furious = isFlightBoss(enemy.kind) && enemy.hp <= enemy.maxHp / 2
  const muzzleY = enemy.y + enemy.radius * .65
  const speed = furious ? 231 : 192
  if (enemy.kind === 'commander' && state.config.variant === 'plane-fight-arcade') {
    mothershipVolley(state, enemy, muzzleY, speed)
  } else {
    const fire = (x: number, y: number, angle: number, velocity: number, radius: number) => {
      const shot = addShot(state, 'enemy', x, y, angle, velocity, radius)
      shot.sourceKind = enemy.kind
      return shot
    }
    const noseVolley = (angles: number[]) => {
      for (const angle of angles) addShot(state, 'enemy', enemy.x, muzzleY, angle, speed, enemy.kind === 'commander' ? 5.5 : 4.5)
    }
    switch (enemy.kind) {
      case 'scout': noseVolley([0]); break
      case 'striker': noseVolley([aimed]); break
      case 'gunship': noseVolley([-.35, 0, .35]); break
      case 'commander':
        noseVolley(enemy.volleys % 2 === 0
          ? [aimed - .74, aimed - .37, aimed, aimed + .37, aimed + .74] : [aimed - .18, aimed, aimed + .18])
        break
      case 'interceptor':
        for (const side of [-1, 1]) fire(enemy.x + side * enemy.radius * .55, muzzleY, aimed + side * .075, 221, 4)
        break
      case 'bomber': {
        const mine = fire(enemy.x, muzzleY, 0, 75, 8.5)
        mine.detonateAt = state.tick + 41
        break
      }
      case 'warden': {
        const beads = furious ? 16 : 12
        const rotation = enemy.volleys * .21
        for (let i = 0; i < beads; i++) fire(enemy.x, enemy.y, rotation + i * Math.PI * 2 / beads, speed * .78, 5)
        break
      }
      case 'dreadnought': {
        const sweep = [-.34, -.08, .18, .43, .18, -.08][enemy.volleys % 6]
        for (const side of [-1, 1]) {
          const x = enemy.x + side * enemy.radius * .82
          for (const spread of [-.2, 0, .2]) fire(x, enemy.y + enemy.radius * .55, side * sweep + spread, speed, 5.5)
        }
        break
      }
    }
  }
  enemy.volleys++
  enemy.fireAt = state.tick + (furious ? Math.floor(specs[enemy.kind].reload * 2 / 3) : specs[enemy.kind].reload)
}
