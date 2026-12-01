import type { ArenaEvent, ArenaFrame } from '../shared/advanced'
import { arenaShotImpactMs, type ArenaTurnMotion } from './arenaTurnMotion'
import type { GameSoundCue } from './challengeSound'

type Sound = { at: number; cue: GameSoundCue }
type Timing = Pick<ArenaTurnMotion, 'fireAtMs' | 'attackSpeed'>

function actionCue(event: ArenaEvent): GameSoundCue | undefined {
  if (event.blocked) return event.actorId === 'player' ? 'blocked' : undefined
  if (event.opened?.length) return 'activate'
  if (event.itemId) return 'pick'
  if (event.action === 'guard') return 'guard'
  if (event.action === 'move') return 'walk'
}

export function arenaFrameSounds(frame: ArenaFrame, timing?: Timing): Sound[] {
  const sounds: Sound[] = []
  const shift = frame.shift
  const action = frame.events.map(actionCue).find(cue => cue !== undefined)
  if (action) sounds.push({ at: 0, cue: action })
  if (action !== 'activate' && (shift?.opened.length || shift?.closed.length || shift?.relocated.length)) {
    sounds.push({ at: 0, cue: 'activate' })
  }
  const shots = frame.events.filter(event => event.action === 'shoot')
  if (!shots.length) return sounds
  sounds.push({ at: timing?.fireAtMs ?? 0, cue: 'shoot' })
  const impacts = shots.filter(shot => shot.targetId).map(shot => ({
    shot, at: timing ? arenaShotImpactMs(timing, shot) : 0,
  })).sort((a, b) => a.at - b.at)
  for (const [index, { shot, at }] of impacts.entries()) {
    let cue: GameSoundCue
    if (shot.damage) {
      const isLastHit = !impacts.slice(index + 1).some(hit => hit.shot.damage && hit.shot.targetId === shot.targetId)
      const stoppedOpponent = shot.targetId !== 'player' && frame.state.actors.some(actor => actor.id === shot.targetId && actor.hp === 0)
      cue = isLastHit && stoppedOpponent ? 'intercept' : 'hit'
    } else if (shot.absorbed) cue = 'guard'
    else continue
    if (!sounds.some(sound => sound.at === at && sound.cue === cue)) sounds.push({ at, cue })
  }
  return sounds
}
