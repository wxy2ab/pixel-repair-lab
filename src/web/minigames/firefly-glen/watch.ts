import { awaited, type Folk, type Glen } from './core'

/** 'met' includes the current arrival. An offering also has a short prelude by the fire. */
export function expectVisit(g: Glen, autoVisits: boolean, greeted: number) {
  const v = awaited(g)
  if (!v || v.from === greeted || g.t - v.from >= .8 * (v.until - v.from)) return false
  return v.called || (g.t >= v.from && (autoVisits || g.gods.met[v.god] <= 1))
}

/** Walk the list in order so tapping Next can reach everyone who is out and about. */
export function nextResident(folk: readonly Pick<Folk, 'id' | 'act' | 'inside' | 'deep'>[], current: number) {
  const start = folk.findIndex(f => f.id === current)
  for (let i = 1; i <= folk.length; ++i) {
    const f = folk[(start + i) % folk.length]
    if (!f.inside && f.deep < -90 && f.act !== 'sleep' && f.id !== current) return f.id
  }
  return 0
}
