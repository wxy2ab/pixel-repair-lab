// Offline trial ledger only. Decisions are fixed for a complete batch before
// its paired labels become visible. No writes to the working player or games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup} from './mistvale-evolution-routing-games.mjs'
import {initial,rule,step,select} from './mistvale-evolution-harbor-river-policy.mjs'
import {home,design,pairs} from './mistvale-evolution-harbor-river-games.mjs'

const source=version([import.meta.url,'mistvale-evolution-harbor-river-policy.mjs',
  'mistvale-evolution-harbor-river-games.mjs','mistvale-evolution-routing-games.mjs'])
const counts=[2,3,4]
const grouped=rows=>Map.groupBy(rows,t=>t.terrain)
export function paired(rows,arm='shared',ref='base'){
  const win=t=>Number(t[arm].win)-Number(t[ref].win)
  const timeout=t=>Number(t[arm].timeout)-Number(t[ref].timeout)
  const total=(rs,f)=>rs.reduce((s,t)=>s+f(t),0)
  const maps=Array.from(grouped(rows).values(),rs=>total(rs,win))
  const net=total(rows,win)
  return {maps:maps.length,seats:rows.length,base:total(rows,t=>+t[ref].win),
    wins:total(rows,t=>+t[arm].win),gained:rows.filter(t=>win(t)>0).length,
    lost:rows.filter(t=>win(t)<0).length,net,baseTimeouts:total(rows,t=>+t[ref].timeout),
    timeouts:total(rows,t=>+t[arm].timeout),extraTimeouts:total(rows,timeout),
    positive:maps.filter(x=>x>0).length,negative:maps.filter(x=>x<0).length,
    changed:rows.filter(t=>t[ref].hash!==t[arm].hash).length,
    // Descriptive, whole-map standard error. Never use seat iid assumptions.
    sePP:maps.length>1?100/rows.length*Math.sqrt(total(maps,x=>(x-net/maps.length)**2)*maps.length/(maps.length-1)):null}
}
export function validate(rows,seen,arms){
  assert.ok(rows.length>0)
  const ids=new Set()
  for(const [terrain,seats] of grouped(rows)){
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!seen.has(terrain),'Reused terrain')
    const {players,i}=seats[0]
    assert.ok(Number.isSafeInteger(i)&&!ids.has(i)&&counts.includes(players))
    ids.add(i)
    assert.deepEqual(seats.map(t=>t.seat).sort(),Array.from({length:players},(_,j)=>j),'Incomplete rotation')
    for(const t of seats){
      assert.ok(t.players===players&&t.i===i)
      for(const arm of arms){
        const a=t[arm]
        assert.equal(typeof a.win,'boolean')
        assert.equal(typeof a.timeout,'boolean')
        assert.match(a.hash,/^[a-f0-9]{64}$/)
        if(a.hash===t.base.hash)assert.deepEqual([a.win,a.timeout],[t.base.win,t.base.timeout])
      }
    }
  }
}
export function snapshot(memory,domain,arm){
  const compatible=memory?.domain===domain&&memory?.arm===arm
  const cells=Object.fromEntries(counts.map(n=>[n,compatible?memory.cells[n]:initial()]))
  const routes=Object.fromEntries(counts.map(n=>[n,cells[n].phase==='active'?arm:'base']))
  return {domain,arm,cells,policy:{domain,routes},shift:!!memory&&!compatible}
}
// take() is called after the snapshot, never while choosing the route.
export function advance(memory,domain,arm,index,take,seen=new Set()){
  assert.ok(['shared','staged'].includes(arm)&&typeof domain==='string'&&domain)
  assert.ok(Number.isInteger(index)&&index>=0)
  const start=snapshot(memory,domain,arm)
  if(memory&&!start.shift)assert.equal(index,memory.index+1,'Batch gap or repeat')
  const policy=structuredClone(start.policy)
  const {rows,key}=take()
  validate(rows,seen,['base',arm])
  const cells={},events={},applied=[]
  for(const n of counts){
    const group=rows.filter(t=>t.players===n),mode=select(policy,domain,n)
    assert.ok(group.length,'Missing player stratum')
    const score=paired(group,arm)
    const {state,reason,window}=step(start.cells[n],score)
    cells[n]=state
    events[n]={mode,score,reason,window:window??null,phase:state.phase}
    for(const t of group)applied.push({...t,route:t[mode]})
  }
  const next={domain,arm,index,cells}
  for(const t of rows)seen.add(t.terrain)
  const audit={index,key,domain,arm,shift:start.shift,policy,events,route:paired(applied,'route'),
    next:snapshot(next,domain,arm).policy}
  return {next,audit,applied}
}
function routing(n){
  const env=setup('search',n,true)
  const {key,folder,config}=env
  write(folder,'config',config,true)
  const book=read(join(folder,'outcomes.json'))
  assert.equal(book.key,key)
  assert.equal(book.hash,digest(book.rows))
  assert.deepEqual(book.rows.map(({i,players,seat})=>({i,players,seat})),env.input.tasks)
  assert.ok(book.rows.every(t=>t.group==='search-'+n))
  const rows=book.rows.map(({i,terrain,seat,players,base,shared})=>({i,terrain,seat,players,base,shared}))
  const domain=digest(['v1312','all-search',config.source,config.policy,config.revision,empty()])
  return {rows,domain,key:digest([key,book.hash])}
}
function challenge(n){
  const db=design(n),{plan,key,dir}=db
  const score=read(join(dir,'scores.json')),rows=pairs(db,score)
  write(dir,'plan',plan,true)
  write(dir,'weights',db.weights,true)
  write(dir,'summary',{key,n:db.jobs.length,maps:plan.maps.length,seats:rows.length,
    hash:digest(rows),scores:digest(score)},true)
  write(dir,'rows',rows,true)
  return {domain:plan.domain,rows,key:digest([key,digest(rows),digest(score)])}
}
function report(rows,arms){
  const compare=list=>Object.fromEntries(arms.map(k=>[k,paired(list,k)]))
  return {all:compare(rows),byPlayers:Object.fromEntries(counts.map(n=>[n,compare(rows.filter(t=>t.players===n))]))}
}
function seal(data,verify){
  const key=digest(data),dir=join(home,'cycle',key)
  write(dir,'result',data,verify)
  return {key,dir}
}
export function cycle({through=13,verify=false}={}){
  assert.ok(through===13||Number.isInteger(through)&&through>=43&&through<8192)
  const seen=new Set(),steps=[],history=[]
  let state
  for(let index=0;index<=13;index++){
    const batch=routing(index)
    if(state)assert.equal(batch.domain,state.domain,'Legacy expert changed')
    const turn=advance(state,batch.domain,'shared',index,()=>batch,seen)
    steps.push(turn.audit)
    history.push(...turn.applied)
    state=turn.next
  }
  const legacy=snapshot(state,state.domain,'shared').policy
  const prior={source,rule,state,policy:legacy,steps,report:report(history,['shared','route'])}
  const frozen=seal(prior,verify)
  const result={frozen,policy:legacy,report:prior.report.all}
  if(through===13)return result
  const target=[],changes=[],tracks={shared:state,staged:state}
  for(let index=43;index<=through;index++){
    const domain=design(index).plan.domain
    assert.notEqual(domain,state.domain)
    const before=Object.fromEntries(['shared','staged'].map(k=>[k,snapshot(tracks[k],domain,k).policy]))
    const batch=challenge(index)
    assert.equal(domain,batch.domain)
    const otherSeen=new Set(seen)
    const a=advance(tracks.shared,domain,'shared',index,()=>batch,seen)
    const b=advance(tracks.staged,domain,'staged',index,()=>batch,otherSeen)
    assert.deepEqual([a.audit.policy,b.audit.policy],[before.shared,before.staged])
    changes.push({index,shared:a.audit,staged:b.audit})
    tracks.shared=a.next
    tracks.staged=b.next
    // Counterfactual old route is frozen for the entire new domain. It is
    // evaluated from both sampled experts, never allowed to bypass reset.
    for(const t of batch.rows)target.push({...t,carry:t[select(legacy,legacy.domain,t.players)],
      onShared:t[select(before.shared,domain,t.players)],onStaged:t[select(before.staged,domain,t.players)]})
  }
  const data={source,rule,parent:frozen.key,through,changes,tracks,
    report:report(target,['shared','staged','carry','onShared','onStaged'])}
  const receipt=seal(data,verify)
  return {...result,receipt,transfer:data.report.all}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string',default:'13'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(cycle({...v,through:Number(v.through)})))
}
