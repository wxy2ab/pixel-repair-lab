// Run inside the active observer. Enemy movement is a public stress test,
// never a real move. Only our own live legal menu may produce commands.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {begin,landings,place} from './mistvale-evolution-contact-field.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {squad} from './mistvale-evolution-inlet-crossfire-policy.mjs'

export const plans=Object.freeze(Object.fromEntries(['escape','intercept'].map(name=>
  [name,Object.freeze({name,start:6,last:60,turns:3,steps:3})])))
const enabled=(v,q)=>v.side===0&&v.phase==='playing'&&v.round>=q.start&&v.round<=q.last
const ground=u=>!u.z&&u.hp>0&&!u.guard&&!u.transport
const shield=(M,u)=>['armor','line'].includes(M.formation(u))
const at=(s,id)=>s.units.find(t=>t.id===id)
const round=n=>+n.toFixed(4)
const empty=()=>({escape:false,wall:false,shots:new Set()})
const near=(M,a,b)=>M.distance(a,b)===1
function context(M,v){
  const s=M.v4Visible(v),lord=s.units.find(u=>!u.side&&u.type==='leader'&&ground(u))
  if(!lord)return null
  const opponents=s.units.filter(u=>u.side&&ground(u)&&(!s.fog||M.explored(s,u)))
  if(!opponents.some(u=>M.distance(u,lord)<=M.stats(u).mp+M.stats(u).reach+1))return null
  const f=publicField(M,s)
  if(!f.safe(lord))return null
  const foes=opponents.filter(f.safe),own=s.units.filter(u=>!u.side&&ground(u)&&f.safe(u))
  return {M,P:masked(M),s,v,lord,own,foes,f}
}

// Threats start on refreshed sides with public effects. A side whose
// physical turn rolls into the next round keeps its relative effect clock.
function refresh(M,s,side){
  const wrap=+((s.seat??0)+side>=s.config.sides)
  const units=s.units.map(u=>!wrap||!u.effects?u:
    {...u,effects:u.effects.map(e=>({...e,until:e.until+1}))})
  const world=Object.create(Object.getPrototypeOf(s),{...Object.getOwnPropertyDescriptors(s),
    units:{value:units,enumerable:true}})
  return begin(M,world,side,s.round+wrap)
}

// Each enemy is priced at a single firing cell. The three-actor matching
// avoids assigning one cell twice. The independent peak is a separate
// warning, not a guaranteed outcome or a kill probability.
function measure(b,s){
  const {M,P,f,foes}=b,lord=at(s,b.lord.id),edges=[],incoming=[]
  const turns=new Map()
  for(const enemy of foes){
    const stats=M.stats(enemy),gap=M.distance(lord,enemy)
    if(gap>stats.mp+stats.reach+1)continue
    if(!turns.has(enemy.side))turns.set(enemy.side,refresh(M,s,enemy.side))
    const board=turns.get(enemy.side),u=at(board,enemy.id),rank=M.stats(u)
    if(gap>u.mp+rank.reach)continue
    let worst=0,peak=0,direct=false
    for(const p of landings(P,board,u.id)){
      const d=M.distance(p,lord)
      if(d<1||d>rank.reach||!f.safe(p)||!p.path.every(f.safe)||
        !M.sight(board,p,lord,f.tiles)||!p.hold&&M.defensePreview?.(board,u,p))continue
      const position=p.hold?board:place(board,u.id,p)
      const a=at(position,u.id),t=at(position,lord.id)
      for(const w of rank.attacks){
        if(d>w.reach)continue
        const h=M.forecast(position,a,t,w),o=M.exchangeOdds(a,t,h)
        if(o.dealt<=0)continue
        const top=M.maxHit(h.attacker)*h.attacker.strikes
        const value=o.dealt+lord.hp*(.65*o.kill+.2*o.enemyRevive)
        edges.push({id:a.id,side:a.side,cell:p.x+'/'+p.y,value,dealt:o.dealt,kill:o.kill,top})
        if(p.hold)direct=true
        worst=Math.max(worst,value)
        peak=Math.max(peak,top)
      }
    }
    if(worst>0)incoming.push({id:u.id,value:worst,peak,direct})
  }
  const volley=squad(edges)
  const sum=(xs,k)=>xs.reduce((a,e)=>a+e[k],0)
  const damage=sum(volley,'dealt'),peak=sum(volley,'top'),pressure=sum(volley,'value')
  const count=incoming.length,immediate=incoming.filter(t=>t.direct).length
  const kill=Math.max(0,...volley.map(e=>e.kill))
  const ratio=damage/lord.hp
  const critical=ratio>=.8||kill>=.35
  const alarm=critical||ratio>=.32||peak>=lord.hp||count>=2
  const risk=pressure+4*Math.min(count,6)+2*immediate+lord.hp*(.55*critical+.2*(peak>=lord.hp))
  return {alarm,critical,count,immediate,damage,peak,kill,risk,incoming}
}
const summary=t=>({alarm:t.alarm,count:t.count,direct:t.immediate,damage:round(t.damage),peak:t.peak,
  kill:round(t.kill),critical:t.critical,risk:round(t.risk)})
export function alarm(M,v){
  const b=context(M,v)
  if(!b)return null
  return summary(measure(b,b.s))
}

function shots(b,current,seq){
  const {M,s,lord,own,foes,f}=b,options=[]
  for(const t of foes){
    const threat=current.incoming.find(z=>z.id===t.id)
    const commander=t.type==='leader'&&s.config.victory==='leaders'
    if(!commander&&!threat)continue
    for(const u of own){
      if(u===lord||u.acted||seq.shots.has(u.id)||M.distance(u,t)>M.stats(u).reach||
         !M.sight(s,u,t,f.tiles))continue
      for(const attack of M.stats(u).attacks.keys()){
        const h=M.preview(s,u.id,t.id,attack)
        if(!h)continue
        const o=M.exchangeOdds(u,t,h)
        if(o.loss>.07||o.revive>.1||o.taken>u.hp*.4||o.kill<.46)continue
        const score=(threat?.value??0)*o.kill+o.dealt*.3+22*o.kill*commander-1.3*o.taken
        if(score<3)continue
        options.push({score,commander,threat:!!threat,
          action:{kind:'attack',id:u.id,target:t.id,attack},why:'intercept',
          kill:round(o.kill),damage:round(o.dealt),counter:round(o.taken)})
      }
    }
  }
  return options.sort((a,b)=>b.score-a.score)
}

function cells(b,u){
  const {M,v,s,f}=b,map=M.mapOf(s)
  if(!u.mp||u.acted)return []
  const same=(p,t)=>t&&!t.z&&p.x===t.x&&p.y===t.y
  return M.moves(v,u.id,false).filter(p=>p.cost>0&&p.cost<=u.mp&&p.path?.length&&
    f.safe(p)&&p.path.every(f.safe)&&!s.units.some(t=>same(p,t))&&
    !M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)&&!same(p,map.treasure)&&
    !map.loot?.some(t=>same(p,t))&&!s.eco?.caches?.some(t=>same(p,t)))
}
function alternatives(b,seq,wall){
  const {M,lord,own,foes,s}=b,options=[]
  if(wall?seq.wall:seq.escape)return options
  const units=wall?own.filter(u=>u!==lord&&shield(M,u)&&!seq.shots.has(u.id)&&
    u.hp>=M.stats(u).hp*.45&&M.distance(u,lord)<=u.mp+1):[lord]
  for(const u of units)for(const p of cells(b,u)){
    if(wall&&!near(M,p,lord))continue
    const a={...u,x:p.x,y:p.y,z:0},t=wall?lord:a
    const neighbors=own.filter(h=>h!==u&&h!==lord&&near(M,h,t))
    const help=neighbors.some(h=>M.stats(h).heal>0)
    const front=neighbors.filter(h=>shield(M,h)).length
    const evade=M.evasion(s,a),spent=+(u.mp===p.cost)
    const support=.1*evade+2*help+1.3*Math.min(3,front)+2*spent
    let estimate=0
    for(const e of foes){
      const r=M.stats(e),gap=M.distance(t,e)
      if(gap>r.mp+r.reach)continue
      if(wall){
        if(r.attacks.some(w=>!w.magic&&w.reach>=2)&&M.canScreen(e,t,a))estimate+=7
        if(M.distance(e,p)<gap)estimate+=3
      }else estimate-=6+3*(gap<=r.reach)+Math.max(0,r.mp+r.reach-gap)
    }
    options.push({u,p,estimate:estimate+support,evade,help,front,support})
  }
  return options.sort((a,b)=>b.estimate-a.estimate).slice(0,wall?4:7)
}
function relocate(b,current,seq,wall){
  let best=null
  for(const {u,p,evade,help,front,support} of alternatives(b,seq,wall)){
    // Rebuild legal routes under the changed occupancy. In particular,
    // an escape opens the old hex, while a new wall closes a firing hex.
    const after=measure(b,place(b.s,u.id,p))
    if(current.risk-after.risk<Math.max(2,current.risk*.1)||
       after.critical&&!current.critical||after.kill>current.kill+.12)continue
    const score=current.risk-after.risk+support-40*after.critical-10*(after.count>0)
    if(best&&score<=best.score)continue
    best={score,why:wall?'wall':'escape',action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},
      after:summary(after),evade,help,front}
  }
  return best
}
function choose(M,v,q,seq,room){
  if(!enabled(v,q))return null
  const b=context(M,v)
  if(!b)return null
  const current=measure(b,b.s)
  const aggressive=q.name==='intercept'
  // Early escape also reacts to an isolated approach, but only when a
  // completely clear refuge exists. Intercept conserves that tempo.
  if(!current.alarm&&(aggressive||!current.count))return null
  const options=shots(b,current,seq)
  const emit=event=>event?{...event,score:round(event.score),hp:b.lord.hp,before:summary(current)}:null
  const leader=options.find(t=>t.commander&&t.kill>=.9)
  if(leader)return emit(leader)
  const hit=options.find(t=>t.threat)
  // Never remove a victim speculatively. A miss is observed on the next
  // call and the last command remains available for a defensive relocation.
  if(aggressive&&hit&&room>1&&hit.kill>=(current.critical ? .72 : .5))return emit(hit)
  const run=relocate(b,current,seq,false)
  if(run&&!run.after.count&&(!aggressive||current.critical))return emit(run)
  if(!current.alarm)return null
  const wall=relocate(b,current,seq,true)
  if(wall&&(!run||wall.after.critical===run.after.critical&&
      wall.after.risk<=run.after.risk+(aggressive?8:0)||run.after.critical&&!wall.after.critical))
    return emit(wall)
  return emit(run??hit)
}
export function propose(M,v,q=plans.escape){
  return choose(M,v,q,empty(),q.steps)
}
export function guard(build,q=plans.escape){
  if(!Object.hasOwn(plans,q?.name)||![q.turns,q.steps].every(n=>Number.isInteger(n)&&n>=1&&n<=3))
    throw Error('Invalid alarm plan')
  return (M,ctx,base,record)=>{
    const ordinary=build?build(M,ctx,base,record):base
    let bursts=0
    return initial=>{
      if(bursts>=q.turns||!enabled(initial,q))return ordinary(initial)
      const seq=empty()
      let issued=0,driver
      if(!choose(M,initial,q,seq,q.steps))return ordinary(initial)
      return {next(v=initial){
        if(driver)return driver.next(v)
        const intent=issued<q.steps&&v.round===initial.round&&v.seat===initial.seat&&
          choose(M,v,q,seq,q.steps-issued)
        if(!intent){
          driver=ordinary(v)
          return driver.next(v)
        }
        if(!issued++)bursts++
        if(intent.why==='escape')seq.escape=true
        if(intent.why==='wall')seq.wall=true
        if(intent.why==='intercept')seq.shots.add(intent.action.id)
        if(typeof ctx?.notify==='function')ctx.notify({stage:'alarm',round:v.round,plan:q.name,...intent})
        return intent.action
      }}
    }
  }
}
export const player=guard
