// Retrospective, full-information accounting. Replay recorded commands only.
// Positions, the eventual slayer and the first-hit coordinates are never policy inputs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'

const source='6081a90fb6005b6af41846e44f695bb7dab9b7f10b2bb7339502a334dbb6b805'
const revision=version([import.meta.url,'mistvale-free-for-all.mjs','mistvale-v136-forks.mjs','mistvale-v138-ffa.mjs',
  ...['duty-hard','runtime','known-forts','rescue'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const folder=join(root,'training/mistvale/evolution')
const sum=(a,f)=>a.reduce((x,v)=>x+f(v),0)
const count=(a,f)=>a.filter(f).length
const increment=(o,k,n=1)=>{o[k]=(o[k]??0)+n}
const median=a=>{
  if(!a.length)return null
  const b=a.toSorted((x,y)=>x-y)
  return (b[Math.floor(b.length/2)]+b[Math.floor((b.length-1)/2)])/2
}
const ratio=(a,b)=>b?a/b:null
const seats=(n,f)=>Array.from({length:n},(_,i)=>f(i))
export const owner=(u,k,n)=>u&&u.side>=0&&!u.guard?(u.side+k)%n:null

// Count overlapping abilities, not exclusive classes. Face value assumes all
// strikes connect once, ignores terrain and defense and is not expected damage.
function snapshot(M,g,first,rules){
  const {s}=g,r=g.result(),n=r.hp.length
  const teams=seats(n,()=>[])
  for(const u of s.units){
    const side=owner(u,g.side,n)
    if(u.hp>0&&side!==null)teams[side].push(u)
  }
  return teams.map((line,k)=>{
    const side=(k-g.side+n)%n,city=r.city[k],stats=line.map(u=>M.stats(u))
    const ranged=count(stats,t=>t.reach>=3),heal=count(stats,t=>t.heal>0)
    const lord=line.find(u=>u.type==='leader'),local=line.filter(u=>
      Math.min(M.distance(u,first.actor),M.distance(u,first.target))<=6)
    const nearby=teams.map(us=>lord?count(us,u=>M.distance(u,lord)<=6):null)
    const types={}
    for(const u of line)increment(types,u.type)
    assert.equal(line.length,r.survivors[k])
    return {n:line.length,hp:r.hp[k],lord:r.lordHP[k],ranged,heal,
      rangedShare:ratio(ranged,line.length),healShare:ratio(heal,line.length),
      screens:count(line,u=>['armor','line'].includes(M.formation(u))),
      face:sum(stats,t=>Math.max(0,...t.attacks.map(a=>a.strikes*a.damage))),types,
      local:local.length,localHP:sum(local,u=>u.hp),nearby,
      gold:s.gold[side],stock:{...s.eco.stocks[side]},losses:r.losses[k],city,
      needBuild:rules.city?Math.max(0,rules.buildings-city.buildings):0,
      needProject:rules.city&&rules.project!=='off'?Math.max(0,3-city.project):0}
  })
}
export const flow=()=>({moves:0,recruits:0,hires:0,newUnits:{},craft:{},use:{},equip:{},economy:{},
  attacks:0,otherAttacks:0,shots:{},incoming:{},damage:{},losses:0})
export function activity(a,f){
  if(a.kind==='move')f.moves++
  if(a.kind==='recruit'||a.kind==='hireHero'){
    if(a.kind==='recruit')f.recruits++
    else f.hires++
    increment(f.newUnits,a.type??a.hero)
  }
  if(a.kind==='use'||a.kind==='equip')increment(f[a.kind],a.item)
  if(a.kind==='economy'){
    increment(f.economy,a.op)
    if(a.op==='craft')increment(f.craft,a.type)
  }
}

export function replay(M,job,prior){
  const {id,base,proof:{row:{seat,config}}}=job
  const {trace}=base,players=config.races.length,{first,death}=prior
  assert.equal(config.victory,'eliminate')
  assert.deepEqual([id,seat,players,traceHash(trace)],[prior.id,prior.seat,prior.players,prior.hash])
  assert.equal(prior.hash,base.hash)
  const g=open(config),s=g.s,seen=new Set(),curve=[]
  const physical=u=>owner(u,g.side,players)
  let frame,contact,foe,orphan=false
  try{
    assert.equal(s.rng>>>0,base.combat)
    const map=M.mapOf(g.view()),rules=map.rules
    assert.equal(digest(map.tiles),base.terrain)
    const close=()=>{
      const r=g.result()
      frame.flows.forEach((f,k)=>{f.losses=r.losses[k]-frame.teams[k].losses})
    }
    for(const [offset,[k,round,a]] of trace.entries()){
      assert.equal(g.side,k)
      assert.equal(s.round,round)
      assert.equal(s.phase,'playing')
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[k]++
      }
      if(frame?.round!==round){
        if(frame)close()
        frame={round,delta:round-first.round,offset,start:k,
          teams:snapshot(M,g,first,rules),flows:seats(players,flow)}
        curve.push(frame)
      }
      const f=frame.flows[k]
      activity(a,f)
      const attack=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
      const target=attack?s.units.find(u=>u.id===a.target):null
      const to=physical(target),duel=to!==null&&to!==k
      if(duel){
        f.attacks++
        increment(f.shots,to)
        increment(frame.flows[to].incoming,k)
        if(!contact&&(to===seat||k===seat)){
          assert.deepEqual([offset,round,k,a],[first.offset,first.round,first.k,first.order])
          const actor=s.units.find(u=>u.id===a.id)
          assert.deepEqual([actor.id,actor.type,target.id,target.type],
            [first.actor.id,first.actor.type,first.target.id,first.target.type])
          foe=k===seat?to:k
          contact=snapshot(M,g,first,rules)
        }
      }else if(attack)f.otherAttacks++
      const hp=target?.hp
      g.act(a)
      // Named target only. Counters, other area targets and neutral guards
      // are excluded here, but all actual casualties are in the loss ledger.
      if(duel)increment(f.damage,to,Math.max(0,hp-target.hp))
      if(a.kind==='end'||g.side!==k)orphan=false
    }
    close()
    assert.notEqual(s.phase,'playing')
    assert.deepEqual(g.result(),base.result)
    assert.ok(contact&&foe!==seat)
    return {id,seat,players,foe,killer:death.k,death:death.round,lossAt:prior.outAt,winner:prior.winner,
      first,contact,hash:base.hash,terrain:base.terrain,rules,curve}
  }finally{g.dispose()}
}

const keys=['n','hp','ranged','heal','screens','face','local','localHP','gold','losses','needBuild','needProject']
export function compare(rows,other='foe'){
  const at=(r,d)=>d==='contact'?r.contact:r.curve.find(c=>c.delta===d)?.teams
  const states={}
  for(const d of [-3,-1,0,'contact',1,3,5]){
    const pairs=rows.filter(r=>at(r,d)).map(r=>[at(r,d)[r.seat],at(r,d)[r[other]]])
    const totals=[0,1].map(k=>{
      const t=Object.fromEntries(keys.map(key=>[key,sum(pairs,p=>p[k][key])]))
      return {...t,rangedShare:ratio(t.ranged,t.n),healShare:ratio(t.heal,t.n),complete:count(pairs,p=>p[k].city.complete)}
    })
    states[d]={n:pairs.length,own:totals[0],other:totals[1],
      medianGap:Object.fromEntries(keys.map(key=>[key,median(pairs.map(([a,b])=>a[key]-b[key]))])),
      behind:Object.fromEntries(keys.map(key=>[key,count(pairs,([a,b])=>a[key]<b[key])]))}
  }
  return states
}
export function windowTotals(row,k,start,end){
  const list=row.curve.filter(t=>t.delta>=start&&t.delta<end).map(t=>t.flows[k])
  const f=flow()
  for(const t of list)for(const key of Object.keys(f)){
    if(typeof t[key]==='number')f[key]+=t[key]
    else for(const [name,value] of Object.entries(t[key]))increment(f[key],name,value)
  }
  return {...f,rounds:list.length,added:f.recruits+f.hires,net:f.recruits+f.hires-f.losses}
}
export function windows(rows,start,end){
  const complete=rows.filter(t=>t.curve.some(c=>c.delta===end)&&t.curve.some(c=>c.delta===start))
  const totals=key=>{
    const a=complete.map(t=>windowTotals(t,t[key],start,end))
    const tally=o=>sum(Object.values(o),x=>x)
    const fields=['recruits','hires','added','losses','net','moves','attacks','incoming','damage','use','craft','equip','economy']
    return {...Object.fromEntries(fields.map(k=>[k,sum(a,t=>typeof t[k]==='number'?t[k]:tally(t[k]))])),
      multipleIncoming:count(a,t=>Object.keys(t.incoming).length>=2),
      multipleOutgoing:count(a,t=>Object.keys(t.shots).length>=2),negative:count(a,t=>t.net<0)}
  }
  return {start,end,n:complete.length,own:totals('seat'),foe:totals('foe'),killer:totals('killer')}
}
export function summarize(rows){
  assert.equal(rows.length,new Set(rows.map(t=>t.id)).size)
  for(const t of rows){
    assert.ok(t.foe!==t.seat&&t.killer!==t.seat)
    for(const d of [-3,-1,0,1,3])assert.equal(count(t.curve,c=>c.delta===d),1)
    for(const [i,c] of t.curve.entries()){
      if(i)assert.equal(c.delta,t.curve[i-1].delta+1)
      assert.equal(c.teams.length,t.players)
      assert.equal(c.flows.length,t.players)
    }
  }
  const other=rows.filter(t=>t.killer!==t.foe),n=rows.length
  const distribution=Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.first.actor.type)).map(([k,v])=>[k,v.length]))
  const phases=a=>[[-3,-1],[-1,0],[0,1],[1,3],[0,3],[3,5]].map(([x,y])=>windows(a,x,y))
  return {n,distribution,started:count(rows,t=>t.first.k===t.seat),otherKiller:other.map(t=>t.id),
    firstFoe:compare(rows),eventualKiller:compare(rows,'killer'),periods:phases(rows),
    byFirst:Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.first.k===t.seat?'own':'enemy'))
      .map(([k,v])=>[k,{n:v.length,period:windows(v,0,3)}])),
    byKiller:Object.fromEntries([['same',rows.filter(t=>t.killer===t.foe)],['other',other]].map(([k,v])=>
      [k,{n:v.length,period:windows(v,0,3),againstKiller:compare(v,'killer')}]))}
}
export function report(verify=false){
  const read=name=>JSON.parse(readFileSync(join(folder,'bastion-autopsy',source,name+'.json'),'utf8'))
  const prior=read('plan'),input=read('rows'),meta=read('summary'),db=hard()
  assert.equal(digest(prior),source)
  assert.equal(meta.key,source)
  assert.equal(digest(input),meta.hash)
  assert.equal(db.key,prior.hard)
  const jobs=input.map(t=>db.rows.find(job=>job.id===t.id))
  assert.equal(jobs.length,28)
  assert.deepEqual(jobs.map(t=>[t.id,digest(t.proof),t.base.hash]),prior.tasks)
  const plan={revision,source,input:meta.hash,hard:db.key,tasks:prior.tasks}
  const key=digest(plan),dir=join(folder,'frontier-autopsy',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=jobs.map((t,j)=>replay(M,t,input[j])),summary={key,hash:digest(rows),...summarize(rows)}
    for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
    return {dir,key,hash:summary.hash,n:summary.n,started:summary.started,otherKiller:summary.otherKiller}
  }finally{restore()}
}
if(import.meta.main)console.log(JSON.stringify(report(process.argv.includes('--verify'))))
