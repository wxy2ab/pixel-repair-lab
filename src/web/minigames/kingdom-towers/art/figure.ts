// Everybody who walks on two legs: a build, a way to carry a weapon, and a few lines of tailoring.
import type { Model } from '../scene/cast'
import { biped, type Build, type Owns } from './moves'
import { Tailor } from './wear'

export const figure = (name: string, build: Build, work: (t: Tailor) => void, girth = 1, own?: Owns): Model => ({ name, rig: biped(build, own), build: f => work(new Tailor(f, build, girth)) })
/** How different peoples are built. Spread them into a build and change what differs. */
export const HUMAN: Partial<Build> = {}
export const GOBLIN: Partial<Build> = { hip: .4, thigh: .2, shin: .17, ankle: .06, shoulder: [0, .22, .15], neck: [.03, .27, 0], arm: .19, fore: .21, hunch: .28 }
export const ORC: Partial<Build> = { hip: .52, thigh: .24, shin: .22, ankle: .07, shoulder: [.02, .33, .27], neck: [.09, .36, 0], arm: .25, fore: .26, hunch: .26, wide: .12 }
export const DWARF: Partial<Build> = { hip: .36, thigh: .17, shin: .15, ankle: .06, shoulder: [0, .27, .2], neck: [.02, .31, 0], arm: .19, fore: .19, wide: .11 }
