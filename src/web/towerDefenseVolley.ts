import { TOWER_BURST_RADIUS, towerSplashRadius, type Tower, type TowerDefenseConfig, type TowerKind, type TowerShot } from '../shared/towerDefense'

const impactTime = 1 / 1.7

export const towerLamps: Record<TowerKind, string> = {
  pulse: '#ffe18c', frost: '#a3faff', burst: '#ff9874', arc: '#c4aaff', prism: '#c6f889',
  barracks: '#96ffd0', flak: '#aff0ff', cannon: '#ffbb80', rune: '#ffb9ed',
}

// Both views use the same launch and impact times, including each hop of one discharge.
export function towerVolley(shots: TowerShot[], towers: Tower[] = []) {
  let lastPad = '', hop = 0
  return shots.map((shot, i) => {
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
    const fromAirborne = shot.kind === 'arc' && hop > 0 && shots[i - 1].airborne === true
    // Extra pulse and flak targets share the turret's actual facing.
    return { shot, launch, impact, splash, fromAirborne, aim: shots[i - hop].at }
  })
}

export type Volley = ReturnType<typeof towerVolley>
export const arcKnots = 5

/** Grid coordinates with elevation above the deck, shared by the shot head, light and particle trail. */
export function towerShotPoint(config: TowerDefenseConfig, hit: Volley[number], progress: number) {
  const { shot, splash, fromAirborne, aim } = hit
  const origin = shot.from ?? config.pads.find(pad => pad.id === shot.pad)!
  const { kind } = shot
  const dx = shot.at.x - origin.x, dy = shot.at.y - origin.y
  const barrel = kind === 'cannon' ? .45 : kind === 'flak' ? .39 : kind === 'pulse' || kind === 'frost' ? .42 : 0
  let x = origin.x + dx * progress, y = origin.y + dy * progress
  if (barrel && !shot.from) {
    const angle = Math.atan2(aim.y - origin.y, aim.x - origin.x)
    x += Math.cos(angle) * barrel * (1 - progress)
    y += Math.sin(angle) * barrel * (1 - progress)
  }
  const start = shot.from ? (fromAirborne ? .94 : .36) : kind === 'flak' ? .84 : kind === 'cannon' ? .7 :
    kind === 'burst' ? .73 : barrel ? .61 : .89
  let height = start + ((shot.airborne ? .94 : .36) - start) * progress
  if (splash && !shot.from) height += .64 * Math.sin(progress * Math.PI)
  if (kind === 'arc' && (dx || dy)) {
    const length = Math.hypot(dx, dy)
    const offset = (k: number) => k === 0 || k === arcKnots ? 0 :
      ((k + shot.target) % 2 ? 1 : -1) * Math.min(.13, length * .095)
    const knot = Math.floor(progress * arcKnots), part = progress * arcKnots - knot
    const a = offset(knot) * (1 - part), b = offset(knot + 1) * part
    x -= (a + b) * dy / length
    y += (a + b) * dx / length
    height += (Math.abs(a) + Math.abs(b)) * .45
  }
  return { x, y, height }
}
