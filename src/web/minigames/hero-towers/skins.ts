import { Color } from 'three'
import { HEROES } from './hero'
import { growthModel } from './heroGrowth'
import { fitHero } from './heroArmory'
import { fitTower } from './towerArmory'
import { dressCastle } from './castleSkins'
import type { Shapes } from './models'
import type { Reward } from './rewards'
import type { TowerKind } from './types'

export const TOWER_MODEL: Record<TowerKind, string> = {
  archer: 'archer', barracks: 'barracks', mage: 'mage', cannon: 'cannon', binding: 'binding', bomb: 'bomb', quake: 'quake',
  fire: 'fire', lightning: 'lightning', necro: 'necro', cavalry: 'stable', ballista: 'ballista', elves: 'elves', elemental: 'elemental',
  rocket: 'rocket', balloon: 'balloon', ratnest: 'ratnest', outriders: 'outriders', sentinel: 'sentinel', watchtower: 'watchtower',
}
const MANTLES = ['mantle-sun', 'mantle-ice', 'mantle-star', 'mantle-leaf', 'mantle-bloom', 'mantle-dragon']
type Part = Shapes[string][string][number]

// Sculta exports colours but not material names. Keep faces, eyes, hair and grips in their original
// shades. The knight's helmet, Rosa's hat and Togo's fur are all dyed, even in the overhead view.
const NATURAL = new Set([
  0xf7c299, 0x211f29, 0xf7c79e, 0xe06626, 0xfaccad, 0x29244d, 0xd6b8ff, 0xf7bd94, 0xf5947a,
  0xf56b24, 0x99f2ff, 0x242647, 0xbd7a3d, 0xc2804f, 0xffbf33, 0x333340, 0xfafaf2, 0x734a2b,
  0x805433, 0xf0e8d1, 0xf7f0d6, 0xfaebb8,
])
const EDGING = new Set([
  0xffbb41, 0xffc74d, 0xf5b84d, 0xe6854d, 0x99e073, 0xf5ebcc, 0xf7edcc, 0x40a6ff, 0xfab83d,
  0xb88042, 0xd97a40, 0x737a8c, 0xa8a8ad, 0xe6dbbd, 0xede3cc, 0xffd642, 0xf0c761,
])
const SHADE = new Set([
  0x9ea8c2, 0x1c8054, 0x4d54e0, 0x788099, 0xdb4d2e, 0x5c3b24, 0x5c5e6b, 0x3d404a, 0x29292e, 0x408540,
])
const HIGHLIGHT = new Set([0xe2ebff, 0x3375eb, 0xf7f7f2, 0xd6dbe6, 0x386bc7, 0x61ad47, 0xccc7bd, 0xf7f5ed])

/** Prepare only the equipped models before ModelLibrary batches their solids and lights. Each
 * scene owns its palette. Original joint positions and indices are shared without mutating them. */
export function skinShapes(source: Shapes, rewards: readonly Reward[]): Shapes {
  if (!rewards.length) return source
  const dressed = { ...source }
  for (const r of rewards) {
    if (r.kind === 'castle') { dressCastle(source, dressed, r.variant); continue }
    const hero = r.hero
    const tower = r.tower
    if (!hero && !tower) continue
    const [main, edge, light] = r.colors.map(color => new Color(color).getHex())
    const dark = new Color(main).multiplyScalar(.46).getHex()
    const pale = new Color(main).lerp(new Color(light), .3).getHex()
    const dye = (model: string, joint: string, part: Part) => {
      const c = part.color
      if (hero && NATURAL.has(c)) return part
      if (tower && (c === 0x1f1a1a || c === 0x241a1c || c === 0x291c1c)) return part
      // The elemental stones indicate the type of the next shot.
      if (part.glow && model === 'elemental') return part
      const color = part.glow ? light
        : joint === 'arm' && c === 0xdbe3f0 ? light
        : EDGING.has(c) ? edge : SHADE.has(c) ? dark : HIGHLIGHT.has(c) ? pale : main
      return { ...part, color }
    }
    const paint = (model: string) => {
      const old = source[model]
      if (!old) return
      const next = dressed[model] = { ...old }
      for (const [joint, parts] of Object.entries(old)) {
        // Preserve specialization colour, mastery insignia and tiny animated crews.
        if (joint === 'trim' || joint === 'master' || joint === 'idle') continue
        next[joint] = parts.map(part => dye(model, joint, part))
      }
      return next
    }
    const adornment = (part: Part) => ({ ...part, color: part.glow ? light : part.metal ? edge : main })
    if (hero) {
      const model = paint(HEROES[hero].model)
      paint(growthModel(hero))
      const mantle = source[MANTLES[r.variant]]?.body
      if (model?.body && mantle) model.body.push(...mantle.map(adornment))
      paint('herodrake')
      fitHero(source, dressed, r)
    } else if (tower) {
      if (paint(TOWER_MODEL[tower])) fitTower(source, dressed, r, TOWER_MODEL[tower])
    }
  }
  return dressed
}
