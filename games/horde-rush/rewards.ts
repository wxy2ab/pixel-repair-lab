import { ACHIEVEMENTS, readAchievements, type AchievementBook } from './achievements'
import { registerLivery, type Livery, type Paint, type Slot } from '../../src/web/minigames/horde-rush/wardrobe'
import type { Text } from '../../src/web/minigames/horde-rush/types'

const name = (zh:string, en:string):Text => ({zh,en})
export const slots: Record<Slot,Text> = {
  hero:name('英雄战甲','Hero armour'), arrow:name('箭塔','Arrow tower'), flame:name('火焰塔','Flame tower'),
  magic:name('魔法塔','Magic tower'), cannon:name('炮塔','Cannon'), bomb:name('炸弹塔','Bomb tower'),
  holy:name('圣光塔','Holy tower'), core:name('魔法核心','Magic core'), aura:name('英雄光环','Hero aura'), kill:name('击杀特效','Kill effect'),
}
const finishes = [
  ['朝霞','Dawn','#b33151','#ffbb53','#fff09e'],
  ['翠竹','Bamboo','#168566','#bce357','#88ffcf'],
  ['星河','Starfall','#44359d','#f696e6','#c193ff'],
  ['霜雪','Glacier','#69b4ce','#2962a2','#c3fffe'],
  ['玄铁','Blacksteel','#303957','#f2b751','#ffe79a'],
  ['流金','Sunburst','#ca771e','#ffce63','#fff39a'],
  ['海潮','Ocean','#17479d','#61d5ee','#6acaff'],
  ['蔷薇','Rose','#b23e82','#fff3d5','#ffbdda'],
  ['白玉','Jade','#bfe6cc','#128280','#5effed'],
  ['赤焰','Ember','#b54620','#ff9a51','#ffc785'],
]
const articles = [
  name('披风','Mantle'), name('哨楼','Watch'), name('火炉','Brazier'), name('法阵','Spire'), name('铁卫','Guard'),
  name('投石台','Launcher'), name('灯塔','Beacon'), name('水晶','Crystal'), name('星环','Orbit'), name('花火','Sparks'),
]
// Explicit grants survive reordering of the achievement gallery and changes to a translated title.
// Columns match the equipment slots. Every tower's own kill challenge earns a skin for that tower.
const grants = [
  ['departure','chapter1','chapter3','chapter4','chapter2','chapter5','starRoad','whole','starCrown','firstStar'],
  ['brave','captain','rush','commander','noRuin','forward','patient','perfect','lastLight','marshal'],
  ['scout','letter','side2','side4','side1','side3','side5','safeRoad','treasure','archive'],
  ['master','foundation','district','research','wall','sapper','library','academy','spec','six'],
  ['camp','kills-arrow','kills-flame','kills-magic','kills-cannon','kills-bomb','kills-holy','manualMasters','maxSkill','allSkills'],
  ['hero','troops','firstBlood','hero100','troops2000','detonate','hero1000','core','thousand','tenThousand'],
  ['steadfast','bats','ogres','sky','train','siege','bestiary','host','platoon','titans'],
  ['duelist','mini','mini5','mini25','major','major5','major10','chapterBoss','pair','gauntlet'],
  ['hold5','hold2','hold40','hold75','hold10','hold30','hold15','hold100','hold20','hold50'],
  ['normal','easy','gate1','hard','gate2','gate3','unhurried','manual20','untouched','manual10'],
]

export interface Reward extends Paint { id: string; title: Text; theme: Text }
const slotKeys = Object.keys(slots) as Slot[]
export const REWARDS: readonly Reward[] = grants.flatMap((row, i) => row.map((id,j) => {
  const motif = (i * 3 + j) % finishes.length
  const [zh,en,dye,trim,light] = finishes[motif]
  return { id, slot:slotKeys[j], motif, dye, trim, light, theme:name(zh,en),
    title:name(zh + articles[j].zh, en + ' ' + articles[j].en) }
}))
export const rewardById = new Map(REWARDS.map(r=>[r.id,r]))
export const grantById = new Map(ACHIEVEMENTS.map(a=>[a.id,a]))

export type Wardrobe = { claimed: string[]; equipped: string[] }
export type Action = 'claim' | 'claim-all' | 'equip' | 'unequip'
const key = () => 'horde-rush:' + (globalThis.location?.protocol === 'file:' ? 'offline' : 'web') + ':wardrobe-v1'
const memory = new Map<string, Wardrobe>()

export function readWardrobe(book: AchievementBook): Wardrobe {
  const eligible = (id:string) => rewardById.has(id) && !!book.unlocked[id]
  try {
    const saved = memory.get(key()) ?? JSON.parse(localStorage.getItem(key()) ?? '{}')
    const claimed = Array.isArray(saved?.claimed) ? [...new Set<string>(saved.claimed.filter(eligible))] : []
    const equipped = new Map<Slot,string>()
    if (Array.isArray(saved?.equipped)) for (const id of saved.equipped) {
      if (claimed.includes(id)) equipped.set(rewardById.get(id)!.slot,id)
    }
    return { claimed, equipped:[...equipped.values()] }
  } catch { return { claimed:[], equipped:[] } }
}
export function pendingRewards(book: AchievementBook) {
  return REWARDS.filter(r=>book.unlocked[r.id]).length - readWardrobe(book).claimed.length
}

export function changeWardrobe(book: AchievementBook, action: Action, id?: string) {
  const state = readWardrobe(book)
  const item = id && rewardById.get(id)
  if (action === 'claim-all') {
    state.claimed = REWARDS.filter(r=>book.unlocked[r.id]).map(r=>r.id)
  } else if (item && book.unlocked[item.id]) {
    const owned = state.claimed.includes(item.id)
    if (!owned && action === 'claim') state.claimed.push(item.id)
    if (owned && action === 'equip') {
      state.equipped = state.equipped.filter(active=>rewardById.get(active)!.slot !== item.slot)
      state.equipped.push(item.id)
    }
    if (action === 'unequip') state.equipped = state.equipped.filter(active=>active !== item.id)
  }
  try {
    localStorage.setItem(key(), JSON.stringify(state))
    memory.delete(key())
    return {state, saved:true}
  } catch {
    memory.set(key(),state)
    return {state, saved:false}
  }
}

export function equippedLivery(book: AchievementBook) {
  const outfit:Livery = {}
  for (const id of readWardrobe(book).equipped) {
    const item = rewardById.get(id)!
    outfit[item.slot] = item
  }
  return outfit
}
registerLivery(() => equippedLivery(readAchievements()))
