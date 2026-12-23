// Lords use the same orders as a human player. Equip before appointments
// and marches, then send a remaining officer after essential orders are paid.
import {cities,pop,regular} from './core.js'
import {court,payroll} from './politics-shared.js'
import {adventureView,getAdventure,order,gearCheck,usageCheck,travelCheck,decisionCheck,currentCard} from './adventure-rules.js'
import {missions,relics,supplies} from './adventure-content.js'

const paths={justice:'court',patrol:'bandit',find:'inn',collect:'ruins'}
const priorities={
  military:['ruins','bandit','court','inn'],
  politics:['court','inn','ruins','bandit'],
  welfare:['court','ruins','inn','bandit'],
  economy:['ruins','court','inn','bandit']
}
const command=(s,kind,data)=>!order(s,{type:'adventure.'+kind,...data})
const hasCandidate=(s,c)=>!c.hired&&Object.values(s.people).some(p=>p.city===c.id&&p.role==='free'&&!p.busy&&p.left+3<=s.month)
const stocks=(c,req)=>Object.entries(req).every(([k,n])=>c[k]>=n+(k==='grain'?3*pop(c):k==='horse'?8:10))
function score(p,r,f){
  const civil=p.role==='governor', general=p.role==='general'
  const weights={command:general?5:1,might:general?4:1,intellect:civil||general?3:2,politics:civil?5:1,charm:civil?4:2}
  const front=p.city===f.frontCity||p.city===f.wingCity
  return Object.entries(r.bonus).reduce((n,[k,v])=>n+weights[k]*Math.min(v,100-p[k]),0)+
    (general&&front?4:0)+(civil&&p.city===f.capital?3:0)
}
function distribute(s,own,people,f){
  const a=s.adventure
  for(const r of relics){
    if(!a.inventory[r.id]||a.locked[r.id])continue
    if(r.slot==='book'){
      const value=c=>r.bonus.cropPct?c.farm:r.bonus.taxPct?c.merchant+pop(c)*.1:r.bonus.craftPct?c.work:Number(c.id===f.capital)
      const target=own.filter(c=>!usageCheck(s,r,c)).sort((a,b)=>value(b)-value(a))[0]
      if(target)command(s,'use',{item:r.id,city:target.id})
      continue
    }
    const old=s.people[a.gear[r.id]]
    if(old&&old.role!=='idle')continue
    const taken=new Set(relics.filter(x=>x.slot===r.slot).map(x=>a.gear[x.id]))
    const target=people.filter(p=>!taken.has(p.id)&&!gearCheck(s,r,p)).sort((a,b)=>score(b,r,f)-score(a,r,f))[0]
    if(target&&(!old||score(target,r,f)>score(old,r,f)+4))command(s,'equip',{item:r.id,person:target.id})
  }
}
function feasible(s,q,own,f,budget){
  const c=s.cities[q.city]
  if(!c||c.owner!==s.player)return false
  if(supplies[q.key])return stocks(c,supplies[q.key])
  switch(q.key){
    case 'works': return own.some(c=>c.project&&!c.project.paused&&c.project.left<=missions.works.months)
    case 'study': return true
    case 'guard': return regular(c)>=140||c.training.length>0||c.id===f.frontCity
    case 'battle': return own.some(c=>c.march?.type==='assault')||f.goal==='military'
    case 'market': return f.goal==='economy'||f.stats?.trade>=360
    case 'pact': return f.goal==='politics'||s.letters.some(l=>l.a===f.id&&l.kind==='alliance')
    case 'goodwill': return c.order>=65&&c.approval>=65
    case 'find': return budget>450&&own.some(c=>hasCandidate(s,c))
    default: return budget>180
  }
}
function contracts(s,own,f,budget){
  const a=s.adventure
  for(const q of [...a.offers]){
    const accept=a.active.length<3&&feasible(s,q,own,f,budget)
    if(accept||q.until===s.month)command(s,'quest',{key:q.key,until:q.until,accept})
  }
  for(const q of a.active)if(supplies[q.key]&&!q.n&&stocks(s.cities[q.city],supplies[q.key]))
    command(s,'deliver',{key:q.key,start:q.start})
}
function seek(s,own,people,f){
  const a=s.adventure
  const pending=a.active.filter(q=>q.n<missions[q.key].goal&&(paths[q.key]||q.key==='journeys')).sort((a,b)=>a.due-b.due)[0]
  // Without an expedition contract, travel only on odd months.
  if(!pending&&s.month%2===0)return
  const options=priorities[f.goal]||priorities[f.aim]||priorities.welfare
  const route=paths[pending?.key]||options.find(k=>pending&&!pending.routes.includes(k))||options[a.trips%options.length]
  const recruits=route==='inn'?new Set(own.filter(c=>hasCandidate(s,c)).map(c=>c.id)):null
  const rating=p=>{
    const c=s.cities[p.city]
    if(route==='inn')return Number(recruits.has(p.city))*300+p.charm+p.politics
    if(route==='bandit')return p.command+p.might+Math.min(100,regular(c)-(c.march?.n||0))-c.order
    if(route==='court')return p.intellect+p.politics+2*(100-c.order)+(100-c.health)
    return p.intellect+p.might+p.politics
  }
  const p=people.filter(p=>{
    const c=s.cities[p.city]
    return c&&c.grain>=3*pop(c)+20&&!travelCheck(s,c,p)
  }).sort((a,b)=>rating(b)-rating(a))[0]
  if(p&&command(s,'go',{person:p.id,city:p.city,route}))resolve(s,own,f,pending)
}
function resolve(s,own,f,pending){
  const a=s.adventure,trip=a.trip,c=s.cities[trip.city]
  const score=choice=>{
    if(decisionCheck(s,trip,choice))return -Infinity
    const d=choice.delta
    if(c.grain+(d.grain||0)<2*pop(c))return -Infinity
    const price=(d.cash||0)+(d.grain||0)*.15+(d.goods||0)*3+(d.wood||0)*2+(d.horse||0)*8+(d.iron||0)*3
    let value=price/10+(choice.credit?30:0)+(d.rep||0)*(f.goal==='politics'?18:6)
    for(const k of ['order','approval','health'])value+=Math.min(100-c[k],d[k]||0)*(f.goal==='welfare'?5:2)
    if(choice.recruit)value+=pending?.key==='find'?100:own.some(x=>!x.general||!x.governor)?50:0
    if(choice.relic!==undefined){
      const r=relics[choice.relic]
      const useful=r.slot==='book'?own.some(c=>!c.blessings[Object.keys(r.bonus)[0]]):!a.inventory[r.id]
      value+=(useful?42:3)+(pending?.key==='collect'?50:0)
    }
    return value
  }
  const best=currentCard(trip).choices.map((v,i)=>({i,value:score(v)})).sort((a,b)=>b.value-a.value)[0]
  if(Number.isFinite(best.value))command(s,'decide',{route:trip.route,index:trip.index,choice:best.i})
}
export function prepare(world,id){
  if(!getAdventure(world,id)||!world.factions[id]?.alive)return
  const s=adventureView(world,id)
  distribute(s,cities(s,id),court(s,id),s.factions[id])
}
export function auto(world,id){
  if(!getAdventure(world,id)||!world.factions[id]?.alive)return
  const s=adventureView(world,id)
  const own=cities(s,id),f=s.factions[id]
  const budget=f.cash-Math.max(2*payroll(s,id),f.guardBudget||0)
  contracts(s,own,f,budget)
  if(budget>=400&&!s.adventure.trip)seek(s,own,court(s,id),f)
}
