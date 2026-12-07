import { TOWER_BURST_RADIUS, TOWER_SLOW_TURNS, towerDamage, towerEnemyPosition, towerRange, towerRoutes, towerSpawnEnemy, towerSplashRadius, towerWaveSpawnsAt, type Tower, type TowerDefenseConfig, type TowerKind, type TowerShot, type TowerSoldier, type TowerState } from '../shared/towerDefense'
import type { Position } from '../shared/types'

type Pen = CanvasRenderingContext2D
type Enemy = TowerState['enemies'][number]
export const towerSurfaces = {
  freight: { tiles: ['#586c62', '#62796c'], light: '#ffd998', backdrop: '#4e554c' },
  cooling: { tiles: ['#466c72', '#537d80'], light: '#9de9ee', backdrop: '#213f4a' },
  night: { tiles: ['#474f6a', '#565f79'], light: '#c3b3ff', backdrop: '#41465e' },
} as const

export function robotShell(enemy: Enemy) {
  if (enemy.kind === 'armored') return '#a7adbb'
  if (enemy.kind === 'warded') return '#b090dd'
  if (enemy.kind === 'flier') return '#fbac69'
  if (enemy.maxHp >= 12) return '#c98d74'
  return enemy.speed >= 1.5 ? '#edb15f' : '#ec865f'
}

export type TowerFrame = {
  state: TowerState
  previous: TowerState
  selected: string | null | undefined
  amount: number
}

type RobotPicture = { enemy: Enemy; pos: Position; angle: number; scale: number; hit: boolean }
const impactTime = 1 / 1.7

export const towerLamps: Record<TowerKind, string> = {
  pulse: '#ffe18c', frost: '#a3faff', burst: '#ff9874', arc: '#c4aaff', prism: '#c6f889',
  barracks: '#96ffd0', flak: '#aff0ff', cannon: '#ffbb80', rune: '#ffb9ed',
}

function buildRoadNetwork(config: TowerDefenseConfig) {
  const tiles = new Map<string, Position>()
  const edges = new Map<string, { a: Position; b: Position; both: boolean }>()
  const entrances = new Map<string, { at: Position; next: Position; routes: number[] }>()
  const exits = new Map<string, { at: Position; routes: number[] }>()
  const key = (p: Position) => p.x + ',' + p.y
  for (const [route, path] of towerRoutes(config).entries()) {
    const first = path[0], last = path[path.length - 1]
    const entrance = entrances.get(key(first)) ?? { at: first, next: path[1], routes: [] }
    entrance.routes.push(route)
    entrances.set(key(first), entrance)
    const exit = exits.get(key(last)) ?? { at: last, routes: [] }
    exit.routes.push(route)
    exits.set(key(last), exit)
    for (let i = 0; i < path.length; i++) {
      const b = path[i], endKey = key(b)
      tiles.set(endKey, b)
      if (!i) continue
      const a = path[i - 1], startKey = key(a)
      const id = startKey < endKey ? startKey + '/' + endKey : endKey + '/' + startKey
      const existing = edges.get(id)
      if (!existing) edges.set(id, { a, b, both: false })
      else if (key(existing.a) === endKey) existing.both = true
    }
  }
  return {
    tiles: [...tiles.values()], edges: [...edges.values()],
    entrances: [...entrances].map(([id, entry]) => ({ ...entry, shared: exits.has(id) })),
    exits: [...exits].map(([id, exit]) => ({ ...exit, shared: entrances.has(id) })),
  }
}

const roadNetworks = new WeakMap<TowerDefenseConfig, ReturnType<typeof buildRoadNetwork>>()
export function towerRoadNetwork(config: TowerDefenseConfig) {
  let network = roadNetworks.get(config)
  if (!network) {
    network = buildRoadNetwork(config)
    roadNetworks.set(config, network)
  }
  return network
}

// Both views use the same launch and impact times, including each hop of one discharge.
export function towerVolley(shots: TowerShot[], towers: Tower[] = []) {
  let lastPad = '', hop = 0
  return shots.map(shot => {
    hop = shot.pad === lastPad ? hop + 1 : 0
    lastPad = shot.pad
    let launch = 0, impact = impactTime
    const source = towers.find(tower => tower.pad === shot.pad)
    const splash = source ? towerSplashRadius(source) : shot.kind === 'burst' ? TOWER_BURST_RADIUS : 0
    if (shot.kind === 'arc') {
      launch = .06 + .48 * (1 - .7 ** hop)
      impact = launch + .15
    } else if (splash) {
      impact = .46
      if (shot.from) {
        launch = impact
        impact += Math.min(.42, .42 * Math.hypot(shot.from.x - shot.at.x, shot.from.y - shot.at.y) / splash)
      }
    } else if (shot.kind === 'prism') {
      launch = .2
      impact = .35
    } else if (shot.kind === 'barracks') {
      launch = .89
      impact = .94
    } else if (shot.kind === 'rune') {
      launch = .12
      impact = .44
    }
    return { shot, launch, impact, splash }
  })
}

type Volley = ReturnType<typeof towerVolley>
type TowerBurst = {
  effect: 'lock' | 'spark' | 'pickup' | 'impact' | 'frost'
  at: Position
  height: number
  start: number
}

export function towerTurnBursts(config: TowerDefenseConfig, previous: TowerState, state: TowerState): TowerBurst[] {
  if (previous.status !== 'playing' || state.turn !== previous.turn + 1) return []
  const bursts: TowerBurst[] = []
  for (const pad of config.pads) {
    const before = previous.towers.find(tower => tower.pad === pad.id)
    const after = state.towers.find(tower => tower.pad === pad.id)
    if (!before && after) bursts.push({ effect: 'lock', at: pad, height: .42, start: 0 })
    else if (before && !after) bursts.push({ effect: 'pickup', at: pad, height: .32, start: 0 })
    else if (before && after && (after.level > before.level || (after.branchLevel ?? 0) > (before.branchLevel ?? 0))) {
      bursts.push({ effect: 'spark', at: pad, height: .72, start: 0 })
    }
  }
  // The projectiles already show every shot. Accent up to two different impact sites per volley.
  const targets = new Set<string>()
  for (const { shot, impact } of towerVolley(state.shots, state.towers).sort((a, b) => a.impact - b.impact)) {
    const site = shot.at.x + ',' + shot.at.y
    if (targets.has(site)) continue
    targets.add(site)
    const effect = shot.kind === 'frost' ? 'frost' :
      shot.kind === 'arc' || shot.kind === 'prism' || shot.kind === 'rune' ? 'spark' : 'impact'
    bursts.push({ effect, at: shot.at, height: shot.airborne ? .94 : .36, start: impact })
    if (targets.size === 2) break
  }
  return bursts
}

type LightPoint = Position & { height: number }
type LightMark = { color: string; opacity: number } & (
  { kind: 'beam'; a: LightPoint; b: LightPoint; width: number } |
  { kind: 'orb' | 'ring'; at: LightPoint; radius: number }
)

export function towerFireEffects(config: TowerDefenseConfig, volley: Volley, amount: number): LightMark[] {
  const marks: LightMark[] = []
  if (amount >= 1) return marks
  for (const { shot, launch, impact, splash } of volley) {
    const origin = shot.from ?? config.pads.find(p => p.id === shot.pad)!
    const color = towerLamps[shot.kind]
    const height = shot.from ? .36 : shot.kind === 'arc' || shot.kind === 'prism' || shot.kind === 'rune' ? .91 : .6
    const targetHeight = shot.airborne ? .94 : .36
    const point = (s: number): LightPoint => ({ x: origin.x + (shot.at.x - origin.x) * s,
      y: origin.y + (shot.at.y - origin.y) * s, height: height + (targetHeight - height) * s })
    const target = point(1)
    if (shot.kind === 'prism' && amount < launch) {
      marks.push({ kind: 'orb', at: point(0), radius: .035 + .095 * amount / launch, opacity: .95, color })
    }
    if (amount < launch) continue
    const travel = impact > launch ? Math.min(1, (amount - launch) / (impact - launch)) : 1
    const after = Math.max(0, amount - impact)
    if (splash) {
      if (!shot.from && amount < impact) {
        const orb = point(travel)
        orb.height += .64 * Math.sin(travel * Math.PI)
        marks.push({ kind: 'orb', at: orb, radius: .13, color, opacity: 1 })
      } else if (!shot.from) {
        const radius = Math.min(1, after / .42) * splash
        const at = { ...target, height: .12 }
        for (const part of [1, .78]) marks.push({ kind: 'ring', at, radius: Math.max(.025, radius * part),
          opacity: Math.min(1, (1 - amount) * 4) * part, color: part === 1 ? color : '#ffe4be' })
      }
    } else if (shot.kind === 'arc') {
      const knots = 5, dx = target.x - origin.x, dy = target.y - origin.y
      const length = Math.hypot(dx, dy)
      const pulse = Math.max(0, 1 - after / .29)
      if (pulse > 0 && length > 0) {
        let a = point(0)
        for (let k = 1; k <= knots; k++) {
          const b = point(k / knots)
          const zig = k === knots ? 0 : ((k + shot.target) % 2 ? 1 : -1) * Math.min(.13, length * .095)
          b.x -= zig * dy / length
          b.y += zig * dx / length
          b.height += Math.abs(zig) * .45
          const fraction = Math.min(1, travel * knots - k + 1)
          if (fraction <= 0) break
          const end = { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction, height: a.height + (b.height - a.height) * fraction }
          marks.push({ kind: 'beam', a, b: end, width: .077, color, opacity: pulse })
          a = b
        }
      }
    } else if (shot.kind === 'barracks') {
      marks.push({ kind: 'ring', at: target, radius: .11 + .14 * travel, color, opacity: Math.max(0, 1 - after * 16) })
    } else if (shot.kind === 'rune') {
      const opacity = Math.max(0, 1 - after * 2.7)
      marks.push({ kind: 'orb', at: point(travel), radius: .095, color, opacity },
        { kind: 'ring', at: target, radius: .08 + .22 * travel, color, opacity })
    } else if (shot.kind === 'prism') {
      const opacity = Math.max(0, 1 - after / .35)
      if (opacity > 0 && travel > 0) {
        const a = point(0), b = point(travel)
        marks.push({ kind: 'beam', a, b, width: .15, color, opacity: opacity * .65 },
          { kind: 'beam', a, b, width: .046, color: '#ffffef', opacity })
      }
    } else {
      const tail = Math.min(1, Math.max(0, amount / impact - .38))
      const opacity = Math.min(1, (1 - amount) * 3)
      if (travel > tail) marks.push({ kind: 'beam', a: point(tail), b: point(travel), width: .098, color, opacity })
      marks.push({ kind: 'orb', at: point(travel), radius: .074, color: '#fff9dd', opacity })
    }
    if (amount >= impact && (!splash || shot.from)) {
      marks.push({ kind: 'ring', at: target, radius: .08 + after * .65, color, opacity: Math.max(0, 1 - after * 2.5) })
    }
  }
  return marks
}

export function towerEnemiesBeforeVolley(config: TowerDefenseConfig, previous: TowerState, state: TowerState) {
  const enemies = [...previous.enemies]
  if (state.spawned > previous.spawned) {
    let id = previous.spawned
    config.waves.forEach((wave, index) => {
      if (!towerWaveSpawnsAt(wave, state.turn)) return
      enemies.push(towerSpawnEnemy(wave, index, state.turn, ++id))
    })
  }
  return enemies
}

export function towerRobots(config: TowerDefenseConfig, frame: TowerFrame, volley: Volley): RobotPicture[] {
  const { state, previous, amount } = frame
  const paths = towerRoutes(config)
  function robot(enemy: Enemy, progress: number, scale: number, hit: boolean): RobotPicture {
    const path = paths[enemy.route ?? 0]
    const index = Math.min(path.length - 2, Math.floor(progress))
    const a = path[index], b = path[index + 1]
    return { enemy, pos: towerEnemyPosition(config, progress, enemy.route), angle: Math.atan2(b.x - a.x, b.y - a.y), scale, hit }
  }
  if (amount >= 1) return state.enemies.map(enemy => robot(enemy, enemy.progress, 1, false))
  const enemies = towerEnemiesBeforeVolley(config, previous, state)
  const afterTurn = new Map(state.enemies.map(enemy => [enemy.id, enemy]))
  const towers = new Map(state.towers.map(tower => [tower.pad, tower]))
  const hitsByRobot = new Map<number, Volley>()
  for (const hit of volley) {
    const hits = hitsByRobot.get(hit.shot.target)
    if (hits) hits.push(hit)
    else hitsByRobot.set(hit.shot.target, [hit])
  }
  return enemies.map(enemy => {
    let hp = enemy.hp, slow = enemy.slow, totalDamage = 0, lastImpact = 0, flash = false
    let contact: { progress: number; impact: number } | undefined
    const path = paths[enemy.route ?? 0]
    for (const { shot, impact } of hitsByRobot.get(enemy.id) ?? []) {
      const damage = shot.damage ?? towerDamage(towers.get(shot.pad)!)
      totalDamage += damage
      if (shot.kind === 'barracks') {
        contact = { progress: path.findIndex(at => at.x === shot.at.x && at.y === shot.at.y), impact }
      } else lastImpact = Math.max(lastImpact, impact)
      if (amount >= impact) {
        hp = Math.max(0, hp - damage)
        if (shot.kind === 'frost') slow = TOWER_SLOW_TURNS
        if (amount < impact + .16) flash = true
      }
    }
    const survivor = afterTurn.get(enemy.id)
    const move = Math.min(1, Math.max(0, (amount - lastImpact) / ((contact?.impact ?? 1) - lastImpact)))
    const shown = { ...enemy, hp, slow }
    if (contact) {
      const scale = survivor ? 1 : Math.min(1, (1 - amount) / (1 - contact.impact))
      return robot(shown, enemy.progress + (contact.progress - enemy.progress) * move, scale, flash)
    }
    if (!survivor && totalDamage >= enemy.hp) return robot(shown, enemy.progress, 1 - move, flash)
    const destination = survivor?.progress ?? paths[enemy.route ?? 0].length - 1
    return robot(shown, enemy.progress + (destination - enemy.progress) * move, survivor ? 1 : Math.min(1, (1 - move) * 3), flash)
  })
}

// Keep guards at a shared checkpoint individually visible as they deploy or fall.
export function towerSoldierPictures(config: TowerDefenseConfig, frame: TowerFrame) {
  const { previous, state, amount } = frame
  const guards = state.soldiers ?? []
  const oldGuards = previous.soldiers ?? []
  const removed = amount < 1 ? oldGuards.filter(old => !guards.some(g => g.pad === old.pad)
    && state.towers.some(tower => tower.pad === old.pad && tower.kind === 'barracks')) : []
  const slots = new Map<string, number>()
  return [...guards, ...removed].map(soldier => {
    const key = soldier.at.x + ',' + soldier.at.y
    const slot = slots.get(key) ?? 0
    slots.set(key, slot + 1)
    const angle = Math.PI * (.75 + .5 * slot)
    const x = soldier.at.x + .27 * Math.cos(angle), y = soldier.at.y + .27 * Math.sin(angle)
    const old = oldGuards.find(g => g.pad === soldier.pad)
    const site = config.pads.find(pad => pad.id === soldier.pad)!
    const deployed = old ? 1 : Math.min(1, amount / .46)
    const pos = { x: site.x + (x - site.x) * deployed, y: site.y + (y - site.y) * deployed }
    const scale = removed.includes(soldier) ? Math.min(1, (1 - amount) / .06) : 1
    return { soldier, pos, scale }
  })
}

export function flatBoard(config: TowerDefenseConfig, width: number, height: number) {
  const scale = Math.min(width / (config.width + .55), height / (config.height + .55))
  const x = (width - (config.width - 1) * scale) / 2
  const y = (height - (config.height - 1) * scale) / 2
  return { x, y, scale, project: (p: Position) => ({ x: x + p.x * scale, y: y + p.y * scale }) }
}

function rect(p: Pen, x: number, y: number, w: number, h: number, color: string, r = 0) {
  p.fillStyle = color
  p.beginPath()
  p.roundRect(x, y, w, h, r)
  p.fill()
}

function disc(p: Pen, x: number, y: number, radius: number, color: string) {
  p.beginPath()
  p.arc(x, y, radius, 0, Math.PI * 2)
  p.fillStyle = color
  p.fill()
}

function line(p: Pen, a: Position, b: Position, width: number, color: string) {
  p.strokeStyle = color
  p.lineWidth = width
  p.beginPath()
  p.moveTo(a.x, a.y)
  p.lineTo(b.x, b.y)
  p.stroke()
}

function towerHead(p: Pen, kind: TowerKind, angle: number, fire: number) {
  const light = towerLamps[kind]
  disc(p, 0, 0, .26, '#233b47')
  if (kind === 'burst') {
    // The ribbed resonator expands and settles when it launches a wave.
    for (let i = 0; i < 3; i++) {
      p.rotate(Math.PI * 2 / 3)
      rect(p, -.075, -.3, .15, .20, '#e8805c', .033)
    }
    const radius = .216 + fire * .034
    disc(p, 0, 0, radius, '#ffc7a0')
    disc(p, 0, 0, radius * .75, '#794b49')
    disc(p, 0, 0, radius * .53, '#ef8c62')
    disc(p, 0, 0, radius * .28, '#fff1c7')
  } else if (kind === 'arc') {
    p.rotate(-.25)
    rect(p, -.2, -.12, .40, .24, '#6a6090', .06)
    for (const x of [-.125, .125]) {
      rect(p, x - .033, -.23, .067, .31, '#ebdbff', .025)
      for (let i = 0; i < 3; i++) rect(p, x - .077, .043 - i * .069, .154, .038, '#a88ee6', .019)
      disc(p, x, -.235, .073 + fire * .017, light)
    }
  } else if (kind === 'prism') {
    p.rotate(.25)
    for (let i = 0; i < 3; i++) {
      p.rotate(Math.PI * 2 / 3)
      rect(p, -.048, -.318, .096, .17, '#d9ed8e', .026)
    }
    p.beginPath()
    p.moveTo(0, -.28)
    p.lineTo(.17, -.016)
    p.lineTo(0, .18)
    p.lineTo(-.17, -.016)
    p.closePath()
    p.fillStyle = light
    p.fill()
    p.beginPath()
    p.moveTo(0, -.28)
    p.lineTo(-.018, -.022)
    p.lineTo(0, .18)
    p.lineTo(-.17, -.016)
    p.closePath()
    p.fillStyle = '#5cbbaa'
    p.fill()
    disc(p, .039, -.048, .031 + fire * .031, '#ffffd7')
  } else if (kind === 'barracks') {
    rect(p, -.28, -.19, .56, .39, '#4c8b78', .045)
    rect(p, -.30, -.23, .60, .13, '#b3d79e', .035)
    rect(p, -.075, .012, .15, .195, '#213f47', .016)
    rect(p, -.18, -.08, .085, .065, light, .01)
    rect(p, .155, -.36, .023, .21, '#ebdfac')
    rect(p, .177, -.36, .14, .084, light)
  } else if (kind === 'cannon' || kind === 'flak') {
    p.rotate(angle)
    const cannon = kind === 'cannon'
    rect(p, -.21, -.18, .40, .36, cannon ? '#985c50' : '#588294', .08)
    for (const y of cannon ? [0] : [-.115, .115]) {
      const w = cannon ? .20 : .09
      const x = .265 - fire * .06
      rect(p, 0, y - w / 2, x + .11, w, '#2c4350', .026)
      rect(p, x, y - w * .65, .11, w * 1.3, light, .023)
    }
    disc(p, -.06, 0, .085, cannon ? '#e8956e' : '#9bdfec')
  } else if (kind === 'rune') {
    disc(p, 0, 0, .24, '#704c73')
    p.strokeStyle = light
    p.lineWidth = .028
    p.strokeRect(-.15, -.15, .30, .30)
    p.rotate(Math.PI / 4)
    p.strokeRect(-.15, -.15, .30, .30)
    rect(p, -.085, -.085, .17, .17, '#ffdfef', .012)
  } else {
    const frost = kind === 'frost'
    disc(p, 0, 0, .235, frost ? '#a6eaff' : '#e9b977')
    p.rotate(angle)
    rect(p, -.017, -.072, .35, .144, frost ? '#347994' : '#986647', .035)
    rect(p, .248, -.09, .105, .18, frost ? '#d4fcff' : '#ffe7a5', .025)
    disc(p, 0, 0, .128, frost ? '#56bbd5' : '#ca894e')
  }
}

function road(p: Pen, config: TowerDefenseConfig) {
  const { edges } = towerRoadNetwork(config)
  p.beginPath()
  for (const { a, b } of edges) {
    p.moveTo(a.x, a.y)
    p.lineTo(b.x, b.y)
  }
  p.lineCap = 'round'
  p.lineJoin = 'round'
  for (const [width, color] of [[.85, '#263f47'], [.78, '#718487'], [.66, '#4e656c']] as const) {
    p.lineWidth = width
    p.strokeStyle = color
    p.stroke()
  }
  for (const { a, b, both } of edges) {
    p.save()
    p.translate((a.x + b.x) / 2, (a.y + b.y) / 2)
    p.rotate(Math.atan2(b.y - a.y, b.x - a.x))
    for (const sign of both ? [-1, 1] : [1]) {
      const offset = both ? .13 * sign : 0
      p.beginPath()
      p.moveTo(-.06 * sign + offset, -.105)
      p.lineTo(.045 * sign + offset, 0)
      p.lineTo(-.06 * sign + offset, .105)
      p.lineWidth = .04
      p.strokeStyle = '#b2c6bd'
      p.stroke()
    }
    p.restore()
  }
}

function station(p: Pen, tile: Position, base: boolean, health: number, shared: boolean, routes: number[], angle = 0) {
  const { x, y } = tile
  p.save()
  if (shared) {
    p.translate(x + (base ? .22 : -.22), y)
    p.scale(.48, .68)
    p.translate(-x, -y)
  }
  const light = base ? (health > 0 ? '#a3ffe5' : '#d85752') : '#ffc98b'
  const shell = base ? '#237f7c' : '#a95845'
  rect(p, x - .45, y - .39, .9, .84, '#253f49', .12)
  rect(p, x - .45, y - .44, .9, .81, shell, .12)
  rect(p, x - .33, y - .34, .66, .62, '#253e49', .08)
  if (base) {
    rect(p, x - .22, y - .18, .44, .34, light, .045)
    rect(p, x + .22, y - .085, .065, .15, light, .015)
    rect(p, x - .14, y - .11, .065, .20, shell, .012)
    rect(p, x - .025, y - .11, .065, .20, shell, .012)
  } else {
    p.save()
    p.translate(x, y - .035)
    p.rotate(angle)
    for (const offset of [-.12, .09]) {
      p.beginPath()
      p.moveTo(offset - .08, -.145)
      p.lineTo(offset + .055, 0)
      p.lineTo(offset - .08, .145)
      p.strokeStyle = light
      p.lineWidth = .066
      p.stroke()
    }
    p.restore()
  }
  disc(p, x - .34, y + .27, .035, light)
  disc(p, x + .34, y + .27, .035, light)
  if (routes.length) {
    const label = routes.join('/')
    p.font = 'bold .21px sans-serif'
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    const width = p.measureText(label).width + .10
    rect(p, x - width / 2, y + .158, width, .22, '#203543', .04)
    p.fillStyle = light
    p.fillText(label, x, y + .268)
  }
  p.restore()
}

function unit(p: Pen, { pos, enemy, angle, scale, hit }: RobotPicture) {
  p.save()
  p.translate(pos.x, pos.y)
  p.scale(scale, scale)
  const shell = hit ? '#fff2c0' : enemy.slow > 0 ? '#72d9e8' : robotShell(enemy)
  p.fillStyle = '#253b4977'
  p.beginPath()
  p.ellipse(.02, .15, .29, .16, 0, 0, Math.PI * 2)
  p.fill()
  if (enemy.kind === 'flier') {
    p.translate(0, -.21)
    p.save()
    p.rotate(-angle)
    for (const side of [-1, 1]) {
      line(p, { x: .06 * side, y: .04 }, { x: .31 * side, y: -.06 }, .11, '#b7ced4')
      disc(p, .31 * side, -.06, .106, '#253f50')
      disc(p, .31 * side, -.06, .069, '#a5f1ff')
      disc(p, .31 * side, -.06, .031, '#48717b')
    }
    rect(p, -.107, -.215, .214, .46, shell, .088)
    rect(p, -.072, .042, .144, .115, '#253f50', .05)
    rect(p, -.047, .08, .094, .044, '#d8ffff', .02)
    p.restore()
  } else {
    groundRobot(p, enemy, shell)
  }
  rect(p, -.25, -.42, .50, .067, '#243941', .02)
  rect(p, -.24, -.41, .48 * Math.max(0, enemy.hp / enemy.maxHp), .047, shell, .02)
  p.restore()
}

function groundRobot(p: Pen, enemy: Enemy, shell: string) {
  for (const x of [-.27, .16]) {
    rect(p, x, -.15, .11, .35, '#253847', .035)
    for (const y of [-.08, .04]) rect(p, x + .018, y, .076, .033, '#67808b')
  }
  rect(p, -.205, -.225, .41, .395, '#614e4e', .08)
  rect(p, -.2, -.255, .4, .34, shell, .075)
  if (enemy.kind === 'armored') {
    for (const x of [-.24, .12]) rect(p, x, -.25, .12, .28, '#637889', .032)
    rect(p, -.13, -.29, .26, .105, '#d5ddda', .022)
  } else if (enemy.kind === 'warded') {
    p.strokeStyle = '#e7b6ff'
    p.lineWidth = .032
    p.beginPath()
    p.ellipse(0, -.058, .315, .255, -.26, 0, Math.PI * 2)
    p.stroke()
    for (const side of [-1, 1]) disc(p, .29 * side, -.058 - .075 * side, .045, '#ffdeff')
  } else if (enemy.maxHp >= 12) {
    for (const x of [-.12, .025]) rect(p, x, -.26, .10, .092, '#75878a', .015)
  } else if (enemy.speed >= 1.5) {
    rect(p, -.065, -.275, .13, .10, '#ffe79b', .025)
  }
  rect(p, -.15, -.11, .3, .104, '#21333f', .03)
  rect(p, -.104, -.085, .072, .043, '#ffffce', .01)
  rect(p, .035, -.085, .072, .043, '#ffffce', .01)
}

function defender(p: Pen, soldier: TowerSoldier, pos: Position, scale: number) {
  p.save()
  p.translate(pos.x, pos.y)
  p.scale(scale, scale)
  disc(p, .018, .095, .15, '#263e4960')
  for (const x of [-.12, .054]) rect(p, x, .025, .068, .12, '#304e52', .021)
  rect(p, -.118, -.08, .236, .165, '#65b39a', .04)
  rect(p, -.135, -.192, .27, .16, '#c5ead5', .045)
  rect(p, -.083, -.127, .166, .05, '#365261', .014)
  rect(p, -.165, -.065, .08, .15, '#98f6ce', .025)
  rect(p, -.14, -.27, .28, .043, '#304e52', .01)
  rect(p, -.14, -.27, .28 * soldier.hp / soldier.maxHp, .043, towerLamps.barracks, .01)
  p.restore()
}

export function paintTowerMap(p: Pen, width: number, height: number, config: TowerDefenseConfig, frame: TowerFrame) {
  const { state, selected, amount } = frame
  const fit = flatBoard(config, width, height)
  const surface = towerSurfaces[config.setting ?? 'freight']
  const backdrop = p.createLinearGradient(0, 0, width, height)
  backdrop.addColorStop(0, surface.backdrop)
  backdrop.addColorStop(1, '#132932')
  p.fillStyle = backdrop
  p.fillRect(0, 0, width, height)
  p.save()
  p.translate(fit.x, fit.y)
  p.scale(fit.scale, fit.scale)
  rect(p, -.52, -.50, config.width + .04, config.height + .055, '#172e39', .14)
  for (let y = 0; y < config.height; y++) {
    for (let x = 0; x < config.width; x++) {
      rect(p, x - .48, y - .48, .96, .96, surface.tiles[(x + y) % 2], .07)
      disc(p, x - .36, y - .36, .024, '#76938c')
      if ((x + 3 * y) % 5 === 0) {
        for (let j = 0; j < 3; j++) rect(p, x + .15, y + .15 + j * .064, .19, .028, '#365657')
      }
    }
  }
  road(p, config)
  const site = config.pads.find(pad => pad.id === selected)
  const activeTower = state.towers.find(tower => tower.pad === selected)
  if (site && activeTower) {
    p.save()
    p.beginPath()
    p.rect(-.49, -.49, config.width - .02, config.height - .02)
    p.clip()
    const defender = state.soldiers?.find(soldier => soldier.pad === site.id)
    const center = defender?.at ?? site
    const r = defender ? .44 : towerRange(activeTower)
    if (defender) line(p, site, center, .035, '#b3fff1a0')
    disc(p, center.x, center.y, r, '#97f0dc18')
    p.strokeStyle = '#b3fff1a0'
    p.lineWidth = .036
    p.setLineDash([.13, .11])
    p.stroke()
    p.restore()
  }
  const network = towerRoadNetwork(config)
  for (const { at, next, shared, routes } of network.entrances) {
    station(p, at, false, state.health, shared, config.routes?.length ? routes : [], Math.atan2(next.y - at.y, next.x - at.x))
  }
  for (const { at, shared, routes } of network.exits) station(p, at, true, state.health, shared, config.routes?.length ? routes : [])
  for (const pad of config.pads) {
    const { x, y } = pad
    const tower = state.towers.find(item => item.pad === pad.id)
    const shot = state.shots.find(item => item.pad === pad.id)
    rect(p, x - .38, y - .36, .76, .77, '#213b42', .13)
    rect(p, x - .38, y - .41, .76, .73, selected === pad.id ? '#ffe7a0' : '#bbd6bf', .13)
    rect(p, x - .32, y - .35, .64, .61, '#4a686c', .09)
    if (!tower) {
      rect(p, x - .13, y - .086, .26, .064, '#daead7', .02)
      rect(p, x - .033, y - .182, .066, .255, '#daead7', .02)
      continue
    }
    p.save()
    p.translate(x, y - .07)
    towerHead(p, tower.kind, shot ? Math.atan2(shot.at.y - y, shot.at.x - x) : -.7, shot ? Math.sin(amount * Math.PI) : 0)
    p.restore()
    for (let i = 0; i < tower.level; i++) disc(p, x - .25 + i * .097, y + .16, .034, '#fff6ad')
    for (let i = 0; i < (tower.branchLevel ?? 0); i++) {
      rect(p, x + .21, y + .13 - i * .095, .076, .071, tower.branch === 'pierce' ? '#ffb86f' : '#a5f8ff', .015)
    }
  }
  const volley = towerVolley(state.shots, state.towers)
  const robots = towerRobots(config, frame, volley)
  for (const robot of robots) if (robot.enemy.kind !== 'flier') unit(p, robot)
  for (const { soldier, pos, scale } of towerSoldierPictures(config, frame)) defender(p, soldier, pos, scale)
  for (const robot of robots) if (robot.enemy.kind === 'flier') unit(p, robot)
  const project = (point: LightPoint) => ({ x: point.x, y: point.y - point.height * .22 })
  for (const mark of towerFireEffects(config, volley, amount)) {
    p.globalAlpha = mark.opacity
    if (mark.kind === 'beam') {
      line(p, project(mark.a), project(mark.b), mark.width, mark.color)
    } else {
      const at = project(mark.at)
      if (mark.kind === 'orb') disc(p, at.x, at.y, mark.radius, mark.color)
      else {
        p.strokeStyle = mark.color
        p.lineWidth = .04
        p.beginPath()
        p.arc(at.x, at.y, mark.radius, 0, Math.PI * 2)
        p.stroke()
      }
    }
  }
  p.restore()
}
