// The nine heroes. Each has a file of its own; here they are put together.
import type { HeroId, HeroSkillId } from '../../../hero-towers/hero'
import type { Model } from '../../scene/cast'
import type { HeroMaker, Skin } from '../kin'
import type { ClipName } from '../moves'
import { beastcaller } from './beastcaller'
import { dragonlord } from './dragonlord'
import { engineer } from './engineer'
import { flameblade } from './flameblade'
import { knight } from './knight'
import { priestess } from './priestess'
import { ranger } from './ranger'
import { shadowlord } from './shadowlord'
import { sorceress } from './sorceress'

/** The same dress always gives the same model: its shapes and motions are made only once. */
const kept = (make: HeroMaker): HeroMaker => { const all = new Map<string, Model>(); return (skin?: Skin) => { const key = skin ? [skin.main, skin.edge, skin.light, skin.variant].join() : ''; let model = all.get(key); if (!model) all.set(key, model = make(skin)); return model } }
export const HEROES_: Record<HeroId, HeroMaker> = {
  knight: kept(knight), ranger: kept(ranger), sorceress: kept(sorceress), engineer: kept(engineer), priestess: kept(priestess), beastcaller: kept(beastcaller), flameblade: kept(flameblade), dragonlord: kept(dragonlord), shadowlord: kept(shadowlord),
}

/** The motion that belongs to each skill. */
export const DEEDS: Record<HeroSkillId, ClipName> = {
  whirlwind: 'hit3', meteor: 'cast', reinforce: 'shout', rally: 'shout', starCharge: 'leap', oathwall: 'cast',
  arrowRain: 'cast', snare: 'hit2', piercing: 'hit', eagleEye: 'shout', galeVolley: 'hit3', falcon: 'shout',
  frostNova: 'cast', firestorm: 'cast', chainLightning: 'hit', timeWarp: 'cast', icelock: 'cast', starGate: 'cast',
  dynamite: 'cast', turret: 'hit', ironGuard: 'shout', overclock: 'shout', gearUp: 'shout', minefield: 'cast',
  smite: 'hit', sanctuary: 'cast', angels: 'cast', blessing: 'cast', conversion: 'hit', dawnHymn: 'cast',
  wolfPack: 'shout', bear: 'shout', roar: 'shout', wildCall: 'shout', stampede: 'cast', bearForm: 'shout',
  emberCut: 'hit', cinderfall: 'cast', fireDance: 'hit3', bloodOath: 'shout', flashfire: 'leap', emberburst: 'cast',
  wingRush: 'hit', skyDive: 'leap', wyrmFire: 'cast', stormCry: 'shout', drakePatrol: 'cast', skyLances: 'cast',
  soulLink: 'cast', nightGuard: 'cast', darkSeal: 'cast', eclipse: 'cast', fateThreads: 'cast', deadMarch: 'hit3',
  dragon: 'shout',
}
