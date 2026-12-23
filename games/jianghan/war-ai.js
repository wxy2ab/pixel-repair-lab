import { cities, around, edge, hostile, army, regular, level, pop } from './core.js'
import { draw } from './seed.js'
import { locality } from './locality.js'
import { willing } from './politics.js'
import { payroll } from './politics-shared.js'
import { foodForecast } from './economy.js'
import { unitStats, estimate, countTroops, batchSum } from './war-tables.js'
import {
  applyMilitary, batchLimit, draftLimit, canTrain, fee, nextSlot, intelligence,
} from './war-camp.js'

const border = (s,c) => around(s,c.id).some(d => hostile(s,c.owner,d.owner))
const openRoad = (s,c,d) => !s.blocked.includes(edge(c.id,d.id).edge)
const looking = (s,c,d) => intelligence(s,d,c.owner)
const low = c => c.grain < 3 * pop(c) || !!c.penalty
const guarded = (c,f) => Math.max(f.rearguard, (f.stats?.owned||0)>3?90:0, c.seat ? 60 : 0, c.order < 55 ? 50 : 0)
const safe = (s,c,draft=0,march=0) => {
  // Campaigns can accept a six-month reserve at the end of the forecast.
  // Keep at least two months in store throughout the forecast.
  const forecast=foodForecast(s,c,{draft,march,auto:true})
  return forecast.safe || (s.factions[c.owner].goal==='military' && forecast.min>=2*pop(c)&&forecast.end>=6*pop(c))
}
const byId = (a,b) => a.id.localeCompare(b.id)

// A seaborne merchant without a land outlet may invest in one independent
// port instead of negotiating passage everywhere. A cautious council still
// prefers treaties. No target is allowed to cancel an existing agreement.
function portBid(s,f,home) {
  if (f.aim!=='economy'||f.goal!=='economy'||home.length>2||s.month>22||
      f.cash<2400 || f.stats?.peers>=5 || home.some(c=>low(c)||border(s,c)||
        around(s,c.id).some(d=>edge(c.id,d.id).mode!=='water'))) return null
  const offers=[]
  for(const c of home)for(const d of around(s,c.id)){
    if (!d.owner.startsWith('N')||!openRoad(s,c,d)||!around(s,d.id).some(n=>edge(d.id,n.id).mode==='land'))continue
    if (['commerce','passage','truce','alliance','endorse'].some(k=>willing(s,f.id,d.owner,k)))continue
    if (s.tradeHistory.some(h=>h.month>s.month-12&&[h.seller,h.buyer].includes(f.id)&&[h.seller,h.buyer].includes(d.owner)))continue
    const road=edge(c.id,d.id)
    const preference=draw(s.seed,11,Number(road.edge.slice(1)))%100
    const value=preference+Math.min(15,c.troops.navy/3)+(c.id===f.frontCity&&d.id===f.frontTarget?22:0)
    if(value>=84)offers.push({c,d,value})
  }
  return offers.sort((a,b)=>b.value-a.value)[0]
}

function chooseFront(s,f,home) {
  if (f.aim === 'local') return []
  const list = []
  const bid=portBid(s,f,home)
  for (const c of home) {
    for (const d of around(s,c.id)) {
      const id = d.owner
      if (id === f.id || !openRoad(s,c,d)) continue
      const enemy = hostile(s,f.id,id), danger = !!s.factions[id].warning
      if (!enemy) {
        if (!(bid?.c===c&&bid.d===d) && (f.goal || f.aim) !== 'military' && (!danger || Object.values(f.streak || {}).some(Boolean))) continue
        if (s.month <= 3 && s.scenario !== 'frontier' && id.startsWith('F')) continue
        if (['commerce','passage','truce','alliance','endorse'].some(k=>willing(s,f.id,id,k))) continue
      }
      const duty = s.duties?.some(r=>r.actor === f.id && !r.done && !r.paid && r.enemy === id)
      const report = looking(s,c,d)
      // Prefer a reachable county seat but leave a well defended enemy
      // border to its garrison if a lighter approach is available.
      const strength = Math.min(300, Math.max(0, regular(c)-guarded(c,f)))
      const overmatch = Math.max(0,report.estimate-3000)
      const depth = around(s,d.id).filter(v=>v.seat&&v.owner!==f.id).length
      // Owning a second ballot matters more than a distant seat to a
      // one-city claimant. A route's strategic priority stays fixed all game.
      const consolidateCounty=(f.aim==='welfare' || f.aim==='politics' && home.length===1)
        && d.county===c.county && id.startsWith('N')
      const priority = draw(s.seed,12,Number(edge(c.id,d.id).edge.slice(1)))%(f.aim==='military'?110:45)
      const score = (consolidateCounty?150:0) + priority + 25 * danger + 60 * d.seat + 30 * id.startsWith('N') + 16 * (edge(c.id,d.id).node==='field')
        + 12 * depth + 8 * !!report.month + Math.floor(strength / 5)
        - Math.floor(report.estimate / 90) - Math.floor(overmatch / 10)
        - 50 * low(c) + 6 * enemy + 14 * (c.id===f.frontCity)
      list.push({c,d,score,rank:duty ? 1 : 0,port:bid?.c===c&&bid.d===d})
    }
  }
  return list.sort((a,b)=>b.rank-a.rank || b.score-a.score || byId(a.d,b.d) || byId(a.c,b.c))
}

export function planFront(s) {
  for (const f of Object.values(s.factions)) {
    const list = f.alive ? chooseFront(s,f,cities(s,f.id)) : []
    const best = list[0]
    f.portTarget=best?.port?best.d.owner:''
    f.wingCity=''
    f.wingTarget=''
    // Expansionists contest two fronts early. Sentinels in the border war
    // secure a third base before committing another column.
    const consolidate = f.aim==='military' && (s.classic || f.style!=='expansion') &&
      ((!s.classic && s.scenario==='frontier') || draw(s.seed,14,Number(f.id.slice(1)))%2===0)
    if (best && f.goal==='military' && (f.stats?.owned||0)>=(consolidate?3:2)) {
      const wing=list.find(v=>v.c!==best.c && v.d!==best.d && !low(v.c))
      if (wing && f.cash>3*payroll(s,f.id)) {
        f.wingCity=wing.c.id
        f.wingTarget=wing.d.id
      }
    }
    f.frontCity = best?.c.id || ''
    f.frontTarget = best?.d.id || ''
  }
}

// Quick-fill, routine transfers and blockades use standard troop priority.
export function selectTroops(c,d,limit,transfer=false) {
  const water = edge(c.id,d.id).mode === 'water'
  const sequence = transfer ? ['spear','bow','shield','crossbow','horse','navy','engine']
    : [...(water ? ['navy'] : []), ...(d.wall ? ['engine'] : []), 'crossbow','shield','bow',
      ...(!water ? ['navy'] : []),'horse','spear',...(!d.wall ? ['engine'] : [])]
  const units = {}
  for (const k of sequence) {
    units[k] = Math.min(Math.max(limit,0),c.troops[k])
    limit -= units[k]
  }
  return units
}

function offensive(s,c,d,f) {
  // Bring the home regiment after the gate detachment, then fill the
  // remaining space with ranged troops. Each pass takes only what's left.
  let room=Math.min(300,Math.max(0,regular(c)-guarded(c,f)))
  const units={}
  const water=edge(c.id,d.id).mode==='water'
  for(const k of ['spear',...(d.wall?['engine']:[]),locality(c).unit,...(water?['navy']:[]),'crossbow','bow','horse','navy','shield','spear','engine']){
    const have=units[k]||0
    const cap=k==='spear' && units[k]===undefined ? 40 : room
    const take=Math.min(c.troops[k]-have,cap,room)
    units[k]=have+take
    room-=take
  }
  const n = countTroops(units)
  const power = estimate(units,true)
  const guard = looking(s,c,d).estimate
  const ready = power * 100 >= guard * f.attackPct && (n>=(f.aim==='politics'?190:230) || guard<1300)
  const enemy = hostile(s,f.id,d.owner)
  // A simultaneous assault must not reset the other front's siege clock.
  const siege = c.id === f.wingCity ? (f.wingSiege ??= {}) : f
  if (siege.stalledAt !== d.id || !enemy || regular(c) < f.frontReady || ready || !d.wall) {
    siege.stalled = 0
    siege.stalledAt = d.id
  }
  const trial = siege.stalled >= 3 && units.engine >= 30 && power * 100 >= guard * 90
  if (!ready && regular(c) >= f.frontReady && enemy && d.wall) siege.stalled++
  if (n < 40 || c.march || low(c)) return
  if(f.portTarget===d.owner && !enemy){
    if(units.navy<30 || !safe(s,c,0,Math.min(n,60)))return
    // Disrupt a supply route while the siege train is gathering.
    if(!ready && n>=140 && n<230){
      applyMilitary(s,{type:'war.march',mission:'blockade',declare:true,city:c.id,to:d.id,
        units:selectTroops(c,d,60),lead:!!c.general&&!s.people[c.general]?.busy},f.id)
      return
    }
  }
  const march = (mission,troops) => !applyMilitary(s,{
    type:'war.march', mission, city:c.id, to:d.id, units:troops,
    lead:!!c.general && !s.people[c.general]?.busy, declare:mission === 'assault',
  },f.id)
  if ((ready || trial) && (!d.wall || Object.keys(units).some(k=>units[k] && unitStats[k].breach))
    && foodForecast(s,c,{march:n,auto:true}).min>=2*pop(c) && march('assault',units)) {
    siege.stalled = 0
    return
  }
  if (enemy) patrol(s,c,d,f)
}

// In a meeting engagement the gate train is less useful than riders and
// marines. Keep the home guard in town. Do not inspect the enemy's orders.
function patrol(s,c,d,f) {
  // Do not feed half-trained columns into a rival's standing army while
  // the home realm is still mustering its first field force.
  if(f.aim==='military' && (f.stats?.owned||2)<=2 && d.owner.startsWith('F') && regular(c)<250)return
  // Rest a raiding party after a contested interception. A deliberate
  // assault can still proceed on this road as soon as it is ready.
  const road=edge(c.id,d.id).edge
  if(s.report?.clashes?.some(b=>String(b.id).split('/')[1]===road))return
  // Losing the last county seat invalidates an electoral campaign.
  const reserve=f.goal==='politics'&&c.seat?160:0
  const n=Math.min(60,regular(c)-Math.max(guarded(c,f),reserve))
  if(n<20 || c.march || !safe(s,c,0,n))return
  const water=edge(c.id,d.id).mode==='water'
  const order=new Set([...(water?['navy']:[]), locality(c).unit,'horse','shield','spear','crossbow','bow','navy','engine'])
  let room=n
  const units={}
  for(const k of order){
    const take=Math.min(room,c.troops[k])
    if(take)units[k]=take
    room-=take
  }
  applyMilitary(s,{type:'war.march',mission:'blockade',city:c.id,to:d.id,units,
    lead:!!c.general && !s.people[c.general]?.busy},f.id)
}

function train(s,c,target,wall,budget) {
  const water = around(s,c.id).some(d=>edge(c.id,d.id).mode === 'water')
  const desired = target>=280
    ? {spear:60,crossbow:140,bow:240,engine:wall?40:0,horse:20,shield:40}
    : target>=210 ? {crossbow:100,bow:150,spear:60}
    : {engine:wall ? 40 : 0,crossbow:40,navy:water ? 40 : 0,horse:20,shield:40,bow:60,spear:target}
  const kind=locality(c).unit
  const quota=kind==='horse'?30:kind==='engine'?40:target>=180?60:40
  const present=c.troops[kind]+batchSum(c.training.filter(t=>t.kind===kind))
  const missing=Math.max(0,quota-present)
  // Leave room in the queue for the regiment still waiting for its
  // facility. An unthreatened town can convert existing reserves even
  // when the ordinary garrison has already reached its target.
  let deficit = target - regular(c) - batchSum(c.training)
  const ready=canTrain(c,kind)
  if (!ready)deficit-=missing
  const trainingRoom=ready?Math.min(missing,Math.max(0,c.reserve-10)):0
  const orders = []
  const plan = {...c,training:[...c.training]}
  const season = (s.month-1)%3 === 0 && level(c,'recruit') && !c.proposal
  const drill = [[kind,quota], ...(wall&&target>=280?[['engine',40]]:[]), ...Object.entries(desired)]
  for (const [index,[kind,n]] of drill.entries()) {
    if (!canTrain(c,kind)) continue
    let left = n - c.troops[kind] - batchSum(plan.training.filter(t=>t.kind === kind))
    let room=index===0?Math.max(deficit,trainingRoom):deficit
    while (left >= 10 && room >= 10 && plan.reserve >= 10) {
      const slot = nextSlot(plan)
      const proposal = !slot && season && !plan.proposal ? 'extra' : ''
      if (!slot && !proposal) break
      let amount = Math.floor(Math.min(left,room,plan.reserve,batchLimit(c))/10)*10
      while (amount) {
        const cost = fee(c,kind,amount,proposal)
        if (cost.cash <= budget && ['wood','horse','iron'].every(k=>cost[k] <= plan[k])) {
          budget -= cost.cash
          for (const k of ['wood','horse','iron']) plan[k] -= cost[k]
          orders.push({type:'war.train',city:c.id,kind,n:amount,proposal})
          plan.reserve -= amount
          plan.training.push({slot,kind,n:amount})
          if (proposal) plan.proposal = proposal
          deficit -= amount
          room -= amount
          left -= amount
          break
        }
        amount -= 10
      }
      if (!amount) break
    }
  }
  if (season && !plan.proposal && budget >= 100) {
    const slow = orders.find(o=>fee(c,o.kind,o.n).months > 1)
    if (slow) slow.proposal = 'rush'
  }
  for (const o of orders) applyMilitary(s,o,c.owner)
}

function reinforce(s,f,home,goal) {
  const incoming = {}
  for (const c of home) {
    if (low(c) || c.march || c.id === f.frontCity || border(s,c)) continue
    const free = Math.min(60,regular(c)-Math.max(80,guarded(c,f)))
    if (free <= 0) continue
    const deficit = d => goal[d.id] - regular(d) - (incoming[d.id] || 0)
    const seat = d => d.seat && regular(d) + (incoming[d.id] || 0) < 60
    const targets = around(s,c.id).filter(d=>d.owner === f.id && openRoad(s,c,d) && deficit(d)>0 &&
      (border(s,d) || d.id === f.frontCity)).sort((a,b)=>seat(b)-seat(a) || deficit(b)-deficit(a) || byId(a,b))
    for (const d of targets) {
      const added = incoming[d.id] || 0
      const n = Math.min(free,deficit(d),[900,1200,1600,2000][level(d,'housing')]-pop(d)-added)
      if (n <= 0 || !safe(s,c,0,n) || !safe(s,{...d,reserve:d.reserve+added+n})) continue
      if (!applyMilitary(s,{type:'war.march',city:c.id,to:d.id,mission:'transfer',units:selectTroops(c,d,n,true)},f.id)) {
        incoming[d.id] = added + n
        break
      }
    }
  }
}

export function auto(s,fid) {
  const f = s.factions[fid]
  if (!f?.alive) return
  const home = cities(s,fid).sort((a,b)=>(b.id === f.frontCity)-(a.id === f.frontCity) || byId(a,b))
  const floor = 2 * payroll(s,fid)
  const start = f.cash
  const allowance = f.militaryBudget ?? Math.floor(Math.max(0,start-floor)/3)
  const available = () => Math.max(0,Math.min(f.cash-2*payroll(s,fid),allowance+f.cash-start))
  const goal = {}
  for (const c of home) {
    const front = f.frontCity === c.id || f.wingCity === c.id
    const target = front ? s.cities[f.frontCity===c.id?f.frontTarget:f.wingTarget] : null
    const neighbours=around(s,c.id).filter(d=>d.owner!==fid && openRoad(s,c,d))
    const defend=c.seat && neighbours.some(d=>!willing(s,fid,d.owner,'commerce') &&
      (s.factions[d.owner].aim==='military' || looking(s,c,d).estimate-8*d.wall>=2000))
    const seatGuard=f.aim==='politics' && home.length>1 ? 270 : 210
    // Independent seats pay to raise their own guards. In the border war
    // they mobilise only where an open road reaches a military neighbour.
    const localGuard = s.classic || !c.seat ? 140 : s.scenario!=='frontier' ? 170 :
      neighbours.some(d=>s.factions[d.owner].aim==='military') ? 190 : 140
    goal[c.id] = f.aim === 'local' ? localGuard : front ? Math.max(f.frontReady,(f.aim==='politics'?225:300)+guarded(c,f)) : defend ? seatGuard : border(s,c) ? 180 : 100
    if (low(c)) {
      if (c.grain < pop(c) && c.reserve) applyMilitary(s,{type:'war.retire',city:c.id,n:Math.min(40,c.reserve),kind:'reserve'},fid)
      continue
    }
    if (target) offensive(s,c,target,f)
    else if (regular(c)>guarded(c,f)+20) {
      const threat=neighbours.find(d=>hostile(s,fid,d.owner))
      if (threat)patrol(s,c,threat,f)
    }
    train(s,c,goal[c.id],target?.wall,available())
    const need = goal[c.id] + (front ? 40 : 30) - army(c)
    let n = Math.min(need,draftLimit(c),Math.floor(available()/2),Math.floor((f.cash-2*payroll(s,fid))/4))
    // A larger levy reduces harvest labour. Search for a viable levy
    // without evaluating a full year of food for every individual recruit.
    if(n>0&&!safe(s,c,n)){
      let lo=0, hi=n
      while(hi-lo>1){
        const mid=Math.floor((hi+lo)/2)
        if(safe(s,c,mid))lo=mid
        else hi=mid
      }
      n=lo
    }
    if (n > 0) applyMilitary(s,{type:'war.recruit',city:c.id,n},fid)
    if (target && !c.scout && available() >= 20 && !target.changed) {
      applyMilitary(s,{type:'war.scout',city:c.id,to:target.id},fid)
    }
  }
  reinforce(s,f,home,goal)
}
