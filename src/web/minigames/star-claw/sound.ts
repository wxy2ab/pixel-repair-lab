// What the battle sounds like. Everything is synthesized, so nothing has to be downloaded.
//
// Nobody can hear two thousand shots a second one by one. Each army sounds as one texture, a dry crackle or a wet hiss,
// and out of all shots a few are picked every moment and played as what they are: a rifle, a laser, a gob of acid. Every
// race has a material: powder and steel, flesh, glass that sings, motors and rails, crystal and stone.
import { gameAudio } from '../../challengeSound'
import { UNITS } from './content'
import { GUNS, SHOT_FIELDS, type ShotLog } from './crowd'
import type { Battle, Fx } from './engine'
import { BEDS, CUES, GALE, GRUMBLE, type CueName } from './cues'
import { HERE, Orchestra, type Place } from './mixer'
import type { RaceId, ShotLook } from './types'
export { BEDS, CUES, type CueName } from './cues'
export { placeAround, placeOn } from './mixer'

/** Which voice a weapon has. */
const VOICE: Record<ShotLook, CueName | null> = {
  tracer: 'gun:tracer', twin: 'gun:tracer', autogun: 'gun:tracer', merc: 'gun:tracer', gauss: null, snipe: 'gun:snipe', rocket: 'gun:rocket', hive: 'gun:rocket', flame: 'gun:flame', shell: 'gun:shell', laser: 'gun:laser', broadside: 'gun:laser', bomb: 'gun:bomb', lance: null, barrage: null, nova: 'gun:nova',
  acid: 'gun:acid', spine: 'gun:spine', barb: 'gun:spine', segment: 'gun:spine', plasma: 'gun:plasma', glow: 'gun:glow', spore: 'gun:spore', claw: 'gun:claw', blade: 'gun:claw', stomp: 'gun:stomp', arc: 'gun:arc', larva: 'gun:larva', spit: null, lash: 'gun:arc', boil: null, gland: null, plague: null,
  relic: 'gun:relic', ancient: 'gun:relic', colossus: null, rock: null,
  gleam: 'gun:gleam', twinray: 'gun:gleam', feather: 'gun:gleam', zenithray: 'gun:gleam', refract: 'gun:refract', disc: 'gun:disc', flare: 'gun:flare', sunfall: 'gun:sunfall', spectrum: 'gun:spectrum', corona: 'gun:dawn', dawn: 'gun:dawn', glimmer: 'gun:glimmer', sunbomb: 'gun:sunbomb', daybreak: 'gun:daybreak',
  pinray: null, petal: null, sunlance: null, solar: null, newsun: null,
  redbolt: 'gun:redbolt', twinred: 'gun:redbolt', burner: 'gun:redbolt', rail: 'gun:rail', railbroad: 'gun:rail', dartlet: 'gun:dartlet', swarmlet: 'gun:dartlet', flock: 'gun:dartlet', saw: 'gun:saw', slug: 'gun:slug', annihilate: 'gun:annihilate', blackray: 'gun:annihilate', shadow: 'gun:shadow', mine: 'gun:mine',
  redhail: null, quiver: null, voidbeam: null, longrail: null, singularity: null,
  comet: 'gun:comet', twincomet: 'gun:comet', dartlight: 'gun:comet', starray: 'gun:comet', arrow: 'gun:arrow', crystal: 'gun:crystal', ram: 'gun:ram', meteor: 'gun:meteor', antler: 'gun:antler', quake: 'gun:stomp', hurl: 'gun:hurl', glitter: 'gun:glitter', skyfall: 'gun:skyfall', songwave: 'gun:songwave', supernova: 'gun:supernova', fallen: 'gun:fallen',
  starhail: null, cometflock: null, aurora: null, gravity: null, starfall: null,
}
/** Shots that are heard when they land. */
const LANDS: Partial<Record<ShotLook, CueName>> = { shell: 'blast', nova: 'hit:nova', spore: 'splash', boil: 'hit:boil', plague: 'hit:plague', barrage: 'blast', gland: 'splash',
  sunfall: 'flash', petal: 'flash', daybreak: 'flash', solar: 'hit:solar', newsun: 'hit:newsun', slug: 'blast', quiver: 'blast', longrail: 'hit:longrail', singularity: 'hit:singularity', meteor: 'crash', cometflock: 'crash', supernova: 'hit:nova', gravity: 'hit:gravity', starfall: 'hit:starfall' }
/** Many of these come down at once. */
const FLOCKS = new Set<ShotLook>(['barrage', 'gland', 'petal', 'quiver', 'cometflock'])
/** One of the many, one of the giants, and a building of each race when it goes. */
const LAST: Record<RaceId, readonly [soldier: CueName, giant: CueName, building: CueName]> = {
  human: ['fall', 'wreck', 'raze'], swarm: ['squish', 'beast', 'rot'], radiant: ['dim', 'shatter', 'smash'], dark: ['fall', 'wreck', 'raze'], meteor: ['chip', 'crumble', 'cavein'],
}
const raceOf = (type: number): RaceId => { const race = UNITS[type]?.race; return race && race !== 'neutral' ? race : 'human' }

/** The steward does these every few seconds, which is no reason to ring a bell each time. */
const CHORES = new Set<CueName>(['build', 'upgrade', 'crown', 'sell', 'siteup', 'order'])

/** What one event of the battle sounds like to the player of `side`; shots and the many dead are heard as a crowd instead. */
export function cueFor({ k, id, a, side }: Fx, own: number): CueName | null {
  const mine = side === own, known = (name: string) => name in CUES ? name as CueName : null
  switch (k) {
    case 'die': return UNITS[a]?.giant ? LAST[raceOf(a)][1] : null
    case 'tower': return known('tower:' + id)
    case 'strike': return known('strike:' + (id === 'colossus' ? 'belt' : id))
    case 'cast': case 'resort': return known(id)
    case 'volley': case 'hatch': return k
    case 'raze': return id === 'core' ? 'corefall' : id === 'turret' ? 'turret' : null
    case 'chest': return 'treasure'
    case 'capture': return mine ? 'capture' : a === own ? 'lost' : 'taken'
    // Nobody misses the sky gun, whoever holds it.
    case 'gift': return mine || id === 'skygun' ? known('gift:' + id) : null
    case 'omen': return known('omen:' + (id === 'colossus' ? 'belt' : id))
    case 'crate': return mine ? k : null
    case 'gate': return mine ? 'gate' : null
    case 'gold': return mine ? 'coin' : null
    case 'upgrade': return mine ? id === 'core' ? 'coreup' : a >= 4 ? 'crown' : 'upgrade' : null
    case 'build': case 'sell': case 'learn': case 'siteup': case 'march': case 'beaten': case 'sally': return mine ? k : null
    case 'raid': case 'hunt': return mine ? 'order' : null
    default: return null
  }
}

/** Listens to one battle and has the orchestra play it, for as long as the player wants sound. */
export class Soundscape {
  private band: Orchestra<CueName> | null = null
  private wait = 0; private beat = 0; private rest = 0
  /** Entries of the two shot logs already heard. */
  private heard = 0; private heavy = 0
  /** Shots a second of each army, and where on the screen they come from. */
  private readonly noise = [0, 0]; private readonly from = [[0, 0], [0, 0]]
  /** What is still in the air. */
  private due: { at: number; name: CueName; x: number; y: number; gain: number }[] = []
  constructor(private readonly battle: Battle, private readonly side: number, private readonly place: (x: number, y: number) => Place, private readonly ask: typeof gameAudio = gameAudio, private readonly loudness?: number) {}
  /** The orchestra on the current output, or none while muted, hidden or before the first press. */
  private get stage() {
    const now = this.ask()
    if (this.band && this.band.out !== now?.output) { this.band.dispose(); this.band = null }
    if (now && !this.band) this.band = new Orchestra<CueName>(now.audio, now.output, CUES, this.loudness)
    return this.band
  }
  play(name: CueName, x?: number, y?: number, pace = 1) { this.stage?.play(name, x === undefined ? HERE : this.place(x, y!), pace) }
  /** One batch of what happened. Entries `from` to `till` are the steward's doing. */
  hear(events: readonly Fx[], pace = 1, from = 0, till = 0) {
    const { stage } = this
    if (!stage || !events.length) return
    const fallen = new Map<CueName, { n: number; e: Fx }>()
    for (const [i, e] of events.entries()) {
      const name = e.k === 'raze' && e.id !== 'core' && e.id !== 'turret' ? LAST[this.battle.sides[e.side as 0 | 1]?.race.id ?? 'human'][2] : cueFor(e, this.side)
      if (name && i >= from && i < till && CHORES.has(name)) { if (this.rest <= 0) { this.rest = 4; this.soft(stage, name, e.x, e.y, .45) } }
      else if (name) stage.play(name, this.place(e.x, e.y), pace)
      // Any of the fallen may stand for the rest.
      else if (e.k === 'die') { const last = LAST[raceOf(e.a)][0], one = fallen.get(last); if (!one) fallen.set(last, { n: 1, e }); else if (Math.random() * ++one.n < 1) one.e = e }
    }
    for (const [name, { n, e }] of fallen) if (Math.random() < .3 + n * .06) this.soft(stage, name, e.x, e.y, Math.min(1.4, .5 + n * .06))
  }
  private soft(stage: Orchestra<CueName>, name: CueName, x: number, y: number, by: number) { const at = this.place(x, y); stage.play(name, { pan: at.pan, gain: at.gain * by }) }
  /** Call every frame: the gunfire of the two armies, whatever lands, and a pulse while the player is on the brink. */
  tick(dt: number, moving: boolean) {
    const { stage, battle } = this, { crowd } = battle
    if (!stage) { this.heard = crowd.log.count; this.heavy = crowd.heavy.count; this.due.length = 0; return }
    const { sky } = battle
    stage.murmur('gale', GALE, moving ? sky.is('dust') && sky.on ? .045 : battle.time > sky.storm ? .02 : 0 : 0); stage.murmur('grumble', GRUMBLE, moving && sky.is('ion') && sky.on ? .03 : 0)
    if (!moving) { for (const { side, race } of battle.sides) stage.murmur('army' + side, BEDS[race.id], 0); return }
    this.wait -= dt; this.beat -= dt; this.rest -= dt
    this.watch()
    if (this.wait <= 0) { const span = .06 - Math.min(0, this.wait); this.wait = .05 + Math.random() * .04; this.pick(stage, span) }
    if (this.due.length) {
      const now = battle.time
      for (const { at, name, x, y, gain } of this.due) if (at <= now) this.soft(stage, name, x, y, gain)
      this.due = this.due.filter(o => o.at > now)
    }
    if (this.beat <= 0 && battle.resortState(this.side as 0 | 1) === null) { this.beat = 1.15; stage.play('heart') }
  }
  /** Shots of buildings: big shells are heard again when they come down. */
  private watch() {
    const { heavy } = this.battle.crowd
    for (let n = Math.max(this.heavy, heavy.count - heavy.size); n < heavy.count; n++) {
      const at = n % heavy.size * SHOT_FIELDS, { data } = heavy, { look } = GUNS[data[at + 8]], name = LANDS[look]
      if (this.due.length >= 40) continue
      if (name) this.due.push({ at: data[at + 6] + data[at + 7], name: look === 'shell' ? 'hit:shell' : name, x: data[at + 3], y: data[at + 4], gain: FLOCKS.has(look) ? .7 : 1 })
      // The turrets of the places.
      else if (look === 'relic') this.due.push({ at: data[at + 6], name: 'gun:relic', x: data[at], y: data[at + 1], gain: .4 + Math.random() * .6 })
    }
    this.heavy = heavy.count
  }
  /** Out of all shots since the last time, one per kind of weapon speaks for the others. */
  private pick(stage: Orchestra<CueName>, span: number) {
    const { log } = this.battle.crowd, { data } = log as ShotLog, seen = new Map<CueName, { n: number; at: number }>(), count = [0, 0], sum = [[0, 0], [0, 0]]
    const first = Math.max(this.heard, log.count - log.size), stride = Math.max(1, Math.ceil((log.count - first) / 240))
    for (let n = first; n < log.count; n += stride) {
      const at = n % log.size * SHOT_FIELDS, name = VOICE[GUNS[data[at + 8]].look], who = data[at + 9]
      if (who < 2) { count[who] += stride; sum[who][0] += data[at] * stride; sum[who][1] += data[at + 1] * stride }
      if (!name) continue
      const one = seen.get(name)
      if (!one) seen.set(name, { n: stride, at }); else { one.n += stride; if (Math.random() * one.n < stride) one.at = at }
    }
    this.heard = log.count
    for (const k of [0, 1]) {
      this.noise[k] += (count[k] / span - this.noise[k]) * .25
      if (count[k]) for (const axis of [0, 1]) this.from[k][axis] += (sum[k][axis] / count[k] - this.from[k][axis]) * .3
    }
    for (const { side, race } of this.battle.sides) stage.murmur('army' + side, BEDS[race.id], Math.min(.05, Math.sqrt(this.noise[side]) * .0016), this.place(this.from[side][0], this.from[side][1]).pan)
    // The rarer a weapon, the more its shots deserve to be heard; three voices at a time are plenty. Most of them are far
    // away and now and then one is close, or the gunfire turns into a wall.
    const turn = [...seen].filter(([name, { n }]) => Math.random() < .3 + CUES[name].rank * .3 + n * .04).map(one => [CUES[one[0]].rank + Math.random() * 1.6, one] as const).sort((a, b) => b[0] - a[0]).slice(0, 3)
    for (const [, [name, { at }]] of turn) {
      this.soft(stage, name, data[at], data[at + 1], .3 + .95 * Math.random() ** 2.4)
      const lands = LANDS[GUNS[data[at + 8]].look]
      if (lands && this.due.length < 40) this.due.push({ at: data[at + 6] + data[at + 7], name: lands, x: data[at + 3], y: data[at + 4], gain: .5 + Math.random() * .4 })
    }
  }
  /** A last cue that may ring out although the battle leaves the page right after it. */
  farewell(name: CueName) {
    const { stage: band } = this
    if (!band) return
    this.band = null; band.play(name); band.still(); setTimeout(() => band.dispose(), 7000)
  }
  dispose() { this.band?.dispose(); this.band = null }
}
