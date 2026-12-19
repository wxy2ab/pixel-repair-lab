// Is filling the second front rank useful? Hold the world and all orders
// fixed until the very same purchase, varying only the future combat stream.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {version,root,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {adjacent,summarize} from './mistvale-evolution-horizon-prefix.mjs'
import {position} from './mistvale-evolution-observe-streams.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'
import {dir as rescue} from './mistvale-evolution-race-recover.mjs'

const snapshot='62160c55ae1deb0aaf63d3b356c403095c828152d26af4d9721702c5cda03d0c'
const revision=version([import.meta.url,...['race-recover','horizon-prefix','fork-source','fork-formation',
  'horizon-policy','known-forts','rank-cache','observe-streams'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/line-7-30',revision)
const file=t=>join(dir,'games',t.stream+'-'+t.cap+'.json.gz')
const tag='line-7-30/'+revision
function setup(){
  const db=source('7',{worker:true}),{proof,base}=db.load(db.tasks[30])
  const book=read(join(rescue,'history',snapshot+'.json'))
  assert.equal(digest(book),snapshot)
  const t=book.library.find(t=>t.id==='7-30'),{seat,rival}=proof.row
  assert.equal(rival,'previous')
  assert.deepEqual(t.steps,[{arm:'line',from:12}])
  assert.equal(t.edits.length,3)
  const first=t.edits[0]
  const prefix=traceHash(base.trace.slice(0,first.offset))
  const plan={revision,snapshot,control:terminal(base,seat),treatment:t.result,source:db.key,
    first,prefix,edits:t.edits,streams:[0,1,2,3,4],caps:[0,1,2,3]}
  return {proof,plan,key:digest(plan)}
}
function playLine(M,{proof,plan},t){
  const {row:{config,seat,terrain},pool}=proof,{first}=plan,{stream,cap}=t
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0,view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    let cut
    const trace=[],edits=[]
    const players=config.races.map((_,k)=>{
      const memory={},model={memory,weights:k===seat?pool.champion:pool.previous}
      if(k!==seat)return v=>M.v1313Turn(v,model)
      return v=>{
        if(v.round===first.round)delete memory.horizon
        const arm=cap&&v.round>=first.round?'line':'keep'
        return horizonTurn(M,M.v1313Turn,v,model,{version:4,tree:{arm}},e=>{
          if(e.kind!=='edit')return
          edits.push({...e,at:0,offset:trace.length})
          if(edits.length===cap)memory.horizon.arm='keep'
        })
      }
    })
    const result=play(game,players,undefined,(v,k,a)=>{
      if(trace.length===first.offset){
        assert.deepEqual([k,v.round,a],[seat,first.round,cap?first.action:first.original])
        assert.equal(traceHash(trace),plan.prefix)
        const before=game.s.rng>>>0,after=(before+Math.imul(stream,0x9e3779b9))>>>0
        // Different workers allocate different temporary map handles.
        // Check the terrain above, then compare all other game state.
        const {s,...privateState}=game.snapshot()
        cut={state:digest([position(s),privateState]),view:position(v),offset:first.offset,before,after}
        game.s.rng=after
      }
      trace.push([k,v.round,a])
    })
    return {trace,combat,terrain,edits,result,cut,hash:traceHash(trace)}
  }finally{game.dispose()}
}
function check({proof,plan},t,data){
  const {seat,terrain}=proof.row
  const {first,prefix,control,treatment}=plan,{stream,cap}=t
  assert.equal(data.terrain,terrain)
  assert.equal(traceHash(data.trace.slice(0,first.offset)),prefix)
  assert.equal(data.cut.after,(data.cut.before+Math.imul(stream,0x9e3779b9))>>>0)
  assert.ok(data.edits.length<=cap)
  if(cap)assert.deepEqual(data.edits[0],first)
  for(const edit of data.edits){
    assert.equal(edit.action.kind,'recruit')
    assert.deepEqual(data.trace[edit.offset],[seat,edit.round,edit.action])
  }
  const r=terminal(data,seat)
  if(!stream){
    assert.deepEqual(data.edits,plan.edits.slice(0,cap))
    if(!cap||cap===3)assert.deepEqual(r,cap?treatment:control)
  }
  return r
}
if(workerData===tag){
  const env=setup(),M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),tag,null,t=>{
    const data=playLine(M,env,t)
    check(env,t,data)
    const link=digest([env.key,t,data])
    compress(file(t),{link,data})
    return link
  })
}
export async function study({threads=2,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=8)
  const release=verify?()=>{}:lock(dir)
  try{
    const env=setup(),{plan,key}=env
    write(dir,'plan',plan,verify)
    const jobs=plan.streams.flatMap(stream=>plan.caps.map(cap=>({stream,cap}))).filter(t=>!existsSync(file(t)))
    if(jobs.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag,jobs,null,threads)
    }
    const pairs=plan.streams.map(stream=>{
      let prev
      const runs=plan.caps.map(cap=>{
        const t={stream,cap},{link,data}=packed(file(t))
        assert.equal(link,digest([key,t,data]))
        const stats=check(env,t,data)
        const duplicate=!!prev&&!adjacent(prev,data,env.proof.row.seat)
        prev=data
        return {link,...stats,duplicate,cap,edits:data.edits.length,
          changes:data.edits.map(e=>[e.round,e.original.type,e.action.type,e.features.reason])}
      })
      return {stream,runs,cut:prev.cut}
    })
    assert.equal(new Set(pairs.map(p=>p.cut.state)).size,1)
    assert.equal(new Set(pairs.map(p=>p.cut.view)).size,1)
    assert.equal(new Set(pairs.map(p=>p.cut.after)).size,pairs.length)
    const fresh=summarize(pairs.slice(1))
    write(dir,'summary',{key,pairs,fresh},verify)
    console.log(JSON.stringify({dir,original:pairs[0].runs.map(t=>t.win),fresh}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await study(v)
}
