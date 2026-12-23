import {ballotPolicy} from './advisor-ballot.js'
import {cities,cityName,factionName,pop,regular,tr} from './core.js'
import {order} from './engine.js'
import {court,payroll} from './politics-shared.js'
import {stories} from './events.js'
import {letter} from './heroes.js'
import {routes,relics,missions,labels} from './adventure-content.js'
import {currentCard,decisionCheck,travelCheck,gearCheck,usageCheck} from './adventure-rules.js'
import {command} from './advisor-command.js'
import {domain,welfareCampaign} from './advisor-domain.js'
import {foreign} from './advisor-foreign.js'

// Simulate only our own legal orders on a scratch world. Never advance a turn,
// set an AI flag, expose the scratch state or choose based on an unopened card.
function propose(world,decide){
  const steps=[]
  const before=world.factions[world.player].cash
  if(world.phase!=='plan'||!cities(world,world.player).length)return {steps,before,after:before}
  const s=structuredClone(world),f=s.factions[s.player]
  function offer(o,zh,en){
    const cash=f.cash
    if(order(s,o))return false
    steps.push({o,label:tr(s,zh,en),delta:f.cash-cash})
    return true
  }
  decide(s,offer)
  return {steps,before,after:f.cash,pay:payroll(s,s.player)}
}

function prepare(s,offer){
  const a=s.adventure,own=cities(s,s.player),people=court(s,s.player)
  for(const r of relics){
    if(!a.inventory[r.id]||a.gear[r.id]||a.locked[r.id])continue
    if(r.slot==='book'){
      const gain=c=>r.bonus.taxPct?c.merchant:r.bonus.cropPct?c.farm:r.bonus.craftPct?c.work:pop(c)
      const c=own.filter(c=>!usageCheck(s,r,c)).sort((x,y)=>gain(y)-gain(x))[0]
      if(c)offer({type:'adventure.use',item:r.id,city:c.id},c.name+'消耗《'+r.zh+'》，让本城永久受益。',
        'Consume '+r.en+' for a permanent bonus in '+cityName({lang:'en',cities:s.cities},c.id)+'.')
      continue
    }
    const score=p=>Object.entries(r.bonus).reduce((v,[k,n])=>v+Math.min(100-p[k],n)*(p.role==='general'&&['might','command'].includes(k)||p.role==='governor'&&['politics','charm','intellect'].includes(k)?4:1),0)
    const p=people.filter(p=>!gearCheck(s,r,p)&&!relics.some(t=>t.slot===r.slot&&a.gear[t.id]===p.id)).sort((x,y)=>score(y)-score(x))[0]
    if(p)offer({type:'adventure.equip',item:r.id,person:p.id},'给'+p.zh+'装备'+r.zh+'，补强任职能力。','Equip '+p.en+' with '+r.en+' for duty.')
  }
  for(const x of [...s.heroes.active]){
    const p=s.people[x.id],note=letter(s,x.id)
    if(!note)continue
    const pick=note.options.findIndex(q=>q.affordable)
    if(pick<0||s.factions[s.player].cash<2*payroll(s,s.player)+300)continue
    const q=note.options[pick]
    offer({type:'politics.hero',city:p.city,id:p.id,step:x.step,pick},'答复'+p.zh+'「'+q.label+'」 · '+q.detail,
      'Reply to '+p.en+' · '+q.label+' · '+q.detail)
  }
}

function visits(s,offer){
  const f=s.factions[s.player],a=s.adventure,own=cities(s,s.player)
  if(f.cash<2*payroll(s,s.player)+300)return
  const civic=s.target==='politics'||s.target==='welfare'
  for(const q of [...a.offers]){
    if(a.active.length>=3)break
    const c=s.cities[q.city],m=missions[q.key]
    const doable=q.key==='justice'||q.key==='collect'&&s.target!=='welfare'||q.key==='guard'&&regular(c)-(c.march?.n||0)>=150||
      q.key==='study'&&s.report?.end.science-s.report?.start.science>=3||
      q.key==='goodwill'&&c.approval>=75&&c.order>=75||q.key==='works'&&own.some(t=>t.project?.mode==='build'&&!t.project.paused&&t.project.left<=m.months)
    if(doable)offer({type:'adventure.quest',key:q.key,until:q.until,accept:true},'接'+c.name+'「'+m.zh+'」，'+m.months+' 个月内'+m.objective+'。逾期受罚。',
      'Accept '+m.en+' in '+cityName({lang:'en',cities:s.cities},c.id)+' · '+m.translation+' in '+m.months+' months or face a penalty.')
  }
  if(a.trip)return
  const task=a.active.filter(q=>['justice','collect'].includes(q.key)&&q.n<missions[q.key].goal).sort((x,y)=>x.due-y.due)[0]
  const need=c=>Math.max(0,75-c.approval)+Math.max(0,70-c.order)+Math.max(0,75-c.health)
  const welfare=s.target==='welfare'
  const focus=civic&&f.rep<75||own.some(c=>c.order<55||welfare&&need(c)>0)
  if(!task&&!focus&&s.month%3)return
  const route=welfare&&focus?'court':task?(task.key==='justice'?'court':'ruins'):focus?'court':'ruins'
  const score=p=>p.intellect+p.politics+(welfare?12*need(s.cities[p.city]):route==='court'?2*(100-s.cities[p.city].order):0)
  const officer=court(s,s.player).filter(p=>{
    const c=s.cities[p.city]
    return c&&c.grain>3*pop(c)+20&&!travelCheck(s,c,p)
  }).sort((a,b)=>score(b)-score(a))[0]
  if(officer)offer({type:'adventure.go',person:officer.id,city:officer.city,route},
    '派'+officer.zh+'去'+routes[route][0]+(task?'推进委托':focus?'断案争取信誉':'寻找城策')+'，花 50 文和 20 粮。回来再问如何处置。',
    'Send '+officer.en+' to '+routes[route][1]+' for '+(task?'a quest':focus?'reputation':'a charter')+' (50 coins, 20 grain). Ask again after the visit.')
}

function resolveVisit(s,offer){
  const trip=s.adventure.trip
  if(trip?.choice!==null)return
  const card=currentCard(trip),c=s.cities[trip.city]
  const score=q=>{
    const d=q.delta
    let n=(q.credit?20:0)+(d.rep||0)*24+(d.cash||0)/20+(d.grain||0)/50+(d.science||0)*2
    for(const k of ['order','approval','health']){
      const gap=Math.max(0,(k==='order'?70:75)-c[k])
      n+=Math.min(100-c[k],d[k]||0)*(c[k]<75?5:1)
      if(s.target==='welfare'&&s.factions[s.player].rep>=65)n+=Math.min(gap,d[k]||0)*22
    }
    if(q.relic!==undefined){
      const r=relics[q.relic]
      const useful=r.slot==='book'?cities(s,s.player).some(x=>!x.blessings[Object.keys(r.bonus)[0]]):!s.adventure.inventory[r.id]
      n+=useful?(r.slot==='book'?55:30):12
    }
    return n
  }
  const best=card.choices.filter(v=>!decisionCheck(s,trip,v)).sort((x,y)=>score(y)-score(x))[0]
  if(!best)return
  const reward=best.relic!==undefined?relics[best.relic]:null
  const duplicate=reward&&reward.slot!=='book'&&s.adventure.inventory[reward.id]
  const detail=i=>Object.entries(best.delta).map(([key,n])=>labels[key][i]+' '+(n>0?'+':'')+n).join(' · ')
  offer({type:'adventure.decide',route:trip.route,index:trip.index,choice:card.choices.indexOf(best)},
    '「'+card.zh+'」选「'+best.zh+'」。'+detail(0)+(reward?' · '+reward.zh+(duplicate?'已有，折现 90 文':'入库'):''),
    card.en+' · '+best.en+' · '+detail(1)+(reward?' · '+reward.en+(duplicate?' duplicate exchanged for 90 coins':' received'):''))
}
export function visitDecision(s){return propose(s,resolveVisit)}

export function monthlyPlan(world,{legacyPolitics=false,legacyV9=false,legacyV10=false,legacyV11=false}={}){
  // Only the offline regression runner requests a previous political policy.
  const campaign=world.target==='politics'&&!legacyPolitics?ballotPolicy(world,legacyV9,legacyV10,legacyV11):null
  return propose(world,(s,offer)=>{
    prepare(s,offer)
    const f=s.factions[s.player]
    for(const d of s.duties)if(d.actor===s.player&&!d.done&&!d.paid&&!d.campaign&&d.due<=s.month&&f.cash>=payroll(s,s.player)+300)
      offer({type:'politics.help',id:d.id},'付 300 文支援'+factionName(s,d.ally)+'，避免违约。','Send 300 to '+factionName(s,d.ally)+' to honor the alliance.')
    const e=s.events.find(x=>x.owner===s.player&&x.choice===undefined)
    if(e&&[0,2,3,4,5,6,8,9].includes(e.id)&&f.cash>=payroll(s,s.player)*2+300&&
       (e.id!==5||s.cities[e.city].grain>4*pop(s.cities[e.city])+160))
      offer({type:'event',yes:true},'准奏「'+stories[e.id][0]+'」'+stories[e.id][2],stories[e.id][1]+' · '+stories[e.id][3])
    if(s.target==='military')command(s,offer)
    if(s.target==='politics')command(s,offer,cities(s,s.player).length<(campaign?.limit??4),campaign)
    if(s.target==='economy')command(s,offer,cities(s,s.player).length<4)
    domain(s,offer,campaign?.ports)
    if(['politics','economy'].includes(s.target))foreign(s,offer,campaign)
    if(s.target==='welfare')command(s,offer,welfareCampaign(s))
    visits(s,offer)
  })
}
