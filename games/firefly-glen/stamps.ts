import { dayOf, hourOf, seasonOf, type Glen, type GlenEvent } from '../../src/web/minigames/firefly-glen/core'
import { GUESTS, HALLS, MIRACLE_WORDS, SEASONS, T, type Text } from '../../src/web/minigames/firefly-glen/words'
import { GODS } from '../../src/web/minigames/firefly-glen/gods'
import { OMENS } from '../../src/web/minigames/firefly-glen/omens'
import { STORIES } from '../../src/web/minigames/firefly-glen/tales'
import { STAGES } from '../../src/web/minigames/firefly-glen/works'
import type { Notebook } from '../../src/web/minigames/firefly-glen/notebook'

export const notebook = (g: Glen): Notebook => g.albumBook ??= { favourites: [], views: [], stamps: {}, counts: {} }
export const groups = [T('指尖','Miracles'),T('邻里','Neighbours'),T('屋檐','Roofs'),T('四季','Seasons'),T('远方','Beyond'),T('相约','Promises')]
type Stamp = { id: string; group: number; title: Text; secret: boolean }
function stamp(group: number, id: string, title: Text, secret = false): Stamp { return {group, id, title, secret} }
const firsts: [number, string, string, string][] = [
  [0,'kite','让一只风筝飞过草地','Lift a kite over the meadow'],
  [0,'gather','接住第一只萤火虫','Catch a firefly'],
  [0,'chain','一口气接住六点光','Catch six fireflies in quick succession'],
  [0,'level','为大树点一层灯','Light another tier of the tree'],
  [0,'rainbow','让雨和太阳一起做客','Make a rainbow with sun and rain'],
  [0,'drift','让清风送走雨云','Carry rain away on a breeze'],
  [0,'threadlit','灯下牵线','Tie a thread by lamplight'],
  [0,'petals','风把花瓣带过小路','Stir up petals with wind'],
  [1,'grant','回应一个小小心愿','Grant a wish'],
  [1,'bond','见证两个人渐渐亲近','See a bond grow'],
  [1,'loves','有两个人相爱了','Witness a new love'],
  [1,'wed','搬到同一屋檐下','See a couple move in together'],
  [1,'child','家里多了一只小碗','Welcome a baby'],
  [1,'grown','孩子也能独当一面了','See a child grow up'],
  [1,'skill','手艺有了长进','Watch a craft improve'],
  [1,'dream','陪一个人实现梦想','Help fulfil a dream'],
  [1,'leave','到码头送行','See a neighbour set sail'],
  [1,'letter','远方有信','Receive a letter from afar'],
  [1,'heal','帮一位邻居好起来','Help someone feel better'],
  [1,'hope','完成大家的盼望','Fulfil a town hope'],
  [2,'site','一起选定工地','Start a project'],
  [2,'raise','老屋换新颜','Finish a renovation'],
  [2,'loft','加盖或添一处小景','Add a floor or a garden'],
  [2,'paint','给房子换色','Paint a house'],
  [2,'deco','布置一个街角','Decorate a corner'],
  [2,'bough','养出一条新枝','Raise a bough'],
  [2,'ring','给树添一圈年轮','Grow a tree ring'],
  [2,'carve','刻下一件往事','Carve a memory'],
  [2,'form','让树再长大一次','See the great tree change form'],
  [3,'banquet','秋日的长桌','Lay the harvest table'],
  [3,'bless','选一份时令祝福','Choose a seasonal blessing'],
  [3,'lantern','放一盏节日的灯','Release a festival lantern'],
  [3,'night','拍一张夜照','Photograph the night'],
  [3,'dawn','和大家一起迎接清晨','Stay to see the dawn'],
  [4,'boat','云船靠岸','See a skyboat dock'],
  [4,'deal','和云船做一次生意','Trade with a skyboat'],
  [4,'star','点亮一颗星','Light a star'],
  [4,'sign','用名字连成星座','Name a constellation'],
  [4,'main','为岛上的地标献光','Raise an island landmark'],
  [4,'pray','请神来家里坐坐','Invite a seasonal spirit'],
]
export const stamps: Stamp[] = [
  ...firsts.map(([group,id,zh,en])=>stamp(group,id,T(zh,en))),
  ...Object.entries(MIRACLE_WORDS).map(([id,m])=>stamp(0,'cast-'+id,T('施展'+m.name.zh,'Use '+m.name.en))),
  ...Object.entries(HALLS).map(([id,h])=>stamp(2,'hall-'+id,T('找回'+h.keep.zh,'Recover '+h.keep.en))),
  ...STAGES.slice(1).map(s=>stamp(2,'stage-'+s.n,s.name)),
  ...SEASONS.map((s,i)=>stamp(3,'fest-'+i,T('共度'+s.zh+'日庆典','Celebrate the '+s.en+' festival'))),
  ...GODS.map((v,i)=>stamp(3,'god-'+i,v.title,true)),
  ...OMENS.map(v=>stamp(4,'omen-'+v.id,v.name,true)),
  ...Object.entries(GUESTS).map(([id,v])=>stamp(4,'guest-'+id,v.name,true)),
  ...STORIES.map(v=>stamp(5,'mark-'+v.id,v.name)),
]
const keys = new Set(stamps.map(s => s.id))
export function imprint(g: Glen, id: string) {
  const b = notebook(g)
  if (keys.has(id) && !b.stamps[id]) b.stamps[id] = { day: dayOf(g), season: seasonOf(g), chapter: g.chapter }
}
/** Read only this batch. A prebuilt chapter, a replay, and opening the album do not earn stamps. */
export function events(g: Glen, list: readonly GlenEvent[]) {
  const mark = (key: string) => imprint(g, key)
  for (const e of list) {
    switch (e.type) {
      case 'cast': {
        const c = e.cast
        mark('cast-' + c.kind)
        if (c.kind === 'breeze' && g.casts.some(q => q.kind === 'rain' && !q.hall && q.x === c.x2 && q.z === c.z2)) mark('drift')
        if (c.kind === 'thread' && g.casts.some(q=>q.kind==='lamp' && !q.hall && g.folk.some(f => c.who.includes(f.id) && Math.hypot(f.x-q.x, f.z-q.z) <= 6))) mark('threadlit')
        break
      }
      case 'gather': mark('gather'); if (e.bonus) mark('chain'); break
      case 'granted': mark('grant'); break
      case 'log': if (e.entry.key.startsWith('wish:kite')) mark('kite'); break
      case 'guest': mark('guest-' + e.id); break
      case 'god': if (e.state === 'here') mark('god-' + e.god); break
      case 'festival': mark('fest-' + e.season); break
      case 'built': if (e.tier > 1) mark('raise'); break
      case 'boat': if (e.here) mark('boat'); break
      case 'dream': if (e.end) mark('dream'); break
      case 'hall': if (e.state >= 3) mark('hall-' + e.room); break
      case 'deco': if (e.id) mark('deco'); break
      case 'bond': if (e.up) mark('bond'); break
      case 'omen': case 'mark': mark(e.type + '-' + e.id); break
      case 'stage': mark('stage-' + e.n); break
      default: if (keys.has(e.type)) mark(e.type)
    }
  }
  for (const key of ['wed','child','grown','loves','letter','heal','lantern','loft']) if (g.tally[key] > 0) mark(key)
}
export const stampColours = ['#26346a','#33715f','#984c38','#79466c','#265c76','#ad7429']
export function photograph(g: Glen) { if (hourOf(g) >= 19 || hourOf(g) < 5.5) imprint(g, 'night') }
