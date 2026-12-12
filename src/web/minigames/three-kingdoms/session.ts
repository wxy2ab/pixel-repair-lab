import { campaignSetup, heroes, nextRound, play, regions, startCouncil, type Council, type Move } from './council'

export type Session = { state: Council; actions: (Move | null)[] }
export function openSession(seed: number, region: number, hero: number): Session {
  return { state: startCouncil(seed, region, hero), actions: [] }
}

export function advance(session: Session, action: Move | null): Session {
  const state = action === null ? nextRound(session.state) : play(session.state, action)
  return state === session.state ? session : { state, actions: [...session.actions, action] }
}

const key = (level?: number) => 'pixel-repair-lab:three-kingdoms:1:' + (level ?? 'free')
export function saveSession(session: Session, level?: number) {
  const { state, actions } = session
  try {
    if (state.phase === 'finished') localStorage.removeItem(key(level))
    else localStorage.setItem(key(level), JSON.stringify({
      region: state.region, hero: state.heroes[0], seed: state.seed, actions,
    }))
  } catch { /* Storage is optional. */ }
}

// Re-apply validated choices to the seed. Scores, hands and secret affiliations
// are never trusted from storage, nor does a language change alter the log.
export function resumeSession(level?: number, seed?: number): Session | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key(level)) ?? 'null')
    if (!saved || !Number.isInteger(saved.seed) || saved.seed < 1 || saved.seed > 0xffffffff ||
        !Number.isInteger(saved.region) || !regions[saved.region] || !Number.isInteger(saved.hero) ||
        !heroes[saved.hero] || !Array.isArray(saved.actions) || saved.actions.length > 35) return
    if (level) {
      const setup = campaignSetup(level)
      if (seed !== saved.seed || saved.hero !== setup.hero || saved.region !== setup.region) return
    }
    let session = openSession(saved.seed, saved.region, saved.hero)
    for (const action of saved.actions) {
      const next = advance(session, action)
      if (next === session) return
      session = next
    }
    if (session.state.phase !== 'finished') return session
  } catch { /* A stale or unreadable run can start over. */ }
}
