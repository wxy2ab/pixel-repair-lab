import { armed, BAND, compose, foray, heft, raided, Score, stout, swell, type Beat, type Group, type LevelDef } from '../../src/web/minigames/horde-rush/levels'
import type { Topology } from '../../src/web/minigames/horde-rush/maps'
import type { BuildKind } from '../../src/web/minigames/horde-rush/tech'
import { Rng } from '../../src/web/minigames/horde-rush/rng'
import { chapters, mission, storyDef, type Mission } from './campaign'
import d0 from '../../levels/minigames/horde-rush-story/51.json'
import d1 from '../../levels/minigames/horde-rush-story/52.json'
import d2 from '../../levels/minigames/horde-rush-story/53.json'
import d3 from '../../levels/minigames/horde-rush-story/54.json'
import d4 from '../../levels/minigames/horde-rush-story/55.json'
import d5 from '../../levels/minigames/horde-rush-story/56.json'
import d6 from '../../levels/minigames/horde-rush-story/57.json'
import d7 from '../../levels/minigames/horde-rush-story/58.json'
import d8 from '../../levels/minigames/horde-rush-story/59.json'
import d9 from '../../levels/minigames/horde-rush-story/60.json'

/** The number is the horde of the trial, as a multiple of what its place in the row says. */
type Plan = [Topology, number, string, BuildKind[], number, string, string]
/** Up to here a larger horde comes as more heads, beyond it as stronger ones. */
const CROWD = 2.6
const sheets = [d0,d1,d2,d3,d4,d5,d6,d7,d8,d9]
const beats: Record<string, Beat> = {F:'flood',S:'swift',K:'pike',P:'powder',H:'shield',R:'raid',A:'sky',C:'charge',E:'siege',G:'giant',N:'grave',W:'ward'}
const plans:Plan[] = [
  ['bridge',1,'FFSSF',['arrow','barracks'],6.4,'守住独桥。步兵在前列牵制，让弓箭手从两岸交叉射击。','Guard the bridge. Hold the line with infantry and cover both banks with arrows.'],
  ['bend',2,'FPFSPP',['flame','barracks','arrow'],7.4,'火药队会从两路靠近。火焰塔别紧挨兵营，留出撤退的空地。','Powder teams approach on both roads. Space your flame towers away from the barracks.'],
  ['pass',2,'FSHRHK',['magic','arrow','warriors','barracks'],5.8,'盾墙挡住了谷口。用魔法撕开缺口，留箭塔追击奔跑的散兵。','Break the shield wall with magic. Save the bows for runners.'],
  ['isles',3,'FFASAAF',['arrow','magic','eagles','barracks'],2.4,'哨所被孤立，飞军越水而来。看准它们飞向核心的直线。','Fliers ignore the water. Cover their direct approach to the isolated outpost.'],
  ['ring',2,'FKWHEGH',['magic','cannon','barracks','warriors','holy'],2.7,'敌人绕湖举盾。炮击盾阵，近卫守住两路重新汇合的地方。','Shell the shield ranks around the lake. Hold the junction with guards.'],
  ['flank',2,'FSCKRSC',['arrow','flame','knights','barracks'],4.2,'骑兵从侧翼包抄。用冰霜雷打断冲势，再让自己的骑士反冲。','Stop the flankers with frost mines, then send your knights on the countercharge.'],
  ['fork',2,'FHRGKHEF',['bomb','holy','magic','mechs','barracks'],3.2,'岩甲巨人走在最前面。把远程火力留给它们身后的攻城器械。','Armoured giants lead. Keep ranged fire trained on the siege engines behind them.'],
  ['river',2,'FSNWNKHF',['holy','flame','magic','spellblades','barracks'],3.4,'河滩上升起亡灵。找出躲在盾墙后的召唤者，别让它反复增兵。','Hunt the summoner behind the shield wall before it fills the riverbank with skeletons.'],
  ['zigzag',2,'FSPAEARA',['arrow','cannon','magic','balloons','eagles','barracks'],2.05,'空地同时受袭。炮台守弯道，飞鹰掩护熔炉上空。','Defend ground and sky at once. Keep guns on the bends and eagles above the forge.'],
  ['trident',3,'FSKCAWGEN',['arrow','flame','holy','magic','bomb','griffins','warriors','barracks'],2.25,'三路同时逼近。把爆炸留给密集的盾阵，在核心旁补一层对空防线。','The enemy has three approaches. Bomb dense formations and keep air cover near the core.'],
]
export const isTrial = (id:number) => id >= 51 && id <= 60
export const trials:Mission[] = sheets.map(({title,id,seed,scenario},i) => ({
  id:scenario, catalogId:id, chapter: 1 + Math.floor(i/2), side:true, seed, title, requires:[(i+1)*3],
  intro:{zh:plans[i][5],en:plans[i][6]},
  hint:{zh:'限用本场配发的建筑，不可研究。守住全部波次赢得星级，领取彩蛋金币的本局不记挑战星级。', en:'Use the supplied buildings only. Research is closed. Survive every wave to earn stars. Bonus gold voids trial stars.'},
  victory:{zh:'军令完成，车队的侧翼已经安全。',en:'Orders fulfilled. The convoy’s flank is safe.'},
}))
export const stopAt = (id:number) => isTrial(id) ? trials[id - 51] : mission(id)
/** `times` and `room` are for the tuning script, which tries other hordes. */
export function battleFor(id:number, times = 1, room?:number):LevelDef {
  if (!isTrial(id)) return storyDef(id, times, room)
  const i = id - 51, t = trials[i], [topology,gates,pattern,open,factor] = plans[i]
  const rng = new Rng(t.seed), gap = 46, tier = Math.min(4,t.chapter)
  const bands = new Rng(t.seed + 9), raids:Group[][] = [], wings = open.some(k => k === 'balloons' || k === 'eagles' || k === 'griffins')
  const force = factor*times, heads = Math.min(force,room ?? CROWD), lateness = (w:number) => Math.min(1,Math.max(0,w/(pattern.length-1)))
  const waves = [...pattern].map((letter,w) => {
    const late = lateness(w), size = (100+i*8+w*(47+i*6))*swell(heads,late)
    raids.push(i > 2 && w > 1 && w % 2 === 0 && late < 1 ? foray(bands,size*BAND[tier],tier,gap,wings) : [])
    return compose(new Score(rng, Math.min(gates,w+1),gap,tier,i > 1 ? armed(tier,late) : 0),beats[letter],size*heft(beats[letter],late),false,tier,late,false)
  })
  return {id,title:t.title,tier,map:{topology,gates,biome:chapters[t.chapter-1].biome,seed:t.seed,mirror:i%2===1},
    waves, raid:w=>raids[w] ?? [], stances:i>1?['flank','ambush']:[], prep:30, gap, gold:435+t.chapter*45, callRate:2, open:[...open], studies:()=>false,
    walls:i>1?['wood']:[], mines:i>=5?['blast','frost']:i>0?['blast']:[],
    power:w=>(.95+i*.025+w*.015)*stout(force,heads,lateness(w)), bite:()=>1,
    // A bigger horde pays less a head, or whoever faces it would only grow rich.
    bounty:w=>1/swell(heads,lateness(w))/heft(beats[pattern[Math.min(pattern.length-1,Math.max(0,w))]],lateness(w)), waveGold:w=>30+6*w, chief:()=>null}
}
