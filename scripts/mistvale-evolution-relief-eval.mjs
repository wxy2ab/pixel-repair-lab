// One serial process, one all-staged parent per map, no training or promotion.
// All rotations are determined before the first terminal. No score is printed
// until every record and every mandatory uncached replay has passed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {files} from './mistvale-evolution-beacon-data.mjs'
import {protocol} from './mistvale-evolution-beacon-orders.mjs'
import {exportTrial} from './mistvale-evolution-sentry-export.mjs'
import {home,indices,manifest} from './mistvale-evolution-relief-eval-maps.mjs'
import {game,integrity,acceptance,paired,replay} from './mistvale-evolution-relief-eval-engine.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  ...[...files,'relief-eval-maps','relief-eval-engine','beacon-data','beacon-orders','campaign-stats',
    'campaign-gate','adaptive-driver','reactive-format','reactive-union','sentry-policy','sentry-strike',
    'sentry-export','runtime','rank-cache','known-forts','campaign-trials','reactive-fit']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const frozen='583050af75b6ef3658b4c3826db02e2c4c53c40bfb4be60ecfbcbca4ee417547'
export async function design(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key:maps,data,raw}=manifest(),{shared:policy}=core()
  assert.equal(maps,'44c66d6f821e8dddce707ea828615690b628af2272958195c7392ad09c4ddc3e')
  const {model,receipt}=await exportTrial({key:frozen,verify:true})
  assert.equal(digest(receipt),'7c10358cc01b283f4bd12247c1a858c9c395d01005fcc36f2110dac16596bd3f')
  assert.equal(digest(policy),receipt.shared)
  assert.equal(digest(model),receipt.model)
  assert.equal(model.rule,'armed')
  const blocks=raw.flatMap((b,j)=>[...Map.groupBy(b.tasks,t=>t.i)].map(([i,group])=>{
    const index=indices[j],{players}=group[0],seats=group.map(t=>t.seat)
    assert.deepEqual(seats,Array.from({length:players},(_,s)=>s))
    const row=b.load(group[0]).row
    const {terrain,config}=row
    assert.equal(config.sides,players)
    assert.ok(data.maps.some(t=>t.i===i&&t.index===index&&t.terrain===terrain&&t.seed===config.seed))
    for(const t of group){
      const r=b.load(t)
      assert.deepEqual(r.pool.champion,empty())
      assert.deepEqual(r.row,{...row,seat:t.seat})
      assert.equal(r.row.split,'dev')
    }
    // The board sampler's default rival is never instantiated.
    return {index,i,players,seats,config,terrain}
  }))
  assert.equal(blocks.length,72)
  for(const index of indices)for(const n of [2,3,4])assert.equal(blocks.filter(m=>m.index===index&&m.players===n).length,12)
  const plan={revision,maps,indices,blocks,stream:0,receipt,protocol,split:'dev',candidate:frozen,
    rival:'staged-both',control:'staged-both',treatment:'constrained-armed',fallback:receipt.shared,
    execution:'one process, native engine, rank cache only on initial play, fresh controllers and combat stream',
    reuse:'All seats with no first guard window or first price.armed not true reuse the parent after independent constrained prefix proof',
    validation:'Every physical trace replayed uncached. Rerun both upon any winner change, timeout status change or repair. First map per size and block reruns parent and every seat, including refusals.',
    statistics:'All 216 paired seats. Stratified by players, clustered on all 72 maps. Timeouts count as non-wins.'}
  const key=digest(plan),dir=join(home,key)
  return {key,dir,plan,blocks,policy,model}
}
export function inspect(db,map,base,trial,links){
  const {i,index,players,seats,terrain,config}=map
  assert.equal(trial.length,players)
  integrity(map,base)
  return seats.map(seat=>{
    const after=trial[seat],d=base.calls[seat]
    if(after)integrity(map,after,seat)
    paired(base,after,seat)
    const results={staged:terminal(base.data,seat),armed:terminal((after??base).data,seat)}
    const cover=!!after?.orders[seat].some(t=>t.stage==='cover')
    return {index,i,players,seat,terrain,rule:config.victory,fog:config.fog,
      base:links.base,trial:links.trial[seat],decision:d,cover,results,
      repairs:[base.data.repairs.length,after?.data.repairs.length??0]}
  })
}
export function selection(rows,first){
  const seats=rows.filter(r=>first||r.repairs.some(Boolean)||
    r.results.staged.winner!==r.results.armed.winner||
    r.results.staged.timeout!==r.results.armed.timeout).map(r=>r.seat)
  return {parent:!!seats.length,seats}
}
function record(M,db,map,seat,anchor,readOnly){
  const file=join(db.dir,'games',map.i+'-'+(seat??'base')+'.json.gz')
  const key=digest([db.key,map,seat,anchor])
  if(!existsSync(file)){
    assert.ok(!readOnly,'Missing sealed record')
    const data=game(M,db,map,seat)
    integrity(map,data,seat)
    const link=digest([key,data])
    compress(file,{key,link,data})
  }
  const entry=packed(file)
  assert.equal(entry.key,key)
  assert.equal(entry.link,digest([key,entry.data]))
  return entry
}
function gather(M,db,map,readOnly){
  const base=record(M,db,map,null,null,readOnly)
  const trial=map.seats.map(k=>{
    if(acceptance(base.data.calls[k]))return record(M,db,map,k,base.link,readOnly)
    assert.ok(!existsSync(join(db.dir,'games',map.i+'-'+k+'.json.gz')),'Unexpected inactive branch')
    return null
  })
  const links={base:base.link,trial:trial.map(t=>t?.link??null)}
  const games=trial.map(t=>t?.data??null)
  const rows=inspect(db,map,base.data,games,links)
  return {rows,links,base:base.data,trial:games}
}
function certify(M,db,map,group,first,verify,repeat){
  const {rows,links,base,trial}=group,selectionPlan=selection(rows,first)
  const dir=join(db.dir,'native'),name=String(map.i),file=join(dir,name+'.json')
  const key=digest([db.key,map,links,selectionPlan])
  // Recreate every command in the native ruleset. A completed native
  // controller rerun is resumable by its linked receipt.
  const checked={base:replay(M,db.model,map,base),
    trial:trial.map((data,k)=>data?replay(M,db.model,map,data,k):null)}
  const reruns=[]
  if(selectionPlan.parent)reruns.push([null,digest(base)])
  for(const k of selectionPlan.seats){
    // The all-staged diagnostic observes every seat. A real controller
    // observes only its own vote, even if the trajectory is unchanged.
    const expected=trial[k]??{...base,calls:base.calls.map((v,j)=>j===k?v:null)}
    reruns.push([k,digest(expected)])
  }
  if(repeat||!existsSync(file)){
    if(!repeat)assert.ok(!verify,'Missing native receipt')
    for(const [seat,expected] of reruns){
      const fresh=game(M,db,map,seat)
      assert.equal(digest(fresh),expected,'Native mismatch on '+map.i+'/'+seat)
    }
  }
  const proof={key,checked,reruns},hash=digest(proof)
  write(dir,name,{proof,hash},verify)
  return {i:map.i,hash,reruns:reruns.length}
}
export function evaluate(rows,key){
  assert.equal(rows.length,216)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,72)
  const score=r=>report(r,['staged','armed'])
  const n=f=>rows.filter(f).length
  return {key,hash:digest(rows),all:score(rows),byIndex:Object.fromEntries(indices.map(i=>[i,score(rows.filter(t=>t.index===i))])),
    windows:n(t=>t.decision),accepted:n(t=>t.trial),cover:n(t=>t.cover),physical:72+n(t=>t.trial),
    reused:n(t=>!t.trial)}
}
export async function run({planOnly=false,verify=false,repeat=false}={}){
  assert.ok(!(planOnly&&repeat))
  const db=await design(),{dir,key,plan,blocks}=db
  const sealed=verify||repeat||existsSync(join(dir,'verified.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    write(dir,'model',{policy:db.policy,model:db.model},sealed)
    console.log(JSON.stringify({dir,key,boards:blocks.length,pid:process.pid,planOnly}))
    if(planOnly)return
    const M=runtime(),undo=installKnownForts(M)
    const rows=[],native=[],seen=new Set()
    try{
      for(const [j,map] of blocks.entries()){
        const label=map.index+'/'+map.players,first=!seen.has(label)
        seen.add(label)
        const cache=sealed?null:installRankCache(M)
        let group
        try{group=gather(M,db,map,sealed)}finally{cache?.uninstall()}
        native.push(certify(M,db,map,group,first,sealed,repeat))
        rows.push(...group.rows)
        console.log(new Date().toISOString(),'native maps',j+1,'/',blocks.length)
      }
      assert.equal(seen.size,6)
      const summary=evaluate(rows,key)
      const receipt={key,hash:digest(summary),records:digest(native),reruns:native.reduce((n,t)=>n+t.reruns,0)}
      write(dir,'rows',rows,sealed)
      write(dir,'summary',summary,sealed)
      write(dir,'native',native,sealed)
      write(dir,'verified',receipt,sealed)
      console.log(JSON.stringify({verified:receipt}))
      return {db,receipt,summary}
    }finally{undo()}
  }finally{release()}
}
if(import.meta.main)await run(parseArgs({options:{planOnly:{type:'boolean'},verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
