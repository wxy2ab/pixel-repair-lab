// Offline scheduling only. A future experiment must freeze its candidate
// list before inspecting any of its new outcomes. Never expose these map
// identities or retrospective features to the in-game decision function.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {digest,get,save,home,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {rootOf} from './mistvale-evolution-inlet-archive-source.mjs'
import {root as archive} from './mistvale-evolution-inlet-archive-index.mjs'
import {root as extra} from './mistvale-evolution-inlet-archive-extra.mjs'
import {project} from './mistvale-evolution-inlet-archive-mix.mjs'
import {choose,evidence,problem,propose} from './mistvale-evolution-inlet-pending-audit-rank.mjs'
export {choose}

const revision=digest([import.meta.url,'./mistvale-evolution-inlet-pending-audit-rank.mjs'].map(k=>
  readFileSync(new URL(k,import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'..','inlet-pending-audit')
const anchor='3b532e2533296d327764f4f69fed3827edf7977ae0df983d1c0c07a2db61c273'
const eq=assert.deepEqual
const id=(i,seat)=>i+'/'+seat
const valid=k=>assert.match(k,/^[a-f0-9]{64}$/)
const tally=(rows,key)=>Object.fromEntries([...Map.groupBy(rows,key)].map(([k,t])=>[k,t.length]))

function reference(){
  const dir=join(extra,anchor),p=get(dir,'plan'),t=get(dir,'summary'),pending=get(dir,'pending')
  eq([digest(p),p.split,t.key,digest(pending),t.pending,pending.length],[anchor,'search',anchor,
    '0f3c443275c9a1e22156f2011d2817ff20f6d0f76da244d4eb2f82c9ecc357c4',t.pending,1109])
  eq(digest(pending),t.pending)
  return pending
}
function mapsFor(data,counts){
  const maps=new Map()
  function add(m){
    assert.ok(!maps.has(m.i)&&m.config.seed>0&&m.config.seed<0x80000000)
    eq(m.seats,Array.from({length:m.players},(_,i)=>i))
    maps.set(m.i,m)
  }
  for(let n=184;n<=210;n++){
    const b=get(grid,'batch-'+n),p=get(join(grid,String(n),b.grid),'plan')
    eq([p.config.split,p.index,digest(p)],['search',n,b.grid])
    p.maps.forEach(add)
  }
  for(const k of ['gap','variety','prospect-replica']){
    const d=rootOf(k)
    for(let n=1;n<=counts[k];n++){
      const b=get(d,'map-'+n),p=get(join(d,String(b.i)),'plan')
      eq([p.split,p.map.i,digest(p)],['search',b.i,b.key])
      add(p.map)
    }
  }
  const d=rootOf('pivot-pairs')
  for(let n=1;n<=counts['pivot-pairs'];n++){
    const b=get(d,'closed-'+n),group=join(d,'pair-'+n),p=get(group,'plan')
    eq([p.split,digest(p)],['search',b.key])
    p.pair.forEach((i,j)=>{
      const dir=join(group,String(i)),meta=get(dir,'plan'),s=get(dir,'closed')
      eq([meta.split,meta.map.i,meta.parent,digest(meta),digest(s)],['search',i,b.key,s.key,b.pages[j]])
      add(meta.map)
    })
  }
  eq(maps.size,data.maps.length)
  for(const m of data.maps)eq(maps.get(m.i)?.terrain,m.terrain)
  return maps
}

// Freeze outstanding jobs at the exact archive cut, not at the current
// process cursor. This also excludes work finished but not yet indexed.
function reserved(data,counts,maps){
  const ids={
    mix:'0b7267b3144c9e59912e035ec07c5681178552addae088dc40ff5478d7b7eaa3',
    'supply-window':'d7db3e7f6456af923d754f454f3aaea73ddd01947c216c2cf4a5c43416cf0a52',
    'supply-duration':'e1a9bdbcfd04b6bf3db2cd537ed47882df514e080b7ad967a9d7cbe3a1bf8294'
  }
  const plans={},busy=new Map(),reservedMaps=new Set()
  function plan(k){
    const dir=ids[k]?join(home,k,ids[k]):rootOf(k),s=get(dir,'plan')
    eq([s.split,s.revision],['search',dir.slice(-64)])
    plans[k]=digest(s)
    return s
  }
  function book(i,seat,stream,n){
    assert.ok(maps.get(i)?.seats.includes(seat))
    const k=id(i,seat)
    if(!busy.has(k))busy.set(k,[])
    busy.get(k).push({stream,n})
    reservedMaps.add(i)
  }
  const {cut,pages}=data.plan
  const forks=plan('pivot-forks'),contact=plan('contact-series'),mix=plan('mix')
  const windows=plan('supply-window'),duration=plan('supply-duration')
  eq([forks.jobs.length,contact.jobs.length,mix.jobs.length,duration.windows,duration.groups.length],
    [3888,323,63,digest(windows),99])
  for(const [j,t] of forks.jobs.entries())if(j>=counts['pivot-forks'])book(t.i,t.seat,'pivot-forks',j+1)
  for(const [k,jobs,offset] of [['contact-series',contact.jobs,counts['contact-series']],['mix',mix.jobs,pages]]){
    for(let n=offset;n<jobs.length;n++){
      const {map}=jobs[n]
      eq(map.terrain,maps.get(map.i).terrain)
      for(const seat of map.seats)book(map.i,seat,k,k==='mix'?n:n+1)
    }
  }
  for(const [j,t] of windows.jobs.entries())if(j>=cut.visits)book(t.i,t.seat,'supply-window',j+1)
  for(const [j,group] of duration.groups.entries())if(j>=cut.duration)
    for(const t of group)book(t.i,t.seat,'supply-duration',j+1)
  // Unwon only runs a rescue if no seat on the original map won.
  const missing=new Set(data.records.filter(t=>t.original).map(t=>t.i))
  for(let j=cut.maps+1;j<=counts.variety;j++){
    const {i}=get(rootOf('variety'),'map-'+j)
    if(!missing.has(i))for(const seat of maps.get(i).seats)book(i,seat,'unwon',j)
  }
  // Winner-only polish has no unsolved target. Replica and pairs allocate
  // other terrain; their parent identifiers must not block original seats.
  const unsolved=new Set(data.pending.map(t=>id(...t)))
  for(const t of plan('polish').jobs)assert.ok(t.y.win&&!unsolved.has(id(t.i,t.seat)))
  const next=plan('prospect-replica').jobs.slice(counts['prospect-replica'])
  for(const [i] of next)assert.ok(!maps.has(i))
  return {plans,busy,reservedMaps}
}
export function classify(records,maps,groups,reservations,anchorSet){
  const rows=[]
  for(const r of records){
    if(r.frontier.length)continue
    const {i,seat}=r,map=maps.get(i),group=groups.get(i),limited=!!map.config.townLimits?.actions
    const labels=r.attempts.find(a=>a.stream===group&&a.label==='base')
    assert.ok(labels)
    const y=r.traces.find(t=>t.hash===labels.hash)
    const scenario=[map.config.victory,limited?'limited':'open',map.players].join('/')
    const reason=problem(r.traces,map.config.victory),arms=propose(r,limited,reason)
    const blocked=reservations.busy.get(id(i,seat))??[]
    const proof=evidence(r)
    rows.push({i,seat,group:scenario,map,source:group,baseline:anchorSet.has(id(i,seat)),
      base:{...labels,y},attempts:r.attempts.length,unique:r.traces.length,problem:reason,
      timeouts:r.traces.filter(t=>t.timeout).length,evidence:proof,arms,blocked,
      sharedMap:reservations.reservedMaps.has(i)})
  }
  return rows
}
export function describe(rows){
  const free=rows.filter(t=>!t.blocked.length),isolated=free.filter(t=>!t.sharedMap)
  function stats(rs){
    return {seats:rs.length,maps:new Set(rs.map(t=>t.i)).size,
      attempts:rs.reduce((n,t)=>n+t.attempts,0),unique:rs.reduce((n,t)=>n+t.unique,0),
      evidence:tally(rs,t=>t.evidence.level),problem:tally(rs,t=>t.problem),
      groups:tally(rs,t=>t.group),source:tally(rs,t=>t.source)}
  }
  const busy=rows.filter(t=>t.blocked.length)
  const streams=busy.map(t=>[...new Set(t.blocked.map(b=>b.stream))])
  return {all:stats(rows),reserved:busy.length,queueJobs:busy.reduce((n,t)=>n+t.blocked.length,0),
    byQueue:tally(streams.flat(),v=>v),severalQueues:streams.filter(t=>t.length>1).length,
    unreserved:stats(free),independent:stats(isolated),withoutPair:isolated.filter(r=>!r.arms.length).length}
}
export function current({base,cut,pages,limit=36}={}){
  const data=project({base,cut,pages}),ref=reference(),old=new Set(ref.map(t=>id(...t)))
  const archivePlan=get(join(archive,data.plan.base),'plan')
  eq([archivePlan.split,digest(archivePlan)],['search',data.plan.base])
  const {counts}=archivePlan,maps=mapsFor(data,counts)
  const reservations=reserved(data,counts,maps)
  const groups=new Map(data.maps.map(m=>[m.i,m.group]))
  const audit=classify(data.records,maps,groups,reservations,old)
  const unresolved=new Set(audit.map(r=>id(r.i,r.seat)))
  eq(unresolved.size,data.pending.length)
  const resolved=ref.filter(t=>!unresolved.has(id(...t)))
  for(const [i,seat] of resolved)assert.ok(data.records.find(t=>t.i===i&&t.seat===seat)?.frontier.length)
  const added=audit.filter(r=>!r.baseline).length
  eq(ref.length-resolved.length+added,audit.length)
  const candidates=audit.filter(t=>!t.blocked.length&&!t.sharedMap&&t.arms.length)
  const selected=choose(candidates,limit)
  const plan={revision,split:'search',usage:'offline-only',anchor,base:data.plan.base,cut:data.plan.cut,
    pages:data.plan.pages,source:data.summary.key,plans:reservations.plans,limit,
    audit:digest(audit),selected:digest(selected),resolved:digest(resolved)}
  const summary={key:digest(plan),initial:ref.length,resolved:resolved.length,added,
    cohort:describe(audit.filter(t=>t.baseline)),latest:describe(audit),selected:describe(selected).all}
  return {plan,summary,audit,candidates,selected,resolved}
}
export function read(key){
  valid(key)
  const d=join(root,key),plan=get(d,'plan'),summary=get(d,'summary'),audit=get(d,'audit')
  const selected=get(d,'selected'),resolved=get(d,'resolved')
  eq([digest(plan),plan.revision,plan.split,digest(audit),digest(selected),digest(resolved)],
    [key,revision,'search',plan.audit,plan.selected,plan.resolved])
  const candidates=audit.filter(t=>!t.blocked.length&&!t.sharedMap&&t.arms.length)
  eq(selected,choose(candidates,plan.limit))
  eq(summary,{key,initial:1109,resolved:resolved.length,added:audit.filter(t=>!t.baseline).length,
    cohort:describe(audit.filter(t=>t.baseline)),latest:describe(audit),selected:describe(selected).all})
  return {plan,summary,audit,candidates,selected,resolved}
}
export function snapshot(key){
  const old=key?read(key).plan:{},data=current(old),d=join(root,data.summary.key)
  if(key)eq(key,data.summary.key)
  for(const k of ['plan','audit','selected','resolved','summary'])save(d,k,data[k],!!key)
  return read(data.summary.key).summary
}
if(import.meta.main){
  const [mode,key,...args]=process.argv.slice(2)
  assert.ok(!args.length&&(!mode||mode==='--snapshot'&&!key||mode==='--verify'&&key||mode==='--read'&&key))
  const result=!mode?current().summary:mode==='--read'?read(key).summary:snapshot(key)
  console.log(JSON.stringify(result))
}
