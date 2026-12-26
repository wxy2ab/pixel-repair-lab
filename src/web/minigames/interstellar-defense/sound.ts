// What the battle sounds like. Everything is synthesized, so nothing has to be downloaded.
//
// Nobody can hear a thousand soldiers one by one. Each army sounds as one texture, the clash of the front as another, and
// out of all shots and blows a few are picked every moment and played as what they are. Whatever decides a fight is heard
// by itself: a shield that breaks, somebody who is hooked, frozen or thrown over the edge, a dome that bursts.
import { gameAudio } from '../../challengeSound'
import { HERE, Orchestra, type Place } from '../star-claw/mixer'
import { ARMS, OWNER_OF, RACES, UNITS } from './content'
import { BARED, BLAST, CLOAKED, CRASH, DEATH, DEFLECTED, DIVED, DOME_BREAK, DOME_HIT, EVENT_FIELDS, EVENTS, GRABBED, GUARD_BREAK, HACKED, HALO, HALO_BREAK, HEAL, HIT, HOOKED, HURLED, KEEN, LAUNCHED, LEAPT, MENDED, MUZZLE, OVER_BRINK,
  PILLAR, PRICKED, PULSE, QUAKE, REBOUND, REVEALED, REVIVED, RICOCHET, RUSHED, SET_UP, SHIELD, SLAM, SPLIT, STASIS, SURFACED, SWUNG, THUD, VORTEX, WALL, WAVE } from './crowd'
import { BREATH } from './shots'
import { BEDS, CLASH, CUES, GALE, GRUMBLE, PLACES, TOWERS, type CueName } from './cues'
import type { Battle, Fx } from './engine'
import { TaskSound } from './tasksound'
import type { RaceId, Side, Weapon } from './types'
export { placeAround, placeOn } from '../star-claw/mixer'
export type { CueName } from './cues'
/** Everything else there is to hear: `play('lit')`, `speak('lingqi', { mood: 'warm' })`. */
export { dismiss, lampOf, listen, play, speak, type How, type SignId } from './signs'

/** What a weapon sounds like when it goes off. */
const VOICE: Readonly<Record<string, CueName>> = {
  tracer: 'gun:tracer', gatling: 'gun:gatling', rail: 'gun:snipe', missile: 'gun:rocket', shell: 'gun:shell', grenade: 'gun:grenade', laser: 'gun:laser', spine: 'gun:spine', sting: 'gun:sting', acid: 'gun:spore',
  stone: 'gun:sling', comet: 'gun:comet', magma: 'gun:magma', rock: 'gun:boulder', lava: 'gun:flame', light: 'gun:gleam', feather: 'gun:gleam', wave: 'gun:palm', disc: 'gun:disc', prism: 'gun:refract', sun: 'gun:sunfall',
  nail: 'gun:nail', dart: 'gun:dartlet', gravity: 'gun:gravity', spark: 'spark', relic: 'gun:relic',
}
/** What it sounds like where it comes down. */
const LANDS: Readonly<Record<string, CueName>> = { shell: 'blast', grenade: 'pop', missile: 'pop', acid: 'splash', magma: 'lava', rock: 'crash', gravity: 'implode', sun: 'flash', stone: 'chip', comet: 'chip' }
/** What a blow sounds like on a body. */
const BLOW: Readonly<Record<string, CueName>> = { steel: 'blow:steel', blade: 'blow:blade', claw: 'blow:claw', jaw: 'blow:claw', horn: 'blow:horn', rock: 'blow:stone', crystal: 'blow:crystal', saw: 'gun:saw' }
/** The guns of buildings are announced one by one; here is what their shots do where they land. */
const SIEGE = new Map<Weapon, CueName | null>(RACES.flatMap(race => race.builds.flatMap(def => def.gun ? [[def.gun, TOWERS[race.id][def.role]?.[1] ?? null] as const] : [])))
const voices = (find: (weapon: Weapon, arm: number) => CueName | null | undefined) => { const known = new Map<number, CueName | null>(); return (arm: number) => { let name = known.get(arm); if (name === undefined && ARMS[arm]) known.set(arm, name = find(ARMS[arm], arm) ?? null); return name ?? null } }
const shotOf = voices((w, arm) => (OWNER_OF[arm] ?? -1) < 0 ? w.look === 'relic' ? 'gun:relic' : null : w.kind === 'swing' ? null : VOICE[w.look])
const landingOf = voices((w, arm) => { const owner = OWNER_OF[arm] ?? -1; return owner < 0 ? SIEGE.get(w) : UNITS[owner].klass === 'bomber' ? 'burst' : LANDS[w.look] })
const blowOf = voices(w => w.kind !== 'swing' ? null : w.look === 'steel' && w.way === 'smash' ? 'blow:heavy' : BLOW[w.look])

/** One of the many, one of the giants, and a building of each race when it goes. */
const LAST: Readonly<Record<RaceId, readonly [soldier: CueName, giant: CueName, building: CueName]>> = {
  human: ['fall', 'wreck', 'raze'], swarm: ['squish', 'beast', 'rot'], radiant: ['dim', 'shatter', 'smash'], dark: ['fall', 'wreck', 'raze'], meteor: ['chip', 'crumble', 'cavein'],
}
const raceOf = (type: number): RaceId => { const race = UNITS[type]?.race; return race && race !== 'neutral' ? race : 'human' }
/** Whatever happens to bodies and what their skills do. */
const FEATS: Readonly<Partial<Record<number, CueName>>> = {
  [THUD]: 'thud', [SLAM]: 'bowl', [LAUNCHED]: 'fling', [CRASH]: 'smack', [OVER_BRINK]: 'brink', [HALO_BREAK]: 'halo:break', [GUARD_BREAK]: 'guard:break', [DOME_HIT]: 'dome:hit', [DOME_BREAK]: 'dome:break', [QUAKE]: 'quake',
  [LEAPT]: 'leap', [RUSHED]: 'rush', [GRABBED]: 'grab', [HURLED]: 'hurl', [HOOKED]: 'hook', [VORTEX]: 'vortex', [RICOCHET]: 'ricochet', [DEFLECTED]: 'deflect', [REBOUND]: 'boing', [DIVED]: 'dive', [SURFACED]: 'surface',
  [HEAL]: 'mend', [MENDED]: 'mend', [REVIVED]: 'revive', [SPLIT]: 'split', [HACKED]: 'hack', [CLOAKED]: 'cloak', [REVEALED]: 'reveal', [STASIS]: 'stasis', [PILLAR]: 'pillar', [SET_UP]: 'setup',
}
/** Tactics that have an older name for their sound. */
const CASTS: Readonly<Record<string, CueName>> = { stims: 'overdrive', erupt: 'eruption', frenzy: 'pheromone', regrow: 'slime' }

/** The steward does these every few seconds, which is no reason to ring a bell each time. */
const CHORES = new Set<CueName>(['build', 'upgrade', 'crown', 'sell', 'siteup', 'order', 'retool'])
/** Those that leave everybody deaf for a moment. */
const STUNNING = new Set<CueName>(['hit:nova', 'hit:plague', 'hit:newsun', 'hit:singularity', 'hit:starfall', 'corefall'])

/** What an event of the battle sounds like to the player of `side`; `race` and `role` are those of the building it is about. */
export function cueFor({ k, id, a, side }: Fx, own: number, race: RaceId = 'human', role?: string): CueName | null {
  const mine = side === own, known = (name: string) => name in CUES ? name as CueName : null
  switch (k) {
    // A shell shot out of the air, the heart of a hive that lashes out, or any tower.
    case 'tower': return id === 'flak' ? 'pop' : role ? TOWERS[race][role as keyof (typeof TOWERS)[RaceId]]?.[0] ?? null : 'tower:lash'
    case 'strike': return known('strike:' + id)
    case 'cast': return CASTS[id] ?? known(id)
    case 'volley': case 'hatch': return k
    case 'raze': return id === 'core' ? 'corefall' : id === 'turret' ? 'turret' : LAST[race][2]
    case 'chest': return 'treasure'
    case 'capture': return mine ? 'capture' : a === own ? 'lost' : 'taken'
    // Nobody misses the sky gun, whoever holds it.
    case 'gift': return mine || id === 'skygun' ? known('gift:' + id) : null
    case 'omen': return known('omen:' + id)
    case 'crate': return mine ? k : null
    case 'lit': return 'coreup'
    case 'gate': return mine ? 'gate' : null
    case 'gold': return mine ? 'coin' : null
    case 'upgrade': return mine ? id === 'core' ? 'coreup' : a >= 4 ? 'crown' : 'upgrade' : null
    case 'build': case 'sell': case 'learn': case 'siteup': case 'march': case 'beaten': case 'sally': case 'retool': return mine ? k : null
    case 'sweep': return mine ? 'radar' : null
    case 'raid': case 'hunt': return mine ? 'order' : null
    default: return null
  }
}

interface Heard { n: number; x: number; y: number; gain: number }
/** More goes off at once here than in Star Claw, so all of it is a little softer: about -22 LUFS in the thick of a battle. */
const LOUDNESS = .6
/** Shots and blows a second, a blow counting twice, that are as much as anybody can take in. */
const THICK = 700
/** Listens to one battle and has the orchestra play it, for as long as the player wants sound. */
export class Soundscape {
  private band: Orchestra<CueName> | null = null
  private wait = 0; private beat = 0; private rest = 0; private hush = 0; private watch = 1; private alarmed = -99
  /** Entries of the event ring already heard. */
  private heard = 0
  /** What has gathered since the last pick: shots and blows, and what happened to bodies. */
  private readonly shots = new Map<CueName, Heard>(); private readonly feats = new Map<CueName, Heard>()
  /** Shots a second of each army, blows a second of both, and where on the screen they come from. */
  private readonly noise = [0, 0, 0]; private readonly count = [0, 0, 0]; private readonly sum = [[0, 0], [0, 0], [0, 0]]; private readonly from = [[0, 0], [0, 0], [0, 0]]
  private task: TaskSound | null = null
  /** Told whenever something goes off that leaves everybody deaf for a moment. The music steps back for it. */
  stun?: () => void
  /** When each body has hit the ground for the last time. */
  private readonly down = new Map<number, number>()
  constructor(private readonly battle: Battle, private readonly side: Side, private readonly place: (x: number, y: number) => Place, private readonly ask: typeof gameAudio = gameAudio) { this.heard = battle.crowd.events }
  /** Listens to the task of a battle as well: to the facts it reports, and to its places. */
  attend(session: ConstructorParameters<typeof TaskSound>[0]) { this.task = session.mission ? new TaskSound(session, this.place) : null }
  /** How much is going on, from 0, nothing, to 1, the thick of a battle. */
  get din() { const [own, foe, blows] = this.noise; return Math.min(1, Math.sqrt((own + foe + 2 * blows) / THICK)) }
  /** The orchestra on the current output, or none while muted, hidden or before the first press. */
  private get stage() {
    const now = this.ask()
    if (this.band && this.band.out !== now?.output) { this.band.dispose(); this.band = null }
    if (now && !this.band) this.band = new Orchestra<CueName>(now.audio, now.output, CUES, LOUDNESS)
    return this.band
  }
  play(name: CueName, x?: number, y?: number, pace = 1) { this.stage?.play(name, x === undefined ? HERE : this.place(x, y!), pace) }
  /** One batch of what happened. Entries `from` to `till` are the steward's doing. */
  hear(events: readonly Fx[], pace = 1, from = 0, till = 0) {
    const { stage, battle } = this
    if (!stage) return
    for (const [i, e] of events.entries()) {
      const building = e.k === 'tower' ? battle.structById(e.n) : undefined, race = battle.sides[e.side as Side]?.race.id, name = cueFor(e, this.side, race, building?.def?.role)
      if (!name) continue
      if (i >= from && i < till && CHORES.has(name)) { if (this.rest <= 0) { this.rest = 4; this.soft(stage, name, e.x, e.y, .45) } }
      else this.solo(stage, name, e.x, e.y, 1, pace)
    }
  }
  private soft(stage: Orchestra<CueName>, name: CueName, x: number, y: number, by: number, pace = 1) { const at = this.place(x, y); return stage.play(name, { pan: at.pan, gain: at.gain * by }, pace) }
  /** Something that speaks for itself. After the greatest of all, the rest of the battle is far away for a moment. */
  private solo(stage: Orchestra<CueName>, name: CueName, x: number, y: number, by: number, pace = 1) { if (this.soft(stage, name, x, y, by, pace) && STUNNING.has(name)) { this.hush = 1.1; this.stun?.() } }
  /** Call every frame: the noise of the two armies, whatever stands out, and a pulse while the own core is about to fall. */
  tick(dt: number, moving: boolean) {
    const { stage, battle } = this, { crowd, sky } = battle
    this.task?.tick(dt, moving)
    if (!stage) { this.heard = crowd.events; this.shots.clear(); this.feats.clear(); this.count.fill(0); return }
    stage.murmur('place', PLACES[battle.config.map] ?? PLACES.causeway, moving ? .011 : 0)
    stage.murmur('gale', GALE, moving ? sky.is('dust') && sky.on ? .045 : battle.time > sky.storm ? .02 : 0 : 0); stage.murmur('grumble', GRUMBLE, moving && sky.is('ion') && sky.on ? .03 : 0)
    if (!moving) { for (const { side, race } of battle.sides) stage.murmur('army' + side, BEDS[race.id], 0); stage.murmur('clash', CLASH, 0); return }
    this.wait -= dt; this.beat -= dt; this.rest -= dt; this.hush -= dt
    this.listen(stage)
    if (this.wait <= 0) { const span = .06 - Math.min(0, this.wait); this.wait = .05 + Math.random() * .04; this.pick(stage, span) }
    const { core } = battle.sides[this.side], left = core.hp / core.max
    if (left < this.watch - .3 && left > 0 && battle.time > this.alarmed + 12) { this.watch = left; this.alarmed = battle.time; stage.play('alarm') }
    if (left < .25 && left > 0 && this.beat <= 0) { this.beat = 1.15; stage.play('heart') }
  }
  /** Whether this body has only just hit the ground. A light flier is thrown up by its own crash and comes down again and again; one hears the first. */
  private twice(id: number) { const { time } = this.battle, last = this.down.get(id) ?? -9; this.down.set(id, time); return time - last < 1.5 }
  /** Any of the many may stand for the rest; the loudest of them counts. */
  private gather(into: Map<CueName, Heard>, name: CueName, x: number, y: number, gain: number) {
    const one = into.get(name)
    if (!one) { into.set(name, { n: 1, x, y, gain }); return }
    if (Math.random() * ++one.n < 1) { one.x = x; one.y = y }
    one.gain = Math.max(one.gain, gain)
  }
  /** Reads what happened since the last time. */
  private listen(stage: Orchestra<CueName>) {
    const { crowd } = this.battle, { log } = crowd
    for (let n = Math.max(this.heard, crowd.events - EVENTS); n < crowd.events; n++) {
      const k = n % EVENTS * EVENT_FIELDS, kind = log[k], x = log[k + 1], y = log[k + 2], size = log[k + 6], arm = log[k + 8], type = log[k + 9], a = log[k + 10]
      if (kind === MUZZLE || kind === BREATH || kind === SWUNG) {
        const who = kind === SWUNG ? 2 : log[k + 7]
        if (who < 3) { this.count[who]++; this.sum[who][0] += x; this.sum[who][1] += y }
        const name = kind === SWUNG ? null : shotOf(arm)
        if (name) this.gather(this.shots, name, x, y, 1)
      } else if (kind === HIT) {
        const met = a & KEEN - 1, blow = arm < 0 ? null : blowOf(arm), name = met === HALO ? 'met:halo' : !blow ? null : met === SHIELD ? 'met:shield' : met === WALL ? 'met:wall' : blow
        if (name) this.gather(this.shots, name, x, y, Math.min(1.3, .6 + size * .2))
        // The right troops against the right foe: that is heard, too, as long as it is the player's own.
        if (a >= BARED && size > .4 && log[k + 7] === this.side) this.gather(this.feats, 'met:weak', x, y, Math.min(1.2, .5 + size * .25))
      } else if (kind === BLAST) {
        const name = arm >= 0 ? landingOf(arm) : arm === -2 ? 'crash' : null
        if (!name) continue
        if (CUES[name].rank > 1) this.solo(stage, name, x, y, 1); else this.gather(this.shots, name, x, y, Math.min(1.4, .5 + size * .16))
      } else if (kind === DEATH) {
        const last = LAST[raceOf(type)]
        if (UNITS[type].giant) this.solo(stage, last[1], x, y, 1); else this.gather(this.feats, last[0], x, y, 1)
      } else {
        // A wall of air, a circle of healing, a cloud of venom: some skills share an event.
        // A hook that is still getting a hold makes no sound of its own.
        if (kind === CRASH && this.twice(log[k + 11])) continue
        const name = kind === HOOKED && a > 1 ? null : kind === QUAKE && size < 2.7 ? 'stamp' : kind === PULSE ? a ? 'plates' : 'pulse' : kind === WAVE ? arm < 0 ? 'gust' : null : kind === PRICKED ? a ? 'splash' : null : FEATS[kind]
        if (!name) continue
        if (CUES[name].rank > 1) this.solo(stage, name, x, y, 1); else this.gather(this.feats, name, x, y, kind === THUD || kind === SLAM ? Math.min(1.4, .5 + size * .1) : 1)
      }
    }
    this.heard = crowd.events
  }
  /** Out of all shots and blows since the last time, one per kind speaks for the others. */
  private pick(stage: Orchestra<CueName>, span: number) {
    const { noise, count, sum, from, battle } = this, dull = this.hush > 0 ? .3 : 1
    for (const k of [0, 1, 2]) {
      noise[k] += (count[k] / span - noise[k]) * .25
      if (count[k]) for (const axis of [0, 1]) { from[k][axis] += (sum[k][axis] / count[k] - from[k][axis]) * .3; sum[k][axis] = 0 }
      count[k] = 0
    }
    for (const { side, race } of battle.sides) stage.murmur('army' + side, BEDS[race.id], Math.min(.036, Math.sqrt(noise[side]) * .0018) * dull, this.place(from[side][0], from[side][1]).pan)
    stage.murmur('clash', CLASH, Math.min(.045, Math.sqrt(noise[2]) * .0024) * dull, this.place(from[2][0], from[2][1]).pan)
    // The rarer something is, the more it deserves to be heard; a few voices at a time are plenty. Most of them are far away
    // and now and then one is close, or the battle turns into a wall.
    const turn = (heard: Map<CueName, Heard>, most: number, near: number) => {
      const chosen = [...heard].filter(([name, { n }]) => Math.random() < .3 + CUES[name].rank * .3 + n * .04).map(one => [CUES[one[0]].rank + Math.random() * 1.6, one] as const).sort((a, b) => b[0] - a[0]).slice(0, most)
      for (const [, [name, { x, y, gain }]] of chosen) this.soft(stage, name, x, y, gain * (near + .95 * Math.random() ** 2.4) * dull)
      heard.clear()
    }
    turn(this.shots, 3, .3); turn(this.feats, 2, .4)
  }
  dispose() { this.band?.dispose(); this.band = null }
}
