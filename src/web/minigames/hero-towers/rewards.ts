import { readJournal, type Journal } from './achievements'
import { AURAS, KILLS } from './finisherCatalog'
import type { FounderId, HeroId } from './hero'
import { mine } from './realm'
import { tx, type Text, type TowerKind } from './types'

export type RewardKind = 'hero' | 'tower' | 'castle' | 'kill' | 'aura'
type Palette = readonly [string, string, string]
export interface Reward {
  /** Stable ID shared with the achievement that grants this appearance. */
  id: string
  kind: RewardKind
  hero?: FounderId
  tower?: TowerKind
  variant: number
  colors: Palette
  name: Text
}

const colors: Palette[] = [
  ['#cc3734','#ffb542','#fff1a4'], ['#337bcf','#98edff','#f3ffff'],
  ['#713bc1','#f8c266','#e7a6ff'], ['#0c947e','#d1e674','#87ffec'],
  ['#e95e99','#ffefde','#ffd26c'], ['#33314f','#f9b533','#ff763d'],
]
// Art direction is keyed to the original achievement, independent of balance and progression.
const legendary = new Set([
  'clears-80','expertWins-1','sides-10','endless-35','stars-120','bossKinds-25','endlessLanes-10',
  'towerKinds-18','ferry-1','trials-10','biomes-8','victors-6','level-20',
  'fewTypes-1','training-50','hardWins-5','steady-1','bareHands-1','variety-8','bosses-50',
  'trinity-3','endlessGreatRun-3','skyDuel-1','endless-50','endlessExpert-10',
])
export const isLegendary = (item:Reward) => legendary.has(item.id)
export const SKIN_THEMES = [
  tx('日轮','Sunwheel'), tx('霜晶','Rime'), tx('星月','Moonfall'),
  tx('荆棘','Wildthorn'), tx('落樱','Blossom'), tx('龙翼','Dragonwing'),
]
// Motifs are independent of paint. A blue fire tower, for example, casts a pair of spectral wings.
const motifs: Record<string,number> = {
  'spiders-150':3, 'upgrades-100':0, 'hardWins-5':5, 'steady-1':5, 'stone-1':1,
  'endless-50':0, 'endlessExpert-10':2, 'training-50':2, 'launch-20':4, 'skyDuel-1':0,
  'gathered-500':0, 'fortress-1':5, 'endless-10':1, 'kinds-40':0, 'riders-25':0,
}
export const skinTheme = (item:Reward) => item.hero ? item.variant :
  motifs[item.id] ?? Math.max(0, colors.findIndex(c => c[0] === item.colors[0]))
type Skin = [id: string, zh: string, en: string]
function hero(hero: FounderId, skins: Skin[]): Reward[] {
  return skins.map(([id, zh, en], variant) => ({id, kind:'hero', hero, variant, name:tx(zh,en), colors:colors[variant]}))
}
function tower(tower: TowerKind, ...skins: [...Skin, number][]): Reward[] {
  return skins.map(([id, zh, en, palette], variant) => ({id, kind:'tower', tower, variant, name:tx(zh,en), colors:colors[palette]}))
}
function castle(...looks: [...Skin, ...Palette][]): Reward[] {
  return looks.map(([id, zh, en, ...paint], variant) => ({id, kind:'castle', variant, name:tx(zh,en), colors:paint}))
}
function effects(kind: 'kill' | 'aura', ids: string[]): Reward[] {
  const styles = kind === 'kill' ? KILLS : AURAS
  return ids.map((id, variant) => ({id, kind, variant, ...styles[variant]}))
}

// Explicit achievement IDs keep ownership stable. Rebuild the thumbnail sheet after visual or order changes.
export const REWARDS: Reward[] = [
  ...hero('knight', [
    ['clears-1','赤日誓卫','Suncrest Guard'],
    ['whirlwind-10','寒川之刃','Frostblade'],
    ['duelist-1','星陨骑士','Starfall Knight'],
    ['heroKills-100','森林巡卫','Greenwood Guard'],
    ['apple-1','花开果园','Orchard Bloom'],
    ['clears-80','黑曜王卫','Obsidian Guard'],
  ]),
  ...hero('ranger', [
    ['critical-100','焰翎神射','Flamefeather'],
    ['flying-100','雪隼','Frost Falcon'],
    ['expertWins-1','逐月猎手','Moon Chaser'],
    ['arrowRain-8','青叶游侠','Verdant Scout'],
    ['sides-10','春信使者','Spring Courier'],
    ['endless-35','玄羽猎鹰','Blackwing'],
  ]),
  ...hero('sorceress', [
    ['kills-1000','余烬织者','Ember Weaver'],
    ['endless-20','极光使者','Aurora'],
    ['timeWarp-3','紫夜观星人','Stargazer'],
    ['casts-100','翡翠秘法','Jade Mystic'],
    ['stars-120','织梦蔷薇','Rose Reverie'],
    ['bossKinds-25','永夜女王','Night Eternal'],
  ]),
  ...hero('engineer', [
    ['siege-300','熔炉之心','Foundry Heart'],
    ['unjam-10','冰河机师','Glacier Smith'],
    ['endlessLanes-10','雷云发明家','Stormwright'],
    ['overclock-3','铜绿齿轮','Verdigris'],
    ['repairs-5','桃花木匠','Peachwright'],
    ['towerKinds-18','龙铸大师','Dragonforged'],
  ]),
  ...hero('priestess', [
    ['healer-30','曙光祷言','Daybreak Hymn'],
    ['noDeath-1','雪境圣歌','Snowfall Carol'],
    ['angels-5','星月神谕','Astral Oracle'],
    ['level-10','新芽礼赞','Hymn of Spring'],
    ['ferry-1','莲灯引路','Lantern Keeper'],
    ['trials-10','日蚀之冠','Eclipse Crown'],
  ]),
  ...hero('beastcaller', [
    ['clears-40','赤鬃狮王','Redmane'],
    ['biomes-8','北境白熊','Polar Bear'],
    ['heroKills-1000','暮色狼魂','Twilight Wolf'],
    ['wildCall-3','林海之主','Wildwood King'],
    ['victors-6','绯羽灵鹿','Blossom Stag'],
    ['level-20','金角兽王','Golden Horn'],
  ]),
  ...tower('archer', ['built-10','青翎哨塔','Jayfeather',3], ['early-30','夕照飞矢','Sunset Volley',0]),
  ...tower('barracks', ['mini-1','狮心营','Lionheart',0], ['walls-20','霜峰卫所','Frostpost',1]),
  ...tower('mage', ['endless-10','深海秘典','Ocean Grimoire',1], ['summoners-20','紫晶回廊','Amethyst Hall',2]),
  ...tower('cannon', ['great-1','赤铜要塞','Copper Keep',0], ['armor-150','玄冰重炮','Frost Howitzer',1]),
  ...tower('binding', ['spiders-150','紫藤花架','Wisteria',2], ['upgrades-100','金丝牢笼','Gilded Cage',5]),
  ...tower('bomb', ['waveKills-100','火药工坊','Powderworks',0], ['fewTypes-1','糖果烟花','Candy Fireworks',4]),
  ...tower('lightning', ['trials-1','风暴尖塔','Stormspire',1], ['rush-5','金色霹雳','Thunderbolt',5]),
  ...tower('ballista', ['built-200','翡翠猎场','Jade Hunt',3], ['training-50','白银弩台','Silver Siege',1]),
  ...tower('fire', ['clears-12','炽焰灯楼','Blazing Beacon',0], ['hardWins-5','幽蓝心火','Ghostflame',2]),
  ...tower('quake', ['stone-1','金晶矿脉','Gold Vein',5], ['steady-1','黑岩地心','Obsidian Core',0]),
  ...tower('elves', ['bareHands-1','风铃木','Windchime',3], ['variety-8','银月林地','Moonwood',2]),
  ...tower('cavalry', ['riders-25','绯红铁骑','Scarlet Riders',4], ['fortress-1','苍蓝旗队','Azure Lancers',1]),
  ...tower('necro', ['inspect-1','灵灯墓园','Wisp Lantern',3], ['bosses-50','血月地宫','Bloodmoon',0]),
  ...tower('elemental', ['trinity-3','流光水晶','Prism Spire',2], ['kinds-40','彩虹之井','Rainbow Well',3]),
  ...tower('rocket', ['specs-10','逐日飞梭','Sunchaser',0], ['endlessGreatRun-3','星海远征','Star Voyager',2]),
  ...tower('balloon', ['launch-20','云端花园','Sky Garden',4], ['skyDuel-1','破晓巡航','Dawn Patrol',1]),
  ...tower('ratnest', ['rats-50','莓果地窖','Berry Cellar',4], ['gathered-500','蜜糖仓库','Honey Vault',5]),
  ...tower('outriders', ['endless-50','日落荒原','Amber Plains',3], ['endlessExpert-10','夜行金骑','Midnight Riders',5]),
  ...effects('kill', [
    'kills-100', 'burst-20', 'chain-5', 'wood-25', 'spirits-50', 'kills-10000', 'phoenix-1', 'dragonKing-1',
    'demonKing-1', 'final-1', 'burst-40', 'burst-8', 'endlessGreat-1', 'double-1', 'alchemy-1', 'kills-50000',
  ]),
  ...effects('aura', [
    'flawless-1', 'stars-30', 'harvestSet-3', 'crystal-1', 'stars-240', 'endless-5',
    'lastLife-1', 'wallKinds-6', 'sides-1', 'spellbook-4', 'comeback-1', 'dragon-1',
  ]),
  ...castle(
    ['castle-1','鎏金堡','Gilded Keep','#ffb926','#c4242f','#fffbd8'],
    ['castle-2','琉璃宫','Jade Palace','#0ea47e','#ffd35c','#c9fff0'],
    ['castle-3','云上童话','Storybook Castle','#ff83ba','#8fdcff','#fff3f7'],
  ),
]
export const REWARD_BY_ID = new Map(REWARDS.map(r => [r.id,r]))
export const rewardSlot = (r: Reward) => r.hero ?? r.tower ?? r.kind
export type Wardrobe = {claimed: string[]; equipped: string[]}
export const WARDROBE_KEY = 'hero-towers:beacons:wardrobe'
let temporary: Wardrobe | undefined

export function readWardrobe(journal: Journal = readJournal()): Wardrobe {
  let raw = temporary
  try { raw ??= JSON.parse(localStorage.getItem(mine(WARDROBE_KEY)) ?? 'null') } catch { /* Leave the original record alone until a player changes an outfit. */ }
  const valid = (id: string) => REWARD_BY_ID.has(id) && Object.hasOwn(journal.unlocked, id)
  const claimed = new Set<string>(Array.isArray(raw?.claimed) ? raw.claimed.filter(valid) : [])
  const equipped = new Map<string, string>()
  if (Array.isArray(raw?.equipped)) for (const id of raw.equipped) {
    if (claimed.has(id)) equipped.set(rewardSlot(REWARD_BY_ID.get(id)!), id)
  }
  return {claimed:[...claimed], equipped:[...equipped.values()]}
}

export function changeWardrobe(action: 'claim' | 'claim-all' | 'equip' | 'unequip', id?: string) {
  const journal = readJournal()
  const state = readWardrobe(journal)
  const reward = id && REWARD_BY_ID.get(id)
  if (action === 'claim-all') {
    state.claimed = REWARDS.filter(r => Object.hasOwn(journal.unlocked, r.id)).map(r => r.id)
  } else if (reward && Object.hasOwn(journal.unlocked, reward.id)) {
    const owned = state.claimed.includes(reward.id)
    if (!owned && action === 'claim') state.claimed.push(reward.id)
    if (owned && action === 'unequip') state.equipped = state.equipped.filter(k => k !== reward.id)
    if (owned && action === 'equip') {
      state.equipped = state.equipped.filter(k => rewardSlot(REWARD_BY_ID.get(k)!) !== rewardSlot(reward))
      state.equipped.push(reward.id)
    }
  }
  try {
    localStorage.setItem(mine(WARDROBE_KEY), JSON.stringify(state))
    temporary = undefined
  } catch { temporary = state }
  return {state, saved:!temporary}
}

// This is the only interface the battle renderer needs. Loadouts never enter the fixed-step simulation or its replay.
export function equippedRewards() {
  const out: { heroes:Partial<Record<HeroId,Reward>>; towers:Partial<Record<TowerKind,Reward>>; castle?:Reward; kill?:Reward; aura?:Reward } = {heroes:{}, towers:{}}
  for (const id of readWardrobe().equipped) {
    const item = REWARD_BY_ID.get(id)!
    if (item.hero) out.heroes[item.hero] = item
    else if (item.tower) out.towers[item.tower] = item
    else if (item.kind === 'castle' || item.kind === 'kill' || item.kind === 'aura') out[item.kind] = item
  }
  return out
}
