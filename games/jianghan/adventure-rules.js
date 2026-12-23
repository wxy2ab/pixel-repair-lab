// All domain effects go through order() and the ordinary P0/P6 hooks.
// No timestamps or random stream are required to replay exploration choices.
import {cities,cityName,clamp,log,regular,tr} from './core.js'
import {adventureSeed} from './seed.js'
import {holders,stats,importLoss,localRecord,willing} from './politics-shared.js'
import {routes,relics,encounters,missions,labels,supplies} from './adventure-content.js'

export const cost={cash:-50,grain:-20}
export const cityEffects=['cropPct','taxPct','craftPct','research']
const idName=(s,c)=>cityName({...s,lang:'en'},c.id)
const text=(s,k)=>tr(s,...labels[k])
const home=(s,p)=>p?.owner===s.player&&holders(p)
const homeCity=(s,c)=>c?.owner===s.player
const allies=s=>Object.keys(s.factions).filter(id=>s.factions[id].alive&&willing(s,s.player,id,'alliance'))
const houses=s=>Object.values(s.people)
const candidates=(s,c)=>houses(s).filter(p=>p.city===c.id&&p.role==='free'&&!p.owner&&!p.busy&&p.left+3<=s.month)
const branches=Object.keys(routes)
export const dateText=(s,m)=>tr(s,'第 '+m+' 月','Month '+m)
const positive=n=>Number.isSafeInteger(n)&&n>0

function archive(s,zh,en,city=''){
  const a=s.adventure
  a.records.unshift({month:s.month,zh,en,city})
  a.records.length=Math.min(24,a.records.length)
  log(s,zh,en,s.player,city)
}

function give(s,index,city){
  const a=s.adventure, r=relics[index]
  if(r.slot!=='book' && a.inventory[index]){
    s.factions[s.player].cash+=90
    archive(s,'已有'+r.zh+'，以副本换得 90 文。','A second '+r.en+' was exchanged for 90 coins.',city)
    return
  }
  a.inventory[index]++
  archive(s,'获得'+r.zh+'。','Acquired '+r.en+'.',city)
}

const heirlooms={F1:10,F2:6,F3:9,F4:5,F5:7,F6:3}
const lords=Object.keys(heirlooms)
export const getAdventure=(s,id=s.player)=>id===s.player?s.adventure:s.rivalAdventures?.[id]

// Share the actual treasury, people, cities and transfer queue. Only the
// journal and the identity used to authorize orders depend on the ruler.
// Never change the world's player, even while an order is being applied.
export function adventureView(s,id){
  return {...s,player:id,adventure:getAdventure(s,id),auto:false,logs:id===s.player?s.logs:[]}
}
function ledger(s,id){
  const a={inventory:relics.map(()=>0),gear:{},locked:{},trip:null,cursors:{},records:[],offers:[],active:[],won:0,failed:0,refused:0,
    opened:s.month,trips:0,accepted:0,used:0,equipped:0,recruited:0}
  if(s.factions[id]?.alive){
    a.inventory[heirlooms[id]]=1
    issueBoard({...s,player:id,adventure:a})
  }
  return a
}
export function init(s){
  if(!s.adventure){
    s.adventure=ledger(s,s.player)
    for(const c of Object.values(s.cities))c.blessings??=Object.fromEntries(cityEffects.map(k=>[k,0]))
  }
  if(!s.rivalAdventures)s.rivalAdventures=Object.fromEntries(lords.filter(id=>id!==s.player).map(id=>[id,ledger(s,id)]))
}
export function migrate(s){
  // Prior saves did not count expeditions or item use. Retain the known
  // contracts and start those new counters on the migration month.
  init(s)
  // V2 simulations stored an empty player board. Treat that ruler exactly
  // like the other five, independent of the previous observer.
  if(s.auto&&s.adventure.opened===undefined)s.adventure=ledger(s,s.player)
  const a=s.adventure
  a.cursors??={}
  a.accepted=a.won+a.failed+a.active.length
  a.trips=Number(!!a.trip)
  a.used=a.equipped=a.recruited=0
  s.expansion=3
}
export function open(s){
  init(s)
  for(const id of lords)openLedger(adventureView(s,id))
}
function openLedger(s){
  const a=s.adventure
  if(a.opened===s.month)return
  a.opened=s.month
  if(a.trip){
    const {route,month}=a.trip
    a.cursors[route]=(a.cursors[route]??month-1)+1
    a.trip=null
  }
  a.locked={}
  returnGear(s)
  a.offers=a.offers.filter(o=>o.until>=s.month)
  if((s.month-1)%3===0 && !a.offers.length)issueBoard(s)
}

const fieldMissions=['justice','patrol','find','collect','journeys']
const townMissions=['relief','works','guard','equip','study','stable','market','goodwill','road','pact','battle']
function issueBoard(s){
  const own=cities(s,s.player), a=s.adventure
  if(!own.length)return
  const season=Math.floor((s.month-1)/3)
  for(const [j,pool] of [fieldMissions,townMissions].entries()){
    const start=(season+(season&&adventureSeed(s.seed,2+j)))%pool.length
    const key=pool.slice(start).concat(pool.slice(0,start)).find(k=>
      !a.active.some(v=>v.key===k) && (k!=='find'||own.some(c=>candidates(s,c).length)) &&
      (k!=='pact'||Object.keys(s.factions).some(id=>id!==s.player&&s.factions[id].alive&&!willing(s,id,s.player,'alliance'))))
    const city=own[(season+j)%own.length].id
    a.offers.push({key,city,until:3*(season+1)})
  }
}

function questOrder(s,o){
  const a=s.adventure, i=a.offers.findIndex(v=>v.key===o.key&&v.until===o.until)
  if(i<0 || a.offers[i].until<s.month)return tr(s,'委托已过期','Offer expired')
  const offer=a.offers[i], def=missions[o.key]
  if(o.accept===true){
    if(!homeCity(s,s.cities[offer.city]))return tr(s,'委托地已易主','Host city lost')
    if(a.active.length>=3)return tr(s,'最多同时承接三项委托','At most three active commissions')
    const due=s.month+def.months-1
    a.accepted++
    a.active.push({city:offer.city,key:o.key,start:s.month,due,n:0,routes:[],allies:o.key==='pact'?allies(s):[]})
    archive(s,'承接「'+def.zh+'」，第 '+due+' 月末到期。','Accepted '+def.en+'. Due at the end of month '+due+'.',offer.city)
  }else if(o.accept===false){
    a.refused++
    archive(s,'婉拒「'+def.zh+'」，无损失。','Declined '+def.en+' without penalty.',offer.city)
  }else return tr(s,'请选择承接或婉拒','Please accept or decline')
  a.offers.splice(i,1)
}

function destination(s,k,c){return k==='cash'||k==='science'||k==='rep'?s.factions[s.player]:c}
function lacks(s,c,delta){
  for(const [k,n] of Object.entries(delta)){
    if(n<0 && ['cash','grain','horse','wood','stone','iron','goods'].includes(k) && destination(s,k,c)[k]<-n)
      return text(s,k)+tr(s,'还差 ',' short by ')+(-n-destination(s,k,c)[k])
  }
}

function apply(s,c,p,delta){
  for(const [k,n] of Object.entries(delta)){
    const target=k==='loyalty'?p:destination(s,k,c)
    if(n<0 && c.imported && k in c.imported)importLoss(c,k,-n)
    target[k]+=n
    if(['approval','order','health','rep','loyalty'].includes(k))target[k]=clamp(target[k])
    if(k==='science')target[k]=Math.min(999,target[k])
  }
}

export function deliveryCost(q){
  return Object.fromEntries(Object.entries(supplies[q.key]).map(([k,n])=>[k,-n]))
}

export function deliveryCheck(s,q){
  if(!q||!Object.hasOwn(supplies,q.key)||q.n)return tr(s,'没有待交物资','No delivery outstanding')
  const c=s.cities[q.city]
  if(!homeCity(s,c))return tr(s,'委托地已易主','Host city lost')
  return lacks(s,c,deliveryCost(q))
}
function deliver(s,o){
  const q=s.adventure.active.find(x=>x.key===o.key&&x.start===o.start)
  const error=deliveryCheck(s,q)
  if(error)return error
  apply(s,s.cities[q.city],null,deliveryCost(q))
  q.n=1
  archive(s,'「'+missions[q.key].zh+'」物资已交，月末验收。','Supplies delivered for '+missions[q.key].en+'. Review at month end.',q.city)
}

// Only the first visit depends on the month. Advance one card per return
// to this route so even a yearly patrol sees fresh stories. Reloads are stable.
export function sceneIndex(s,city,route){
  const n=Number(city.slice(1))
  const offset=s.adventure?.cursors?.[route]??s.month-1
  const index=adventureSeed(s.seed,4+Object.keys(routes).indexOf(route))*(route==='inn'?1:3)+n*5+offset
  return index%(route==='inn'?3:4)
}

export function travelCheck(s,c,p){
  if(s.adventure.trip)return tr(s,'本月已出访','You already traveled this month')
  if(!homeCity(s,c)||p?.city!==c.id||!home(s,p)||p.busy)
    return tr(s,'需派一名本城未领差事的官员','Choose an unassigned local officer')
  return lacks(s,c,cost)
}
function go(s,o){
  const a=s.adventure,c=s.cities[o.city],p=s.people[o.person]
  if(!Object.hasOwn(routes,o.route))return tr(s,'去处无效','Unknown destination')
  const error=travelCheck(s,c,p)
  if(error)return error
  let index=sceneIndex(s,c.id,o.route),candidate=''
  if(o.route==='inn'){
    const pool=candidates(s,c)
    if(pool.length)candidate=pool[(index+adventureSeed(s.seed,8)+s.month)%pool.length].id
    else index=3
  }
  apply(s,c,null,cost)
  p.busy=true
  a.trips++
  a.trip={route:o.route,index,person:p.id,city:c.id,candidate,month:s.month,choice:null}
  const [zh,en]=routes[o.route]
  archive(s,p.zh+' 探访'+zh+'。',p.en+' visited the '+en+'.',c.id)
}

export const currentCard=trip=>encounters[trip.route][trip.index]
export function decisionCheck(s,trip,choice){
  if(!trip || trip.choice!==null || !choice)return tr(s,'此事已结','This matter is closed')
  const c=s.cities[trip.city],p=s.people[trip.person]
  if(!home(s,p)||!homeCity(s,c)||p.city!==c.id)return tr(s,'官员或城池已易主','Officer or city unavailable')
  if(choice.recruit){
    if(c.hired)return tr(s,'本城已发过聘书','A recruit is already on the way')
    if(!candidates(s,c).some(v=>v.id===trip.candidate))return tr(s,'对方已离开','The candidate has departed')
  }
  for(const [k,n] of Object.entries(choice.need||{})){
    const amount=k==='regular'?regular(c)-(c.march?.n||0):p[k]
    if(amount<n)return text(s,k)+' '+amount+' / '+n
  }
  return lacks(s,c,choice.delta)
}

function decide(s,o){
  const a=s.adventure, trip=a.trip
  if(!trip||o.route!==trip.route||o.index!==trip.index||!Number.isInteger(o.choice))return tr(s,'请先选定出访地','Choose a destination first')
  const card=currentCard(trip),choice=card.choices[o.choice]
  const error=decisionCheck(s,trip,choice)
  if(error)return error
  const c=s.cities[trip.city],p=s.people[trip.person]
  apply(s,c,p,choice.delta)
  trip.choice=o.choice
  localRecord(p,s.month,card.zh+' · '+choice.zh,card.en+' · '+choice.en)
  archive(s,p.zh+' · '+card.zh+' · '+choice.zh,p.en+' · '+card.en+' · '+choice.en,c.id)
  if(choice.relic!==undefined){
    if(a.inventory[choice.relic]&&relics[choice.relic].slot!=='book')trip.duplicate=true
    give(s,choice.relic,c.id)
  }
  if(choice.recruit){
    const person=s.people[trip.candidate]
    a.recruited++
    person.busy=c.hired=true
    s.transfers.push({owner:s.player,price:240,steps:[{id:person.id,from:c.id,original:'free',city:c.id,role:'idle',over:''}]})
    archive(s,person.zh+' 应邀，下月到任。',person.en+' accepted and will arrive next month.',c.id)
  }
  for(const q of a.active){
    if(q.key==='journeys' && !q.routes.includes(trip.route)){q.routes.push(trip.route);q.n=q.routes.length}
    if((q.key==='find'&&choice.recruit)||(q.key==='collect'&&trip.route==='ruins'&&choice.relic!==undefined)||
       (q.key==='justice'&&trip.route==='court'&&choice.credit)||(q.key==='patrol'&&trip.route==='bandit'&&choice.credit))q.n++
  }
}

export function relicStatus(s,index){
  const a=s.adventure, who=a.gear[index]
  if(who)return s.people[who]
}
function worn(s,p){
  return relics.filter(r=>s.adventure.gear[r.id]===p.id)
}
export function gearPreview(s,p,replacement){
  const items=worn(s,p).filter(r=>r.slot!==replacement?.slot)
  if(replacement)items.push(replacement)
  const preview={}
  for(const k of stats){
    const natural=p[k]-(p.gearBonus?.[k]||0)
    const total=items.reduce((n,r)=>n+(r.bonus[k]||0),0)
    preview[k]=Math.min(100,natural+total)
  }
  return preview
}
function updateGear(s,p){
  if(!p)return
  const preview=gearPreview(s,p)
  const bonus={}
  for(const k of stats){
    bonus[k]=preview[k]-(p[k]-(p.gearBonus?.[k]||0))
    p[k]=preview[k]
  }
  if(worn(s,p).length)p.gearBonus=bonus
  else delete p.gearBonus
}
export function reconcile(s){
  for(const id of lords)returnGear(adventureView(s,id))
}
function returnGear(s){
  const a=s.adventure
  if(!a)return
  for(const [index,id] of Object.entries(a.gear)){
    const p=s.people[id]
    if(home(s,p))continue
    delete a.gear[index]
    updateGear(s,p)
    const r=relics[index]
    archive(s,r.zh+' 已收回府库。',r.en+' returned to the vault.')
  }
}

export function gearCheck(s,r,person){
  const a=s.adventure,old=relicStatus(s,r.id)
  if(!a.inventory[r.id]||r.slot==='book')return tr(s,'未持有此装备','Equipment unavailable')
  if(a.locked[r.id])return tr(s,'此物本月已调配','Moved this month')
  if(old?.busy || person?.busy)return tr(s,'领差事后不能更换装备','Cannot change gear after assignment')
  if(!person)return old?undefined:tr(s,'请先选择武将','Choose an officer')
  if(!home(s,person)||old===person)return tr(s,'已装备或人选无效','Already equipped or unavailable')
  const replacement=worn(s,person).find(item=>item.slot===r.slot)
  if(replacement&&a.locked[replacement.id])return tr(s,'此栏本月已调配','This slot was just filled')
}

function equip(s,o,r){
  const a=s.adventure,old=relicStatus(s,r.id),person=s.people[o.person]
  if(o.person!==''&&!person)return tr(s,'请选择武将','Choose an officer')
  const error=gearCheck(s,r,person)
  if(error)return error
  if(person){
    const slot=worn(s,person).find(x=>x.slot===r.slot)
    if(slot){
      delete a.gear[slot.id]
      a.locked[slot.id]=true
    }
    a.equipped++
    a.gear[r.id]=person.id
  }else delete a.gear[r.id]
  a.locked[r.id]=true
  updateGear(s,old)
  updateGear(s,person)
  if(person)archive(s,person.zh+' 装备'+r.zh+'。',person.en+' equipped '+r.en+'.',person.city)
  else archive(s,old.zh+' 卸下'+r.zh+'。',old.en+' removed '+r.en+'.',old.city)
}

export function usageCheck(s,r,c){
  if(!homeCity(s,c))return tr(s,'须用于直辖城','Choose one of your own cities')
  if(r.slot!=='book'||!s.adventure.inventory[r.id])return tr(s,'府库中没有此城策','Charter not available')
  if(c.blessings[Object.keys(r.bonus)[0]])return tr(s,'该城已推行此策','Already in force here')
}
function use(s,o,r){
  const c=s.cities[o.city],error=usageCheck(s,r,c)
  if(error)return error
  s.adventure.inventory[r.id]--
  s.adventure.used++
  Object.assign(c.blessings,r.bonus)
  archive(s,c.name+' 推行'+r.zh+'，城策留存，原件耗尽。',idName(s,c)+' adopted '+r.en+'. The charter was consumed.',c.id)
}
export function order(s,o){
  const a=s.adventure
  const bad=tr(s,'此令已失效','Invalid or expired order')
  if(!a||s.phase!=='plan'||s.auto||!s.factions[s.player]?.alive)return bad
  if(o.type==='adventure.go')return go(s,o)
  if(o.type==='adventure.decide')return decide(s,o)
  if(o.type==='adventure.quest')return questOrder(s,o)
  if(o.type==='adventure.deliver')return deliver(s,o)
  if(!Number.isInteger(o.item)||!relics[o.item])return bad
  if(o.type==='adventure.equip')return equip(s,o,relics[o.item])
  if(o.type==='adventure.use')return use(s,o,relics[o.item])
  return bad
}

function progress(s,q,own){
  const c=s.cities[q.city]
  if(q.key==='works')q.n+=own.filter(x=>x.ledger.completed).length
  if(q.key==='guard')q.n=regular(c)
  if(q.key==='study')q.n+=own.reduce((v,x)=>v+(x.ledger.research||0),0)
  if(q.key==='market')q.n+=s.tradeHistory.filter(v=>v.month===s.month&&(v.buyer===s.player||v.seller===s.player)).reduce((n,v)=>n+v.value,0)
  if(q.key==='goodwill')q.n=c.order>=70&&c.approval>=70?q.n+1:0
  if(q.key==='battle')q.n+=s.clashes.filter(x=>x.winner===s.player).length
  if(q.key==='pact')q.n=allies(s).filter(id=>!q.allies.includes(id)).length
}

export function end(s){
  for(const id of lords)settleLedger(adventureView(s,id))
}
function settleLedger(s){
  const a=s.adventure
  if(a.lastEnd===s.month)return
  a.lastEnd=s.month
  if(a.trip?.choice===null){
    a.trip.choice=-1
    archive(s,'探访未作裁断，随行人员已返回。','The party returned without a decision.',a.trip.city)
  }
  returnGear(s)
  const own=cities(s,s.player)
  a.active=a.active.filter(q=>{
    const def=missions[q.key],c=s.cities[q.city],lost=!homeCity(s,c)
    progress(s,q,own)
    if(!lost&&q.n>=def.goal){
      a.won++
      archive(s,'「'+def.zh+'」如约办妥。','Commission fulfilled · '+def.en,q.city)
      give(s,def.reward,q.city)
      return false
    }
    if(!lost&&q.due>s.month)return true
    a.failed++
    const penalty=lost?{rep:def.penalty.rep}:def.penalty
    apply(s,c,null,penalty)
    const deltas=en=>Object.entries(penalty).map(([k,n])=>labels[k][en]+' '+n).join(' · ')
    archive(s,'「'+def.zh+'」'+(lost?'委托地失守':'逾期')+'，'+deltas(0),def.en+' · '+(lost?'Host city lost':'Overdue')+' · '+deltas(1),q.city)
    return false
  })
  a.offers=a.offers.filter(v=>v.until>s.month&&homeCity(s,s.cities[v.city]))
}

export function pending(s){
  const a=s.adventure
  return a?Number(a.trip?.choice===null)+a.active.filter(q=>q.due<=s.month&&q.n<missions[q.key].goal).length:0
}

const check=ok=>{if(!ok)throw Error('存档中的探索、宝物或委托数据无效 / Invalid adventure data')}
export function validate(s){
  const rivals=s.rivalAdventures
  check(rivals&&Object.keys(rivals).length===lords.length-1&&!Object.hasOwn(rivals,s.player))
  const equipped=new Set()
  for(const id of lords)validateLedger(adventureView(s,id),equipped)
  for(const p of houses(s))if(!equipped.has(p.id))check(p.gearBonus===undefined)
  for(const c of Object.values(s.cities)){
    const b=c.blessings
    check(b&&Object.keys(b).length===cityEffects.length)
    for(const k of cityEffects)check(b[k]===0||b[k]===relics.find(r=>r.bonus[k]).bonus[k])
  }
}
function validateLedger(s,equipped){
  const unique=a=>new Set(a).size===a.length
  const count=n=>Number.isSafeInteger(n)&&n>=0
  const record=v=>v&&typeof v==='object'&&!Array.isArray(v)
  const a=s.adventure
  check(record(a)&&Array.isArray(a.inventory)&&a.inventory.length===relics.length)
  check(['won','failed','refused','trips','accepted','equipped','used','recruited'].every(k=>count(a[k])))
  for(const m of [a.opened,a.lastEnd])check(m===undefined||positive(m)&&m<=s.month)
  // Contracts settle after the final battle, before asylum and victory checks.
  if(a.lastEnd===s.month)check(s.phase==='asylum'||s.phase==='over')
  check(record(a.gear)&&record(a.locked)&&a.inventory.every((n,i)=>count(n)&&(relics[i].slot==='book'||n<=1)))
  const slots=[]
  for(const [i,id] of Object.entries(a.gear)){
    check(/^(?:[0-9]|1[01])$/.test(i)&&a.inventory[i]===1&&Object.hasOwn(s.people,id))
    if(s.phase==='plan')check(home(s,s.people[id]))
    slots.push(id+'-'+relics[i].slot)
  }
  check(unique(slots))
  for(const [i,locked] of Object.entries(a.locked))check(/^(?:[0-9]|1[01])$/.test(i)&&a.inventory[i]&&locked===true)
  for(const id of new Set(Object.values(a.gear))){
    const p=s.people[id]
    check(!equipped.has(id))
    equipped.add(id)
    check(record(p.gearBonus)&&Object.keys(p.gearBonus).length===stats.length)
    for(const k of stats){
      const modifier=p.gearBonus[k],raw=p[k]-modifier
      const bonus=worn(s,p).reduce((n,v)=>n+(v.bonus[k]||0),0)
      check(count(modifier)&&count(raw)&&modifier===Math.min(100-raw,bonus))
    }
  }
  check(record(a.cursors))
  for(const [route,n] of Object.entries(a.cursors))check(branches.includes(route)&&positive(n)&&n<s.month)
  const trip=a.trip
  if(trip!==null){
    check(record(trip)&&trip.month===s.month&&Object.hasOwn(s.cities,trip.city)&&Object.hasOwn(s.people,trip.person))
    check(branches.includes(trip.route)&&count(trip.index)&&trip.index<encounters[trip.route].length)
    check(trip.choice===null||Number.isInteger(trip.choice)&&trip.choice>=-1&&trip.choice<currentCard(trip).choices.length)
    check(trip.route==='inn'&&trip.index!==3?Object.hasOwn(s.people,trip.candidate):trip.candidate==='')
    check((trip.route==='inn'&&trip.index===3)||trip.index===sceneIndex(s,trip.city,trip.route))
    if(s.phase==='plan'){
      const p=s.people[trip.person]
      check(home(s,p)&&homeCity(s,s.cities[trip.city])&&p.busy&&p.city===trip.city)
    }
    if(trip.duplicate!==undefined){
      const item=currentCard(trip).choices[trip.choice]?.relic
      check(trip.duplicate===true&&item!==undefined&&relics[item].slot!=='book'&&a.inventory[item]===1)
    }
  }
  check(Array.isArray(a.offers)&&a.offers.length<=2&&Array.isArray(a.active)&&a.active.length<=3)
  check(a.accepted===a.won+a.failed+a.active.length&&a.recruited<=a.trips)
  check(a.trips<=s.month&&(!trip||a.trips>0))
  const all=[...a.offers,...a.active]
  for(const q of all)check(record(q)&&Object.hasOwn(missions,q.key)&&Object.hasOwn(s.cities,q.city))
  check(unique(all.map(q=>q.key)))
  for(const q of a.offers)check(positive(q.until)&&q.until===Math.ceil(s.month/3)*3)
  for(const q of a.active){
    check(positive(q.start)&&q.start<=s.month&&q.due===q.start+missions[q.key].months-1&&q.due>=s.month&&count(q.n))
    check(Array.isArray(q.allies)&&unique(q.allies)&&q.allies.every(id=>Object.hasOwn(s.factions,id)))
    check(Array.isArray(q.routes)&&unique(q.routes)&&q.routes.every(id=>branches.includes(id)))
    check(q.key==='journeys'?q.n===q.routes.length:q.routes.length===0)
    check(q.key==='pact'||q.allies.length===0)
    if(Object.hasOwn(supplies,q.key))check(q.n<=1)
  }
  check(Array.isArray(a.records)&&a.records.length<=24)
  for(const x of a.records)check(record(x)&&positive(x.month)&&x.month<=s.month&&
    (x.city===''||Object.hasOwn(s.cities,x.city))&&typeof x.zh==='string'&&typeof x.en==='string')
}
