// Repeat the fixed development experiment with every opponent using
// staged tactics. Reuse the SAME map panel only for opponent comparison.
// No scores from the Shared experiment are read, even after it finishes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {files} from './mistvale-evolution-beacon-data.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {design,pivot} from './mistvale-evolution-beacon-retest.mjs'
import {available} from './mistvale-evolution-compass-muster-games.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {beacon} from './mistvale-evolution-beacon-policy.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  ...[...files,'campaign-gate','beacon-orders','beacon-retest','beacon-retest-maps','compass-muster-games',
    'beacon-data','campaign-stats','reactive-format','adaptive-driver'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function schedule(){
  const d=design()
  const groups=[...Map.groupBy(d.tasks,t=>t.i).values()]
  assert.equal(groups.length,144)
  for(const group of groups){
    const proofs=group.map(d.proof),first=proofs[0].row
    assert.deepEqual(group.map(t=>t.seat),Array.from({length:group[0].players},(_,i)=>i))
    for(const {row} of proofs){
      assert.equal(row.split,'dev')
      assert.equal(row.terrain,first.terrain)
      assert.deepEqual(row.config,first.config)
    }
  }
  const plan={revision,source:d.key,maps:d.plan.manifest,challenger:d.plan.model,control:'staged-both-checked',
    opponent:'staged-both-checked',fallback:digest(d.policy),intent:digest(d.model.intent),
    n:groups.length,rotation:d.tasks,simulator:'native',alternatives:'all seats with possible deployment',
    validation:'all command traces, rerun all changed outcomes and repairs, first map per block and size'}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/sentry/league',key)
  return {...d,dir,key,plan,groups}
}
// Never carry memory between seats, between trials, or from controls.
export function game(M,{policy,model},row,seat){
  const {config,terrain}=row,g=open(config)
  const trace=[],orders=[],repairs=[],views=[],choices=[]
  try{
    const combat=g.s.rng=g.s.rng>>>0
    assert.equal(terrain,digest(M.mapOf(g.view()).tiles))
    const publicView=g.view
    g.view=()=>{const v=publicView();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const brain={memory:{},weights:empty()},choose=selectPolicy({gate:true},shared(policy))
      const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,brain,choose)
      const events=[],log=[]
      views.push(log);orders.push(events)
      const ctx={fallback,notify:e=>events.push({offset:trace.length,...e})}
      const play=k===seat?beacon(M,ctx,model,e=>choices.push(e)):staged(M,ctx,model.intent,'both',log)
      return checked(M,ctx,play,e=>repairs.push({...e,seat:k,offset:trace.length}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    assert.ok(choices.length<=1)
    return {data:{trace,combat,terrain,hash:traceHash(trace),result,repairs},orders,
      choice:choices[0]??null,windows:views.map(available)}
  }finally{g.dispose()}
}
export function trial(M,db,group){
  const {row}=db.proof(group[0])
  const base=game(M,db,row,null)
  const played=group.map(t=>base.windows[t.seat]?game(M,db,row,t.seat):null)
  return {base,played}
}
function checkTrace(M,row,one){
  const {data,orders}=one
  const g=open(row.config)
  try{
    assert.equal(data.combat,g.s.rng=g.s.rng>>>0)
    assert.equal(row.terrain,data.terrain)
    assert.equal(data.terrain,digest(M.mapOf(g.view()).tiles))
    assert.equal(data.hash,traceHash(data.trace))
    let orphan=false
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      assert.ok(g.side===seat&&g.s.round===round&&g.s.phase==='playing')
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true;g.remnantTurns[seat]++
      }
      assert.ok(g.act(a),'Invalid order '+offset)
      if(a.kind==='end'||g.side!==seat)orphan=false
    }
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(g.result(),data.result)
    for(const [k,list] of orders.entries()){
      let position=-1
      for(const e of list){
        assert.ok(e.offset>position)
        position=e.offset
        assert.deepEqual(data.trace[e.offset],[k,e.round,e.action])
      }
    }
  }finally{g.dispose()}
}
export function assess(db,group,record,link){
  const {base,played}=record
  assert.deepEqual(played.map(Boolean),base.windows)
  assert.equal(played.length,group.length)
  assert.equal(base.choice,null)
  return group.map(t=>{
    const {seat}=t,{row}=db.proof(t),alt=played[seat]??base
    assert.equal(row.terrain,base.data.terrain)
    const player=one=>({...one.data,events:one.orders[seat]})
    const decision=pivot(db.model,seat,player(base),player(alt),alt.choice)
    const results={staged:terminal(base.data,seat),beacon:terminal(alt.data,seat)}
    assert.equal(decision?.accepted??false,results.staged.hash!==results.beacon.hash)
    return {...t,terrain:row.terrain,rule:row.config.victory,results,decision,played:!!played[seat],link,
      repairs:base.data.repairs.length+(played[seat]?.data.repairs.length??0)}
  })
}
export function audit(rows){
  const seen=new Set()
  return rows.map(group=>{
    const key=group[0].index+'/'+group[0].players
    const first=!seen.has(key)
    seen.add(key)
    return first||group.some(t=>t.repairs||t.results.staged.win!==t.results.beacon.win)
  })
}
export function evaluate(rows,key){
  assert.equal(rows.length,432)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,144)
  const select=r=>report(r,['staged','beacon'])
  return {key,hash:digest(rows),total:select(rows),byIndex:Object.fromEntries(
    [...Map.groupBy(rows,r=>r.index)].map(([i,v])=>[i,select(v)])),
    active:rows.filter(r=>r.decision?.accepted).length,
    physical:144+rows.filter(r=>r.played).length}
}
export async function run({verify=false,repeat=false,planOnly=false,probe=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=schedule(),{key,dir,plan,groups}=db
  const sealed=verify||repeat||existsSync(join(dir,'verified.json'))
  const release=sealed?()=>{}:lock(dir)
  const M=runtime(),undo=installKnownForts(M)
  try{
    write(dir,'plan',plan,sealed)
    write(dir,'model',{policy:db.policy,model:db.model},sealed)
    console.log(JSON.stringify({key,dir,n:groups.length,pid:process.pid}))
    if(planOnly)return
    const sets=[],jobs=[]
    for(const group of groups){
      const {i}=group[0],file=join(dir,'games',i+'.json.gz')
      const {row}=db.proof(group[0])
      if(!existsSync(file)){
        assert.ok(!sealed)
        const record=trial(M,db,group),link=digest([key,group,record])
        assess(db,group,record,link)
        compress(file,{record,link})
      }
      const {record,link}=packed(file)
      assert.equal(link,digest([key,group,record]))
      const set=assess(db,group,record,link)
      sets.push(set)
      for(const one of [record.base,...record.played.filter(Boolean)])checkTrace(M,row,one)
      jobs.push({i,group,link})
      if(sets.length===1||sets.length%4===0)console.log('maps',sets.length,'/',groups.length)
      if(probe&&sets.length===1)return
    }
    const chosen=audit(sets),receipts=[]
    for(const [j,{i,group,link}] of jobs.entries()){
      if(!chosen[j])continue
      const where=join(dir,'audit'),name=String(i)
      if(!existsSync(join(where,name+'.json'))||repeat){
        assert.ok(!sealed||repeat)
        const record=trial(M,db,group)
        assert.equal(digest([key,group,record]),link)
      }
      write(where,name,{key,i,link},sealed)
      receipts.push(link)
    }
    const rows=sets.flat(),summary=evaluate(rows,key)
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    write(dir,'verified',{key,summary:digest(summary),receipts},sealed)
    console.log(JSON.stringify({physical:summary.physical,repeats:receipts.length,total:summary.total.all}))
    return summary
  }finally{undo();release()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{planOnly:{type:'boolean'},probe:{type:'boolean'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run(values)
}
