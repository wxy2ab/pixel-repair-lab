import {createWorld, cities, pop, regular, tr, log, cityName} from './core.js'
import {chooseEvents, climate, resolveEvent, eventAI, eventIncome, eventEnd} from './events.js'
import {judge, settleRealms, remit, census, recordAllies} from './realm.js'
import {ordered} from './politics-shared.js'
import {snapshot} from './trade.js'
import * as economy from './economy.js'
import * as war from './war.js'
import * as politics from './politics.js'
import * as adventure from './adventure.js'
import * as expeditions from './adventure-ai.js'
import {initHeroes,openHeroes,endHeroes} from './heroes.js'

export const systems={economy,war,politics,adventure}

export function totals(s,id=s.player){
  const own=cities(s,id),f=s.factions[id]
  const sum=fn=>own.reduce((v,c)=>v+fn(c),0)
  return {month:s.month,count:own.length,cash:f.cash,grain:sum(c=>c.grain),population:sum(pop),
    soldiers:sum(regular),science:f.science,rep:f.rep,score:f.stats?.score||0}
}
function openMonth(s){
  s.phase='plan'
  s.asylum={}
  for(const c of Object.values(s.cities)){
    c.changed=false
    c.ledger={}
  }
  Object.assign(s,climate(s))
  politics.open(s)
  war.open(s)
  economy.open(s)
  s.events=s.events.filter(e=>{
    if(s.cities[e.city]?.owner===e.owner)return true
    delete s.factions[e.owner].cool?.[e.id]
    return false
  })
  s.opening=totals(s)
  for(const claim of s.claims.filter(x=>x.month===s.month)){
    const c=s.cities[claim.city]
    const stored=Math.min(550,Math.max(0,economy.limits(s,c).grain-c.grain))
    c.grain+=stored
    c.ledger.loan=stored
    c.ledger.loanLost=550-stored
    c.baseline.grain=c.grain
    snapshot(c,s)
    log(s,c.name+' 义仓还粮 550，入仓 '+stored,cityName({...s,lang:'en'},c.id)+' stored '+stored+' of 550 grain repaid.',c.owner,c.id)
  }
  s.claims=s.claims.filter(x=>x.month>s.month)
  openHeroes(s)
  adventure.open(s)
}
export function newGame(options={}){
  const s=createWorld(options)
  s.testing=!!options.testing
  s.classic=!!options.classic
  s.auto=!!options.auto
  s.manual=options.manual??true
  s.guidance=options.guidance??true
  s.target=s.factions[s.player].aim
  s.expansion=3
  politics.init(s)
  economy.init(s)
  war.init(s)
  initHeroes(s)
  adventure.init(s)
  openMonth(s)
  return s
}
export function order(s,o){
  if(s.phase!=='plan')return tr(s,'本月已封令','Orders locked')
  if(o.type==='event'){
    const e=s.events.find(x=>x.owner===s.player)
    return e?resolveEvent(s,e,o.yes):tr(s,'奏报已失效','Message expired')
  }
  const m=systems[o.type.split('.')[0]]
  if(!m)return tr(s,'指令无效','Invalid order')
  const error=m.order(s,o)
  if(!error&&m!==adventure)adventure.reconcile(s)
  return error
}
export function advance(s){
  if(s.phase!=='plan')return
  for(const e of s.events)if(e.choice===undefined){
    if(e.owner===s.player&&!s.auto)resolveEvent(s,e,false)
    else eventAI(s,e)
  }
  if(!s.testing)for(const id of ordered(s)){
    if(!s.factions[id].alive)continue
    if(id!==s.player||s.auto){
      expeditions.prepare(s,id)
      politics.auto(s,id)
      economy.auto(s,id)
      war.auto(s,id)
      expeditions.auto(s,id)
    }else economy.auto(s,id)
  }
  politics.lock(s)
  war.lock(s)
  s.phase='battle'
  proceed(s)
}
export function proceed(s,accept=false){
  if(s.phase==='battle'){
    if(war.fight(s))return
    recordAllies(s)
    politics.deliver(s)
    for(const f of Object.values(s.factions)){
      if(f.sanctuary&&s.cities[f.sanctuaryCity]?.owner!==f.id)f.sanctuary=''
    }
    economy.settle(s)
    eventIncome(s)
    politics.produce(s)
    economy.produce(s)
    remit(s)
    war.produce(s)
    war.pay(s)
    economy.pay(s)
    politics.pay(s)
    economy.end(s)
    politics.end(s)
    war.end(s)
    eventEnd(s)
    endHeroes(s)
    adventure.end(s)
    economy.capStores(s)
    census(s)
  }else if(s.phase==='asylum'){
    s.asylum[s.request.id]=accept
    delete s.request
  }else return
  if(!settleRealms(s))return
  adventure.reconcile(s)
  judge(s)
  const end=totals(s)
  s.report={month:s.month,clashes:s.clashes,start:s.opening,end,
    shipments:s.convoys.filter(x=>x.seller===s.player||x.buyer===s.player),
    cities:cities(s,s.player).map(c=>({id:c.id,ledger:c.ledger,grain:c.grain,crop:c.crop,pop:pop(c),soldiers:regular(c)}))}
  s.history.push(end)
  s.logs=s.logs.filter(x=>x.month>s.month-12)
  if(s.phase!=='over')nextMonth(s)
}
function nextMonth(s){
  if(!s.testing)chooseEvents(s)
  else s.events=[]
  s.month++
  openMonth(s)
}
export function continueCampaign(s){
  if(s.phase!=='over'||!s.factions[s.player].alive)return
  s.sandbox=true
  nextMonth(s)
}
