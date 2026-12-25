// The hosts of the later campaign. From level 21 on a battle has acts, and each act is fought by one host: an army whose
// soldiers all know the same drill. What the drill is good against bounces off, and what it leaves open bites deeper, so a
// defence that held one act has gaps in the next. Which host comes when is decided in acts.ts.
// The hosts come in pairs of opposites. Every tower strikes in one of two ways four times over, and each host has learned
// to live with one of them: no tower is good against both of a pair, and none is bad against both.
import { ENEMY_UNLOCK } from './enemies'
import { RIVAL_UNLOCK, type RivalKind } from './rivals'
import type { Role } from './threat'
import { TOWER_ORDER, TOWERS } from './towers'
import { tx, type Difficulty, type Text, type TowerKind } from './types'

export type Trait = 'steel' | 'magic' | 'heavy' | 'light' | 'single' | 'area' | 'near' | 'far'
export const TRAITS: Record<Trait, { name: Text; other: Trait }> = {
  steel: { name: tx('兵器', 'steel'), other: 'magic' }, magic: { name: tx('法术', 'magic'), other: 'steel' },
  heavy: { name: tx('重击', 'heavy'), other: 'light' }, light: { name: tx('轻击', 'light'), other: 'heavy' },
  single: { name: tx('单点', 'single-target'), other: 'area' }, area: { name: tx('范围', 'area'), other: 'single' },
  near: { name: tx('近身', 'close'), other: 'far' }, far: { name: tx('远射', 'ranged'), other: 'near' },
}
/** How each tower strikes: iron or spell, one big blow or many small ones, one enemy or a patch of ground, from afar or close
 * up. Towers that belong to a place have their own crew, whom no drill bothers. */
export const STRIKES: Partial<Record<TowerKind, readonly [Trait, Trait, Trait, Trait]>> = {
  archer: ['steel', 'light', 'single', 'far'], barracks: ['steel', 'light', 'single', 'near'],
  mage: ['magic', 'heavy', 'single', 'far'], cannon: ['steel', 'heavy', 'area', 'far'],
  binding: ['magic', 'light', 'single', 'near'], bomb: ['steel', 'heavy', 'area', 'far'],
  lightning: ['magic', 'light', 'area', 'far'], ballista: ['steel', 'heavy', 'single', 'far'],
  fire: ['magic', 'light', 'area', 'near'], quake: ['steel', 'heavy', 'area', 'near'],
  elves: ['steel', 'light', 'single', 'near'], cavalry: ['steel', 'heavy', 'single', 'near'],
  necro: ['magic', 'light', 'single', 'near'], elemental: ['magic', 'heavy', 'single', 'far'],
  rocket: ['steel', 'heavy', 'single', 'far'], balloon: ['steel', 'heavy', 'area', 'far'],
  ratnest: ['steel', 'light', 'area', 'near'], outriders: ['steel', 'light', 'single', 'far'],
}

export type HostKind = 'iron' | 'spellbane' | 'colossus' | 'softhand' | 'swarm' | 'gale' | 'shade' | 'pike' | 'ironwing' | 'moth'

export interface HostDef {
  name: Text
  /** What its men practise. The banner over the road shows its crest. */
  drill: Text
  /** Why some towers do little against it, and why others do more. */
  proof: Text
  open: Text
  color: string
  /** The way of striking it has learned to live with. Towers that strike so do little, and all the others find the gap. */
  against: Trait
  /** How a blunted shot fails: a hide lets part of every blow through, a dodge makes most of them miss. A miss does not care
   * how small the target is, so it also stops the big bolt that would kill a rat ten times over. */
  way: 'hide' | 'dodge'
  /** Who takes the places of ordinary troops, by what those do in the column. The later ones are preferred once unlocked. */
  ranks: Partial<Record<Role, string[]>>
  /** The specialists who march under this banner. */
  rivals: RivalKind[]
  /** It fights in the air, so towers that only reach the ground cannot touch it. */
  sky?: boolean
}

export const HOSTS: Record<HostKind, HostDef> = {
  iron: {
    name: tx('铁甲军团', 'Iron Host'), drill: tx('铁壁阵', 'Iron Wall'), color: '#9fb4c8', way: 'hide', against: 'steel',
    proof: tx('从头到脚都是厚甲，箭矢、刀枪和炮弹落上去只溅起火星。', 'Plate from head to foot: arrows, blades and shells only strike sparks.'),
    open: tx('铁甲挡不住热和电，火焰、雷电和法术隔着甲也伤人。', 'Plate stops neither heat nor lightning, and spells go straight through it.'),
    ranks: { swarm: ['scarab'], fast: ['knight'], body: ['knight'], heavy: ['golem', 'aegis'] },
    rivals: ['pavise', 'harpooner', 'testudo'],
  },
  spellbane: {
    name: tx('破法军团', 'Spellbane Host'), drill: tx('禁咒阵', 'Hush'), color: '#c79bff', way: 'hide', against: 'magic',
    proof: tx('盾和袍子上写满禁咒，法球、火焰、雷电、锁链和亡灵一沾就散。', 'Shields and robes are covered in counter-spells: orbs, flames, storms, chains and the risen fall apart as they touch them.'),
    open: tx('禁咒管不了铁和石头，箭、炮弹和刀剑照样要命。', 'Counter-spells do not stop iron and stone: arrows, shells and blades kill as ever.'),
    ranks: { swarm: ['gremlin'], fast: ['hexhunter'], body: ['hexhunter'], heavy: ['hexhunter', 'bloodlord'] },
    rivals: ['copperman', 'salamander', 'mirrormage'],
  },
  colossus: {
    name: tx('巨像军团', 'Colossus Host'), drill: tx('厚皮阵', 'Thick Hide'), color: '#d79a6a', way: 'hide', against: 'light',
    proof: tx('皮糙肉厚，箭、短刀、火苗、电弧、锁链和小老鼠只当挠痒。', 'Hides like walls: arrows, short blades, flames, sparks, chains and rats only tickle.'),
    open: tx('个头大就躲不开重击，重弩、炮弹、炸弹、法球和骑兵冲锋一下是一下。', 'Too big to miss: heavy bolts, shells, bombs, orbs and charging horses land with their full weight.'),
    ranks: { fast: ['troll'], body: ['troll'], heavy: ['troll', 'mosshulk', 'hurler'] },
    rivals: ['ironhide', 'puppet'],
  },
  softhand: {
    name: tx('化劲军团', 'Softhand Host'), drill: tx('化劲阵', 'Soft Hand'), color: '#ffcf66', way: 'hide', against: 'heavy',
    proof: tx('越重的一击越容易被卸开，重弩、炮弹、法球、震波和冲锋都使不上劲。', 'The heavier the blow, the easier it is turned aside: bolts, shells, orbs, tremors and charges go to waste.'),
    open: tx('连绵不断的小攻击卸不完，箭雨、火焰、电弧和刀剑一直往下磨。', 'Nobody turns aside a hundred small ones: arrows, flames, sparks and blades wear it down.'),
    ranks: { swarm: ['legionary'], fast: ['orc'], body: ['orc'], heavy: ['orc'] },
    rivals: ['softfist', 'swordsaint'],
  },
  swarm: {
    name: tx('虫潮军团', 'Swarm Host'), drill: tx('散沙阵', 'Loose Sand'), color: '#c9d65a', way: 'dodge', against: 'single',
    proof: tx('人多又散得开，一次只瞄一个的塔多半落空，士兵也顾此失彼。', 'Many, and well spread out: towers that aim at one of them mostly miss, and soldiers never know whom to hold.'),
    open: tx('再散也躲不开一大片，炮弹、炸弹、火和闪电一扫就倒一排。', 'Nobody dodges a whole patch of ground: shells, bombs, fire and lightning mow down a row at a time.'),
    ranks: { swarm: ['rat', 'legionary'], fast: ['grunt'], body: ['grunt', 'skeleton'], heavy: ['skeleton'] },
    rivals: ['vaulter', 'badger'],
  },
  gale: {
    name: tx('疾风军团', 'Gale Host'), drill: tx('疾风阵', 'Gale'), color: '#66e0c0', way: 'dodge', against: 'area',
    proof: tx('跑得比炮弹落地还快，炮弹、炸弹、火焰和震波多半落在身后，电弧的下一跳也追不上。', 'Faster than a falling shell: shots, bombs, flames and tremors mostly land behind it, and lightning finds nobody to leap to.'),
    open: tx('再快也甩不掉盯住它的人，箭矢、法球、火箭和骑兵认准一个就追到底。', 'Speed does not shake off those who pick one and stay on it: arrows, orbs, rockets and riders.'),
    ranks: { swarm: ['rat'], fast: ['boarrider', 'spider'], body: ['wolf', 'spider'], heavy: ['boarrider'] },
    rivals: ['vaulter', 'badger', 'sapper'],
  },
  shade: {
    name: tx('幽影军团', 'Shade Host'), drill: tx('无影阵', 'No Shadow'), color: '#8f93d8', way: 'dodge', against: 'far',
    proof: tx('身影忽实忽虚，从远处瞄准的箭、弩、炮弹、法球和闪电多半穿影而过。', 'Now solid, now smoke: arrows, bolts, shells, orbs and lightning aimed from afar mostly go through them.'),
    open: tx('贴到身边就没处躲，士兵、锁链、火焰和震波都打得实。', 'Up close there is nowhere to hide: soldiers, chains, flames and tremors all land.'),
    ranks: { swarm: ['skeleton'], fast: ['spider'], body: ['skeleton'], heavy: ['bloodlord'] },
    rivals: ['nightwalker'],
  },
  pike: {
    name: tx('长枪军团', 'Pike Host'), drill: tx('枪林阵', 'Forest of Pikes'), color: '#f08a6c', way: 'hide', against: 'near',
    proof: tx('长枪如林，步兵和骑兵近不了身，锁链、火苗和老鼠被枪杆拨开，枪尾一顿，震波也散了。', 'Pikes as thick as a wood: no man or horse gets close, shafts sweep chains, flames and rats aside, and planted butts still the ground.'),
    open: tx('枪再长也够不着远处，箭、弩、炮弹、法球和火箭只管往人堆里打。', 'No pike reaches that far: arrows, bolts, shells, orbs and rockets simply fall among them.'),
    ranks: { swarm: ['pikeling'], fast: ['grunt'], body: ['orc'], heavy: ['orc', 'mosshulk'] },
    rivals: ['vaulter', 'titan', 'exorcist'],
  },
  ironwing: {
    name: tx('铁羽军团', 'Ironwing Host'), drill: tx('铁翼阵', 'Iron Wing'), color: '#7fc4ff', way: 'hide', sky: true, against: 'steel',
    proof: tx('铁羽合拢，箭、弩和火箭全被弹开。飞在天上，只打地面的塔够不着。', 'Folded iron feathers turn arrows, bolts and rockets. Towers that only hit the ground cannot reach it.'),
    open: tx('铁羽引雷又传热，法术、雷电和火焰专打它。', 'Iron feathers draw lightning and carry heat: spells, storms and flames bring it down.'),
    ranks: { swarm: ['crow'], fast: ['bat'], body: ['gargoyle'], heavy: ['gargoyle'] },
    rivals: ['ironwing'],
  },
  moth: {
    name: tx('月蛾军团', 'Moonmoth Host'), drill: tx('蛾粉阵', 'Moth Dust'), color: '#e6c6ff', way: 'hide', sky: true, against: 'magic',
    proof: tx('满天蛾粉会吸走法力，法术、雷电和火焰到了跟前就暗下去。只打地面的塔够不着。', 'Dust in the air drinks magic: spells, lightning and flames dim before they arrive. Towers that only hit the ground cannot reach it.'),
    open: tx('蛾翼又薄又脆，箭、弩和火箭一穿就破。', 'Moth wings are thin: arrows, bolts and rockets tear them.'),
    ranks: { swarm: ['crow'], fast: ['bat'], body: ['bat'], heavy: ['bat', 'wyvern'] },
    rivals: ['spellmoth', 'kite'],
  },
}
export const HOST_ORDER = Object.keys(HOSTS) as HostKind[]

export type Standing = 'blunt' | 'answer' | 'plain'
const STANDING = Object.fromEntries(HOST_ORDER.map(host => [host, Object.fromEntries(TOWER_ORDER.map(tower => [tower,
  STRIKES[tower]!.includes(HOSTS[host].against) || (HOSTS[host].sky && TOWERS[tower].targets === 'ground') ? 'blunt' : 'answer']))])) as Record<HostKind, Partial<Record<TowerKind, Standing>>>
/** How a tower does against a host. Those that cannot reach the sky are no use against one that flies. */
export const standing = (host: HostKind, tower: TowerKind): Standing => STANDING[host][tower] ?? 'plain'

/** What is left of a blunted tower's damage, and how much more one does that finds the gap. The first levels with hosts
 * teach the idea, so there a wrong tower is still half a tower. */
export function drillOf(n: number, difficulty: Difficulty): { blunt: number; answer: number } {
  const stage = n < 29 ? 0 : n < 57 ? 1 : 2
  return {
    blunt: { easy: [.65, .45, .4], normal: [.5, .25, .2], hard: [.45, .23, .18], expert: [.4, .21, .16] }[difficulty][stage],
    answer: { easy: 1.5, normal: 1.4, hard: 1.36, expert: 1.33 }[difficulty],
  }
}
/** A host's leader knows the drill too, but he is too big to hide behind it altogether. */
export const LEADER = .5
/** Whoever takes down a tower that this host shrugs off and puts up one it cannot stand builds it by the scouts' drawing of
 * the gap in the drill. Until the act is over that tower does as much more again. */
export const FITTED = 1.5

/** Whether every specialist and every rank of a host has been introduced by this level. */
export const fielded = (host: HostKind, n: number) => {
  const h = HOSTS[host], known = (kind: string) => (ENEMY_UNLOCK[kind] ?? 1) <= n
  return Object.values(h.ranks).every(list => list.some(known)) && h.rivals.some(kind => RIVAL_UNLOCK[kind] <= n)
}
