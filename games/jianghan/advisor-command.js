import {contestValue,exposedReserve,seatNeighbor} from './advisor-ballot.js'
import {around,army,cities,cityName,edge,hostile,level,pop,regular} from './core.js'
import {payroll,willing} from './politics-shared.js'
import {batchLimit,canTrain,draftLimit,fee,intelligence,nextSlot} from './war-camp.js'
import {countTroops,estimate,unitStats} from './war-tables.js'
import {foodForecast,limits,quote} from './economy-model.js'
import {objectives,votes} from './realm.js'

const road=(s,c,d)=>!s.blocked.includes(edge(c.id,d.id).edge)
const name=(s,c,lang)=>cityName({lang,cities:s.cities},c.id)
const zh=(s,c)=>name(s,c,'zh'),en=(s,c)=>name(s,c,'en')
const reserve=(s,c,policy)=>Math.max(seatNeighbor(s,c,policy)?exposedReserve:c.seat?60:20,around(s,c.id).some(d=>hostile(s,s.player,d.owner))?45:0)
const supplies=c=>!c.penalty&&c.grain>=2*pop(c)
const free=s=>Math.max(0,s.factions[s.player].cash-2*payroll(s,s.player))

// Candidate fronts use only the public garrison band, current diplomatic
// commitments and the player's most recent report. Never inspect enemy orders.
function fronts(s,home,military,policy){
  const id=s.player,f=s.factions[id]
  const seats=home.filter(c=>c.seat).length,list=[]
  const goal=objectives(s).find(v=>v.id==='military')
  if(military&&home.length>=goal.target_b&&seats>=goal.target_a&&
    home.filter(c=>c.seat&&c.wall>=30&&c.order>=50&&regular(c)>=60).length>=goal.target_c)return list
  if(!military&&(s.target==='politics'?seats&&home.length>=2:home.length>=(s.target==='welfare'?4:2)))return list
  for(const c of home)for(const d of around(s,c.id)){
    if(c.march||d.owner===id||!road(s,c,d)||!supplies(c))continue
    const other=s.factions[d.owner],enemy=hostile(s,id,d.owner),neutral=d.owner.startsWith('N')
    if(!military&&!neutral)continue
    if(!enemy){
      if(!neutral&&s.month<=3&&s.scenario!=='frontier')continue
      if((f.sanctuary===d.owner&&f.sanctuaryEnd>=s.month)||(other.sanctuary===id&&other.sanctuaryEnd>=s.month))continue
      if(['commerce','alliance','passage','truce','endorse'].some(k=>willing(s,id,d.owner,k)))continue
      if(s.letters.some(m=>m.a===id&&m.b===d.owner||m.a===d.owner&&m.b===id)||s.accessions.some(m=>m.a===id&&m.city===d.id))continue
    }
    const info=Number.isInteger(d.openingArmy)?intelligence(s,d):s.intel[id]?.[d.id]
    if(!info||info.month&&(info.owner!==d.owner||info.month<s.month-1))continue
    const reach=around(s,d.id).filter(v=>v.owner!==id&&v.seat).length
    const opportunity=(seats<4&&d.seat?90:0)+(neutral?60:0)+(enemy?35:0)+reach*18
      +(s.target==='politics'&&c.county===d.county?140:0)+(info.month?10:0)
    const rank=contestValue(policy,home,d,other)+opportunity+Math.min(300,regular(c)-reserve(s,c,policy))*.6-info.estimate/15
    list.push({c,d,info,rank})
  }
  return list.sort((a,b)=>b.rank-a.rank)
}

// Assemble a shooting line with a small gate party. Concentrate archers in
// one company, leaving the less mobile troops to hold the source city.
function column(c,room){
  const units={}
  for(const k of ['spear','engine','bow','crossbow','navy','horse','shield','spear']){
    const have=units[k]||0
    const limit=k==='spear'&&units[k]===undefined?20:k==='engine'?30:room
    const n=Math.min(limit,room,c.troops[k]-have)
    units[k]=have+n
    room-=n
  }
  return units
}

function attack(s,{c,d,info},offer,policy){
  const f=s.factions[s.player],declare=!hostile(s,s.player,d.owner)
  if(c.march||declare&&(f.actions.length>=2||f.actions.includes(d.owner)))return false
  const room=Math.min(300,regular(c)-reserve(s,c,policy),c.grain-2*pop(c))
  if(room<100)return false
  const units=column(c,room)
  if(d.wall&&!Object.keys(units).some(k=>units[k]&&unitStats[k].breach))return false
  const fire=units.bow+units.crossbow
  // A smaller line can take an independent town without waiting for another
  // harvest. Still require enough total strength against its reported guard.
  const normal=d.owner.startsWith('N')?140:160
  if(fire<(info.estimate<=1200?100:info.estimate<=2400?normal:200))return false
  if(estimate(units,true)<info.estimate*.8&&fire<200)return false
  const lead=!!c.general&&!s.people[c.general]?.busy
  const counts=lang=>Object.entries(units).filter(([,v])=>v).map(([k,n])=>unitStats[k][lang]+' '+n).join(lang==='zh'?'、':', ')
  return offer({type:'war.march',city:c.id,to:d.id,mission:'assault',units,declare,lead},
    zh(s,c)+'出征'+zh(s,d)+(declare?'，附宣战（信誉 −3）':'')+'。'+(lead?'主将':'伍长')+'率'+counts('zh')+'，留 '+(regular(c)-room)+' 人守城，'+(d.seat?'争夺郡治。':'扩充领地。'),
    'March from '+en(s,c)+' to '+en(s,d)+(declare?' and declare war (−3 reputation)':'')+'. Send the '+(lead?'general':'captain')+' with '+counts('en')+' to take '+(d.seat?'a county seat':'another town')+'. Leave '+(regular(c)-room)+' on guard.')
}

function muster(s,c,target,offer){
  const deficit=()=>target-regular(c)-c.training.reduce((n,b)=>n+b.n,0)
  const spears=c.troops.spear+c.training.filter(b=>b.kind==='spear').reduce((n,b)=>n+b.n,0)
  for(const kind of spears<20&&target>=220?['spear','bow']:['bow']){
    if(!nextSlot(c)||!canTrain(c,kind))continue
    let n=Math.floor(Math.min(kind==='spear'?30:batchLimit(c),c.reserve,deficit())/10)*10
    while(n>=10){
      const cost=fee(c,kind,n)
      if(cost.cash<=free(s)&&cost.wood<=c.wood&&cost.iron<=c.iron){
        offer({type:'war.train',city:c.id,kind,n},
          zh(s,c)+'编训'+unitStats[kind].zh+' '+n+' 人，花 '+cost.cash+' 文，'+(kind==='bow'?'集中火力。':'准备破门。'),
          'Train '+n+' '+unitStats[kind].en+' in '+en(s,c)+' for '+cost.cash+' coins '+(kind==='bow'?'to concentrate fire.':'to breach gates.'))
        break
      }
      n-=10
    }
  }
  let n=Math.min(draftLimit(c),target+10-army(c),Math.floor(free(s)/4),Math.max(0,50-c.reserve))
  while(n>0&&foodForecast(s,c,{draft:n}).min<2*pop(c))n-=10
  if(n>0)offer({type:'war.recruit',city:c.id,n},
    zh(s,c)+'征召 '+n+' 户，花 '+2*n+' 文，下月转预备补充编训。',
    'Draft '+n+' households in '+en(s,c)+' for '+2*n+' coins to replenish reserves next month.')
}

// A captured county seat may be over capacity because the assault force
// stayed behind. Each crowded month can cost two approval and two order.
// Restore room for the next quarter without moving civilians or stripping
// a threatened garrison. Never count a projected transfer as a ballot.
function relieveSeat(s,home,offer,incoming){
  for(const c of home){
    const excess=pop(c)-limits(s,c).housing
    if(!c.seat||c.march||excess<=0||c.approval>=58&&c.order>=54)continue
    const neighbors=around(s,c.id)
    const keep=neighbors.some(d=>hostile(s,s.player,d.owner))?180:80
    const n=Math.min(regular(c)-keep,excess+15,300)
    if(n<excess||c.grain<n+2*pop(c))continue
    const d=neighbors.find(t=>t.owner===s.player&&road(s,c,t)&&
      limits(s,t).housing>=n+pop(t)&&t.grain>2*(n+pop(t)))
    if(!d)continue
    const units=column(c,n)
    if(offer({type:'war.march',city:c.id,to:d.id,mission:'transfer',units},
      zh(s,c)+'超出住房容量 '+excess+' 人，调 '+n+' 名守军到'+zh(s,d)+'，留下 '+(regular(c)-n)+' 人。避免拥挤继续损伤民心和治安，争取有效城票。',
      en(s,c)+' is '+excess+' over capacity. Transfer '+n+' troops to '+en(s,d)+' and leave '+(regular(c)-n)+'. Ease crowding to protect approval, order and voting rights.')){
      incoming[d.id]=n
      return
    }
  }
}

// The other routes may request a temporary offensive or a defensive buildup.
// Neither mode changes the player's declared objective.
export function command(s,offer,campaign=false,policy=null){
  if(s.phase!=='plan')return
  const home=cities(s,s.player).filter(c=>pop(c)>0)
  const incoming={}
  if(policy?.current&&s.factions[s.player].aim==='economy'&&votes(s).filter(x=>x.winner===s.player).length<2)
    relieveSeat(s,home,offer,incoming)
  const military=s.target==='military'||campaign===true,defend=campaign==='defend'
  const options=defend?[]:fronts(s,home,military,policy),lines=new Map(),targets=new Set()
  for(const item of options){
    if(lines.size>=(military?3:1)||policy&&home.length+lines.size>=policy.limit)break
    if(lines.has(item.c.id)||targets.has(item.d.id))continue
    lines.set(item.c.id,item)
    targets.add(item.d.id)
  }
  for(const item of lines.values()){
    const {c,d,info}=item
    if(attack(s,item,offer,policy))continue
    if(!info.month&&!c.scout&&regular(c)>=180&&free(s)>=20)
      offer({type:'war.scout',city:c.id,to:d.id},
        zh(s,c)+'派斥候查'+zh(s,d)+'，花 20 文，核实城内守兵。',
        'Scout '+en(s,d)+' from '+en(s,c)+' for 20 coins to verify its garrison.')
  }
  home.sort((a,b)=>Number(lines.has(b.id))-Number(lines.has(a.id))||b.seat-a.seat)
  for(const c of home){
    if(military&&c.seat&&c.wall<30&&!c.project){
      const q=quote(s,c,'wall','fort')
      if(!q.problems.length&&q.cash<=free(s))offer({type:'economy.build',mode:'fort',city:c.id,id:'wall'},
        zh(s,c)+'整修城防，花 '+q.cash+' 文恢复 20 点，稳固郡治。',
        'Fortify '+en(s,c)+' for '+q.cash+' coins to restore 20 integrity and secure the seat.')
    }
    if(!supplies(c))continue
    const danger=around(s,c.id).some(d=>hostile(s,c.owner,d.owner))
    const border=defend&&(c.seat||around(s,c.id).some(d=>d.owner!==c.owner))
    const reinforce=border||!lines.has(c.id)&&seatNeighbor(s,c,policy)
    const target=reinforce?300:lines.has(c.id)?(military?345:285):danger?180:c.seat?120:70
    muster(s,c,target,offer)
  }
  for(const c of home){
    if(c.march||lines.has(c.id)||!supplies(c)||around(s,c.id).some(d=>hostile(s,c.owner,d.owner)))continue
    const d=around(s,c.id).find(v=>v.owner===s.player&&road(s,c,v)&&v.seat&&regular(v)+(incoming[v.id]||0)<60)
    if(!d)continue
    const sent=incoming[d.id]||0
    const n=Math.min(regular(c)-80,60-regular(d)-sent,[900,1200,1600,2000][level(d,'housing')]-pop(d)-sent)
    if(n<=0||d.grain<2*(pop(d)+n+sent)||c.grain<n+2*pop(c))continue
    const units=column(c,n)
    if(offer({type:'war.march',city:c.id,to:d.id,mission:'transfer',units},
      zh(s,c)+'调 '+countTroops(units)+' 人驻'+zh(s,d)+'，增援郡治守军。',
      'Transfer '+n+' from '+en(s,c)+' to '+en(s,d)+' to guard the county seat.'))incoming[d.id]=sent+n
  }
}
