// What really happens in a battle, told while it happens, whether anybody draws it or not. Tasks, achievements, reports and the
// messages of the story all live on these facts and on nothing else. Whoever listens must never touch the battle or its dice:
// with and without a witness a battle runs the same to the last bit.
import type { Site } from './contest'
import type { Struct } from './engine'
import type { Dome, Wave } from './fields'
import type { Owner, Side, Weapon } from './types'

/** Why somebody is being hurt, where the weapon alone does not say: the round of a volley, a shot that a mirror has sent back, a tactic,
 * whoever breaks out of the ground, a body that bursts, a stomp, a charge, the gift of the Meteor Kin, a flier that crashes, spikes, a thrown
 * body that lands, a wave or a ray, a body that runs into others, a blow that rebounds off a shield. */
export const PLAINLY = 0, VOLLEY = 1, MIRRORED = 2, TACTIC = 3, SURFACING = 4, BURSTING = 5, STOMPING = 6, CHARGING = 7, FALLING = 8, CRASHING = 9, SPIKES = 10, HURLING = 11, WAVING = 12, BOWLING = 13, REBOUNDING = 14
/** How a group gets onto the field: out of a camp, through a captured gate, with a tactic, out of the gathered eggs, out of a capsule, from a place, out of its
 * mother or its larger self, or because the task sends it. */
export type Coming = 'camp' | 'gate' | 'tactic' | 'eggs' | 'capsule' | 'place' | 'brood' | 'split' | 'task'
export type Mending = 'medic' | 'nano' | 'tactic' | 'wave' | 'reap'

/** Listens to nothing. Whoever is interested in something overrides it. Bodies are named by their slot in the crowd, buildings by themselves. */
export class Witness {
  // ---- bodies
  /** Somebody stands on the field now; `group` says a moment later where he came from. */
  came(_i: number) {}
  /** `from` is the building or the place they came from, or the body, or -1. */
  group(_how: Coming, _side: Owner, _list: readonly number[], _from: number, _id: string) {}
  /** A blow, a shot or a blast has met somebody. What it met is `FLESH`, `HALO` or `SHIELD`, then what each of the three has lost. */
  hurt(_j: number, _by: number, _side: number, _weapon: Weapon | null, _met: number, _flesh: number, _halo: number, _guard: number) {}
  /** Harm that comes a little at a time: burning ground, a hole, flames. */
  worn(_j: number, _side: number, _amount: number) {}
  /** Somebody is pushed. Whose push it is stands in `by` and `bySide`, except for a blow that rebounds: then it is the author's. */
  shoved(_j: number) {}
  /** Somebody has lost his footing: 1 thrown through the air, 2 knocked over. Who did it stands in `by` and `bySide` already. */
  thrown(_j: number, _how: 1 | 2) {}
  /** A flying or sliding body has run into somebody who stood there. */
  bowled(_i: number, _j: number) {}
  /** Over the edge of the world. */
  brink(_i: number) {}
  /** Down on the ground again after a flight. */
  landed(_i: number) {}
  /** Somebody has fallen, told before anything else happens because of it. */
  fell(_i: number) {}
  mended(_i: number, _amount: number, _how: Mending, _by: number) {}
  revived(_i: number, _by: number) {}
  /** Somebody fights for the other side now, or, with `back`, for his own again. */
  turned(_i: number, _from: Side, _side: Side, _by: number, _back: boolean) {}
  frozen(_j: number, _by: number, _seconds: number) {}
  /** The ring of a radar has lit up somebody unseen. */
  revealed(_j: number, _side: Side) {}
  /** Uses what it has been drilled in. */
  skill(_i: number, _rank: number) {}
  /** The mirror `j` has sent back what `by` has shot. */
  reflected(_j: number, _by: number) {}
  /** Something has gone off and has hurt so many enemies at once. */
  blast(_weapon: Weapon | null, _side: number, _by: number, _hits: number, _x: number, _y: number) {}
  /** A wave or a ray has run its way and has met so many enemies. */
  rolled(_wave: Wave) {}
  /** A charge has hit its so-and-so-manieth body. */
  ran(_i: number, _j: number, _count: number) {}
  /** Pillars have lifted a tank or a giant off the ground. */
  caged(_i: number, _foe: number) {}

  // ---- domes and gifts
  /** What a dome has kept off whoever stands below. */
  absorbed(_dome: Dome, _amount: number) {}
  /** The gift of a race has come into its own. */
  gift(_side: Side, _kind: string) {}

  // ---- buildings and orders
  built(_s: Struct) {}
  raised(_s: Struct) {}
  sold(_s: Struct) {}
  /** `by` is the side that did it. */
  razed(_s: Struct, _by: number) {}
  /** A building or a core has lost so much of its strength to that side, by the kind of unit or -1. */
  struck(_s: Struct, _amount: number, _by: number, _type: number) {}
  /** A camp begins to change over, or has done so. Told of the squad it has already, it stays as it is after all. */
  retooling(_s: Struct, _crew: number) {}
  retooled(_s: Struct, _before: number) {}
  learned(_s: Struct, _id: string) {}
  scanned(_s: Struct, _side: Side) {}
  /** `deed` is the number of this one cast; whatever it does later carries it. */
  cast(_side: Side, _id: string, _x: number, _y: number, _deed: number) {}
  /** The sky does something: whatever makes this one special comes over the field. */
  omen(_id: string) {}
  /** Somebody has opened a capsule. */
  opened(_side: Side, _prize: string) {}

  // ---- places
  /** Somebody else holds a place now. */
  captured(_site: Site, _before: Owner) {}
  /** An expedition has been beaten off. */
  repelled(_site: Site, _side: Side) {}
  fortified(_site: Site) {}
  /** A place gives what it has gathered. */
  yielded(_site: Site, _side: Side) {}

  /** It is decided: a core has fallen, the gate is charged, the star has burnt a core down, or the task has said so. */
  over(_winner: Side, _how: 'core' | 'hold' | 'burnt' | 'task') {}
}

/** Passes everything on to several listeners, in their order. */
export class Relay extends Witness {
  ears: Witness[] = []
}
type Say = (...told: unknown[]) => void
for (const name of Object.getOwnPropertyNames(Witness.prototype)) if (name !== 'constructor') Object.defineProperty(Relay.prototype, name, { value(this: Relay, ...told: unknown[]) { for (const ear of this.ears) (ear as unknown as Record<string, Say>)[name](...told) } })
