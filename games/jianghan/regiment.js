// A city drills one native regiment. Its doctrine follows the muster city
// throughout a march. Reinforcements join the local roster once stationed.
import {D,tr} from './core.js'
import {fields,unitStats} from './war-tables.js'

const matchup = 8
const gateCell=fields.siege.indexOf('g')
// Bonus and pressure are additive percentage points in the ordinary damage
// formula. Negative effects prevent damage. Breach applies to the gate alone.
const records = {
 C01:['堤上齐发','Levee volley','spear','shield',12,'齐射令下或在高地','Volley order or high ground'],
 C02:['倒钩拒马','Barbed pikes','horse','bow',18,'反击时','Counterattack'],
 C03:['踏浪接舷','Boarding rush','crossbow','spear',12,'水道近战或在渡桥上','River melee or on a bridge'],
 C04:['丹陛列盾','Palace screen','bow','crossbow',-12,'邻接友军时','Next to an ally'],
 C05:['铜牙贯甲','Bronze bolts','shield','horse',10,'原地射击时','Firing without moving'],
 C06:['架桥破关','Bridgehead ram','navy','horse',22,'攻击城门时','Hitting the gate',true],
 C07:['朔风长驱','Northwind surge','bow','spear',12,'本次移动起终点相距至少 3 格时','When the move ends at least 3 spaces from its start'],
 C08:['雪隘磐石','Frost bastion','horse','engine',-14,'山隘或结阵令下','In a pass or under Brace'],
 C09:['逐草逐猎','Steppe pursuit','crossbow','spear',14,'攻击已有损失的队伍','Against wounded units'],
 C10:['横江设防','River screen','horse','bow',-14,'水道或邻接友军枪兵时','On rivers or beside allied spearmen'],
 C11:['柳荫伏射','Willow ambush','navy','shield',15,'自己或敌军在林地时','Shooter or target in woods'],
 C12:['盐道并进','Salt road spearhead','shield','crossbow',10,'邻接友军时','Next to an ally'],
 C13:['高帆远矢','High sail barrage','bow','engine',11,'射距至少 2 格时','From at least 2 spaces away'],
 C14:['破浪抢滩','Beach assault','spear','shield',12,'移动后近战时','Melee after moving'],
 C15:['潮汐追弦','Tide shots','crossbow','horse',11,'双数轮','Even rounds'],
 C16:['藤甲卸力','Rattan armor','spear','engine',-10,'遭到近战时','Against melee blows'],
 C17:['松岭俯射','Pine ridge shots','horse','navy',14,'山隘或高地上','In a pass or on high ground'],
 C18:['裂石重砲','Rock breaker','shield','crossbow',24,'目标已防御或结阵时','Against Guard or Brace'],
 C19:['泽畔连珠','Marsh salvo','bow','shield',12,'目标士气低于 60 时','Enemy morale below 60'],
 C20:['窑火掩护','Kiln smoke','engine','crossbow',-12,'遭到远攻时','Against ranged hits'],
 C21:['护田枪阵','Paddy phalanx','horse','bow',-11,'己方士气至少 65 时','Own morale at least 65'],
 C22:['截断辎重','Caravan raid','engine','spear',13,'目标周围没有友军时','Against isolated units'],
 C23:['沙泉回马','Oasis wheel','bow','crossbow',-13,'本队体力低于一半时','Below half of unit HP'],
 C24:['悬栈伏弩','Cliffside ambush','spear','horse',12,'射距至少 3 格时','From at least 3 spaces away'],
 C25:['白穗先登','Millet vanguard','navy','crossbow',12,'前三轮','First three rounds'],
 C26:['金台校射','Forge calibration','crossbow','navy',25,'原地攻城门时','Stationary strikes on the gate',true],
 C27:['寒江封弦','Frostline','horse','shield',13,'射击已反击过的敌军或在水道上','On rivers or against a foe that has counterattacked']
}
// A secondary drill applies only when the main strike doesn't. Keep one
// modifier per regiment per blow, even when both conditions are met.
const drills={
 C02:[9,'刺骑、结阵攻击或直线长刺（位移至少 2 格后隔空刺 2 格，守门可隔门刺）','Strike cavalry, attack under Brace, or thrust 2 spaces in a clear line after moving at least 2 spaces or through your gate'],
 C03:[9,'位移至少 2 格后攻击','Attacking after moving at least 2 spaces'],
 C06:[12,'守城时射击距城门 2 格内的敌军，或射击桥上敌军','Shooting enemies on a bridge or within 2 spaces of your gate'],
 C12:[8,'攻击紧邻其他友军的敌人','Striking a foe next to another ally'],
 C14:[8,'水道移动后隔两格射击','Moving and firing at range 2 on rivers'],
 C27:[9,'射击防御或结阵的目标','Firing at a foe under Guard or Brace'],
}
// Melee guards can come under fire before they get a turn to strike.
// These positions protect the unit itself, never the gate or other units.
const shelter={
 C02:[-9,'守门一格内防远射','Ranged hits within 1 space of your gate'],
 C06:[-8,'城门未破时，守方器械抵挡远射','Ranged hits while defending an intact gate'],
 C12:[-8,'邻接盾兵，或防御时邻接友军，抵御远射','Ranged hits beside allied shields or while guarding next to an ally'],
}
export const regiments=Object.fromEntries(D.localities.map(p=>{
 const [zh,en,prey,weak,rate,test,condition,gate]=records[p.city]
 const [bonus,...when]=drills[p.city]||[]
 const [guardRate,...guardWhen]=shelter[p.city]||[]
 return [p.city,{...p,skill:[zh,en],prey,weak,rate,when:[test,condition],gate,
   drill:bonus?{rate:bonus,when}:null,cover:guardRate?{rate:guardRate,when:guardWhen}:null}]
}))
const get=c=>regiments[c?.id??c]
export const skillName=(s,c)=>tr(s,...get(c).skill)
export function skillText(s,c){
 const r=get(c),unit=k=>tr(s,unitStats[k].zh,unitStats[k].en)
 const what=r.gate?tr(s,'破门','breach'):r.rate>0?tr(s,'伤害','damage'):tr(s,'承伤','damage taken')
 const drill=r.drill
 return tr(s,...r.when)+' '+what+' '+(r.rate>0?'+':'')+r.rate+'% · '+
   (drill?tr(s,...drill.when)+tr(s,'伤害',' damage')+' +'+drill.rate+tr(s,'%（不叠加）','% (does not stack)')+' · ':'')+
   (r.cover?tr(s,...r.cover.when)+tr(s,'，承伤',' · damage taken')+' '+r.cover.rate+'% · ':'')+
   tr(s,'对'+unit(r.prey)+'伤害','damage vs '+unit(r.prey))+' +'+matchup+'% · '+
   tr(s,'受'+unit(r.weak)+'攻击时承伤','damage from '+unit(r.weak))+' +'+matchup+'%'
}
export const regimentOf=(b,u)=>{
 const r=regiments[b.sides[u.side].origin]
 return r?.unit===u.kind?r:null
}

const dist=(a,b)=>Math.abs(a%9-b%9)+Math.abs(Math.floor(a/9)-Math.floor(b/9))
const flanked=(b,u,at,kind)=>b.units.some(v=>v.side===u.side && v!==u && v.hp>0 && (!kind||v.kind===kind) && dist(v.at,at)===1)

function active(city,b,src,at,dst,to,counter,tile){
 const me=b.sides[src.side],other=b.sides[dst.side]
 switch(city){
  case 'C01':return me.order==='volley'||tile(at)==='h'
  case 'C02':return counter
  case 'C03':return b.field==='river'&&dist(at,to)===1||tile(at)==='b'
  case 'C04':return flanked(b,dst,to)
  case 'C05':return src.at===at
  case 'C07':return dist(src.at,at)>=3
  case 'C08':return b.field==='ridge'||other.order==='form'
  case 'C09':return dst.hp<dst.initial*100
  case 'C10':return b.field==='river'||flanked(b,dst,to,'spear')
  case 'C11':return tile(at)==='f'||tile(to)==='f'
  case 'C12':return flanked(b,src,at)
  case 'C13':return dist(at,to)>=2
  case 'C14':return at!==src.at&&dist(at,to)===1
  case 'C15':return b.round%2===0
  case 'C16':return dist(at,to)===1
  case 'C17':return b.field==='ridge'||tile(at)==='h'
  case 'C18':return dst.blocked||other.order==='form'
  case 'C19':return other.morale<60
  case 'C20':return dist(at,to)>1
  case 'C21':return other.morale>=65
  case 'C22':return !flanked(b,dst,to)
  case 'C23':return dst.hp<dst.initial*50
  case 'C24':return dist(at,to)>=3
  case 'C25':return b.round<=3
  case 'C27':return dst.countered||b.field==='river'
 }
}

function secondary(city,b,src,at,dst,to,tile){
 switch(city){
  case 'C02':return dst.kind==='horse'||b.sides[src.side].order==='form'||dist(at,to)===2
  case 'C03':return dist(src.at,at)>=2
  case 'C06':return tile(to)==='b'||(b.field==='siege'&&src.side===1&&dist(to,gateCell)<=2)
  case 'C12':return flanked(b,src,to)
  case 'C14':return b.field==='river'&&at!==src.at&&dist(at,to)===2
  case 'C27':return dst.blocked||b.sides[dst.side].order==='form'
 }
}

// Called from the same pure forecast used by the tactical AI and the UI.
// Include each source in the log key so older reports remain self-contained.
export function combatModifiers(b,src,at,dst,to,counter,mods,tile){
 const a=regimentOf(b,src),d=regimentOf(b,dst)
 if(a){
   if(a.rate>0&&!a.gate&&active(a.city,b,src,at,dst,to,counter,tile))mods['skill'+a.city]=a.rate
   else if(a.drill&&secondary(a.city,b,src,at,dst,to,tile))mods['skill'+a.city]=a.drill.rate
   if(dst.kind===a.prey)mods['edge'+a.city]=matchup
 }
 if(d){
   if(d.rate<0&&active(d.city,b,src,at,dst,to,counter,tile))mods['skill'+d.city]=d.rate
   if(d.cover&&dist(at,to)>1){
     const home=b.field==='siege'&&dst.side===1
     if((d.city==='C02'&&home&&dist(to,gateCell)<=1)||(d.city==='C06'&&home&&b.gate>0)||
        (d.city==='C12'&&flanked(b,dst,to,dst.blocked?undefined:'shield')))mods['skill'+d.city]=d.cover.rate
   }
   if(src.kind===d.weak)mods['weak'+d.city]=matchup
 }
}
export function breachModifiers(b,u,at){
 const r=regimentOf(b,u)
 return r?.gate&&(r.city==='C06'||u.at===at)?{['skill'+r.city]:r.rate}:null
}
export function skillSummary(board,task){
 const list=[]
 for(const [side,army] of [task.left,task.right].entries()){
   const city=board.sides[side].origin, r=regiments[city]
   if(!r||!board.units.some(u=>u.side===side&&u.kind===r.unit))continue
   const record={city,owner:army.owner,triggers:0,counters:0,weaknesses:0,effective:0,main:0,drill:0,cover:0}
   for(const {mods,without,damage,type,round,unit,target} of board.log)if(mods){
     if(mods['skill'+city]){
       record.triggers++
       const base=without?.[city]
       if(Number.isInteger(base)&&damage!==base){
         record.effective++
         const rate=mods['skill'+city]
         const mode=rate===r.rate?'main':rate===r.drill?.rate?'drill':'cover'
         record[mode]++
         if(!record.example)record.example={round,type,unit,target:target||'gate',damage,base,mode,rate}
       }
     }
     if(mods['edge'+city])record.counters++
     if(mods['weak'+city])record.weaknesses++
   }
   list.push(record)
 }
 return list
}
