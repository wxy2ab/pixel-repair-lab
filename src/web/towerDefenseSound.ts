import { towerDamage, type TowerDefenseConfig, type TowerKind, type TowerState } from '../shared/towerDefense'
import type { GameSoundCue } from './challengeSound'
import { towerEnemiesBeforeVolley, towerVolley } from './towerDefenseArt'

type TimedCue = { cue: GameSoundCue; at: number }

const attackCues: Record<TowerKind, GameSoundCue> = {
  pulse: 'pulse', frost: 'frost', burst: 'burst', arc: 'arc', prism: 'prism',
  barracks: 'activate', flak: 'shoot', cannon: 'hit', rune: 'scan',
}

/** One audible volley and one interception can represent an entire crowd in this turn. */
export function towerTurnSounds(config: TowerDefenseConfig, before: TowerState, after: TowerState): TimedCue[] {
  if (before.status !== 'playing' || after.turn !== before.turn + 1) return []
  const sounds: TimedCue[] = []
  if (after.rejected) sounds.push({ cue: 'blocked', at: 0 })
  else if (after.towers.length > before.towers.length) sounds.push({ cue: 'build', at: 0 })
  else if (after.towers.length < before.towers.length) sounds.push({ cue: 'undo', at: 0 })
  else if (after.towers.some((tower, i) => tower.level > before.towers[i].level
    || (tower.branchLevel ?? 0) > (before.towers[i].branchLevel ?? 0))) sounds.push({ cue: 'upgrade', at: 0 })

  const volley = towerVolley(after.shots, after.towers)
  const launches = new Map<TowerKind, number>()
  for (const { shot, launch, impact } of volley) {
    if (!launches.has(shot.kind)) launches.set(shot.kind, shot.kind === 'burst' ? impact : launch)
  }
  if (launches.size) {
    // Rotate the leading voice when different tower types fire together.
    const [kind, at] = Array.from(launches)[(after.turn - 1) % launches.size]
    sounds.push({ cue: attackCues[kind], at: Math.max(at, sounds.length ? .1 : 0) })
  } else if (after.enemies.length && !sounds.length) {
    sounds.push({ cue: 'towerMove', at: .15 })
  }

  if (after.kills > before.kills) {
    const health = new Map(towerEnemiesBeforeVolley(config, before, after).map(robot => [robot.id, robot.hp]))
    const damage = new Map(after.towers.map(tower => [tower.pad, towerDamage(tower)]))
    for (const { shot, impact } of volley.sort((a, b) => a.impact - b.impact)) {
      const remaining = health.get(shot.target)! - (shot.damage ?? damage.get(shot.pad)!)
      if (remaining <= 0) {
        sounds.push({ cue: 'intercept', at: impact })
        break
      }
      health.set(shot.target, remaining)
    }
  }
  if (after.escaped > before.escaped) sounds.push({ cue: 'leak', at: .8 })
  if (after.status !== 'playing') sounds.push({ cue: after.status === 'won' ? 'win' : 'lose', at: .98 })
  return sounds.sort((a, b) => a.at - b.at)
}
