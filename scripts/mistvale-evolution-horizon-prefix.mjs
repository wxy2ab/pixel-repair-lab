// One training rescue. Compare caps on the SAME adaptive hire policy. All
// players reconstruct their private controller state from the opening. Only
// the battle RNG changes, after the first proposal and before its execution.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read,stagePath,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {position} from './mistvale-evolution-observe-streams.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'
import {validateWindow} from './mistvale-evolution-horizon-windows.mjs'
import {dir as rescue} from './mistvale-evolution-horizon-rescue.mjs'

const revision=digest([fingerprint(),version([import.meta.url,...['runtime','known-forts','rank-cache',
  'adaptive-driver','fork-hero','fork-play','horizon-policy','horizon-windows','horizon-rescue',
  'observe-streams'].map(n=>'mistvale-evolution-'+n+'.mjs')])])
const id='4-44',streams=Array.from({length:9},(_,i)=>i),caps=[0,1,2,3]
const tag='prefix-4-44/'+revision
export const folder=join(root,'training/mistvale/evolution/horizon-prefix',id,revision)
const file=({stream,cap})=>join(folder,'games',stream+'-'+cap+'.json.gz')
const shift=(before,stream)=>(before+Math.imul(stream,0x9e3779b9))>>>0

// Bind the exact cut and source. No need to reconstruct the other 131
// original games, consult a later recovery pass, or load any evaluations.
export function source(){
  const plan=read(join(rescue,'plan.json')),book=read(join(rescue,'step-1-4.json'))
  assert.equal(digest(plan),'ea7aa4ddf6c949e3767578962423162603a675cd26fe6aa6394b59def06efddc')
  assert.equal(digest(book),'fc934384ea3440d7b114b7f934eabe06c47917e4390f6b8ec7c7b2051f90b21f')
  const entry=book.results.find(t=>t?.id===id)
  assert.deepEqual(entry.steps,[{arm:'hire',from:12}])
  assert.ok(!entry.parent&&book.newWins.includes(id)&&book.confirmed.includes(entry.link))
  const river=join(root,'training/mistvale/evolution/river'),settings=read(join(river,'config.json'))
  assert.equal(digest(settings),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const {hash:origin,row}=packed(join(stagePath(river,4),'search','44.json.gz'))
  assert.equal(origin,plan.ids.find(p=>p[0]===id)[1])
  assert.equal(digest(row),origin)
  const {i,config,seat,rival,terrain,root:b,trace}=row
  assert.deepEqual([i,rival,b.win],[44,'champion',false])
  assert.equal(traceHash(trace),b.hash)
  assert.equal(entry.input,digest([book.key,id,origin,b.hash,entry.steps]))
  const {data,link}=packed(join(rescue,'games',entry.input+'.json.gz'))
  assert.equal(link,entry.link)
  assert.equal(digest([entry.input,data]),link)
  const base={trace,terrain,combat:data.combat}
  assert.deepEqual(validateWindow(base,seat,entry.pick,data),entry.result)
  assert.deepEqual(data.edits,entry.edits)
  assert.equal(data.edits.length,3)
  const first=data.edits[0],prefix=traceHash(trace.slice(0,first.offset))
  const control={hash:b.hash,win:false,winner:b.winner,timeout:b.timeout,
    rounds:b.rounds,losses:b.losses[seat],actions:trace.length}
  const proof={row:{config,seat,terrain,rival},pool:{champion:settings.baseline}}
  return {id,origin,link,proof,combat:data.combat,first,prefix,control,
    treatment:entry.result,edits:entry.edits}
}

export function replay(M,t){
  const {stream,cap,first,proof:{row:{config,seat,terrain},pool}}=t
  assert.ok(streams.includes(stream)&&caps.includes(cap))
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0,view=game.view
    assert.equal(combat,t.combat)
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    let cut
    const trace=[],edits=[]
    const players=config.races.map((_,k)=>{
      const memory={},model={memory,weights:pool.champion}
      if(k!==seat)return v=>M.v1313Turn(v,model)
      return v=>{
        if(v.round===first.round)delete memory.horizon
        const arm=v.round>=first.round&&cap?'hire':'keep'
        return horizonTurn(M,M.v1313Turn,v,model,{version:4,tree:{arm}},e=>{
          if(e.kind!=='edit')return
          edits.push({...e,at:0,offset:trace.length})
          // The driver's ordinary reset happens after this order. Leave
          // it intact, but delegate all later decisions once the cap binds.
          if(edits.length===cap)memory.horizon.arm='keep'
        })
      }
    })
    const result=play(game,players,undefined,(v,k,a)=>{
      if(trace.length===first.offset){
        assert.deepEqual([k,v.round,a],[seat,first.round,cap?first.action:first.original])
        assert.equal(traceHash(trace),t.prefix)
        const {s,...privateState}=game.snapshot()
        const before=s.rng>>>0,after=shift(before,stream)
        cut={offset:trace.length,view:position(v),state:digest([position(s),privateState]),before,after}
        game.s.rng=after
      }
      trace.push([k,v.round,a])
    })
    const data={combat,terrain,trace,edits,cut,result,hash:traceHash(trace)}
    validate(t,data)
    return data
  }finally{game.dispose()}
}

function validate(t,data){
  const {first,cap,stream,proof:{row:{seat,terrain}}}=t
  const {cut,trace,edits}=data
  assert.equal(data.combat,t.combat)
  assert.equal(data.terrain,terrain)
  assert.equal(cut.offset,first.offset)
  assert.equal(cut.after,shift(cut.before,stream))
  assert.equal(traceHash(trace.slice(0,cut.offset)),t.prefix)
  assert.deepEqual(trace[cut.offset],[seat,first.round,cap?first.action:first.original])
  assert.ok(edits.length<=cap)
  if(cap)assert.deepEqual(edits[0],first)
  for(const [j,e] of edits.entries()){
    assert.deepEqual([e.arm,e.kind,e.original.kind,e.action.kind],['hire','edit','recruit','hireHero'])
    assert.ok(e.round>=first.round&&e.round<first.round+5)
    if(j)assert.ok(e.round>edits[j-1].round&&e.offset>edits[j-1].offset)
    assert.deepEqual(trace[e.offset],[seat,e.round,e.action])
  }
  const stats=terminal(data,seat)
  if(!stream){
    assert.deepEqual(edits,t.edits.slice(0,cap))
    if(!cap||cap===3)assert.deepEqual(stats,cap?t.treatment:t.control)
  }
  return stats
}

// A smaller cap is the exact control for its next edit. When no further
// legal offer arises, retain the duplicated game and do not call it a new
// change. A different log with the same win/loss is still a real change.
export function adjacent(a,b,seat){
  assert.deepEqual(a.cut,b.cut)
  assert.deepEqual(b.edits.slice(0,a.edits.length),a.edits)
  assert.ok(b.edits.length===a.edits.length||b.edits.length===a.edits.length+1)
  if(b.edits.length===a.edits.length){
    assert.deepEqual(b.trace,a.trace)
    assert.deepEqual(b.result,a.result)
    return false
  }
  const {offset,round,original,action}=b.edits.at(-1)
  assert.notDeepEqual(original,action)
  assert.deepEqual(a.trace.slice(0,offset),b.trace.slice(0,offset))
  assert.deepEqual(a.trace[offset],[seat,round,original])
  assert.deepEqual(b.trace[offset],[seat,round,action])
  return true
}

export function summarize(fresh){
  return caps.map(cap=>{
    const count=fn=>fresh.filter(({runs})=>fn(runs[cap],runs[0],runs[cap-1]??runs[0])).length
    return {cap,wins:count(t=>t.win),timeouts:count(t=>t.timeout),reached:count(t=>t.edits===cap),
      gained:count((t,b)=>t.win&&!b.win),lost:count((t,b)=>!t.win&&b.win),
      extraWins:count((t,b,p)=>t.win&&!p.win),extraLosses:count((t,b,p)=>!t.win&&p.win),
      duplicates:count(t=>t.duplicate),changedSameResult:count((t,b,p)=>cap&&!t.duplicate&&t.win===p.win)}
  })
}

if(workerData===tag){
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),tag,null,t=>{
    const data=replay(M,t),link=digest([revision,t,data])
    assert.ok(!existsSync(file(t)))
    compress(file(t),{data,link})
    return link
  })
}

export async function study({threads=1,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  const input=source(),plan={revision,input,streams,caps}
  const release=verify?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,verify)
    console.log(JSON.stringify({folder,id,streams,caps,threads}))
    const tasks=streams.map(stream=>caps.map(cap=>({...input,stream,cap})))
    const todo=tasks.flat().filter(t=>!existsSync(file(t)))
    if(todo.length){
      assert.ok(!verify&&!existsSync(join(folder,'summary.json')),'Incomplete paired archive')
      await batch(new URL(import.meta.url),tag,todo,null,threads)
    }
    const pairs=tasks.map((jobs,stream)=>{
      let prev
      const runs=jobs.map(t=>{
        const {link,data}=packed(file(t))
        assert.equal(link,digest([revision,t,data]))
        const stats=validate(t,data)
        const duplicate=!!prev&&!adjacent(prev,data,t.proof.row.seat)
        prev=data
        return {cap:t.cap,link,...stats,edits:data.edits.length,duplicate,
          hires:data.edits.map(e=>[e.round,e.action.hero])}
      })
      return {stream,cut:prev.cut,runs}
    })
    for(const key of ['before','view','state'])assert.equal(new Set(pairs.map(t=>t.cut[key])).size,1)
    assert.equal(new Set(pairs.map(t=>t.cut.after)).size,streams.length)
    const fresh=summarize(pairs.slice(1))
    const summary={id,plan:digest(plan),pairs,fresh}
    write(folder,'summary',summary,verify)
    console.log(JSON.stringify({original:pairs[0].runs.map(t=>t.win),fresh}))
    return summary
  }finally{release()}
}

if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await study({...v,threads:Number(v.threads??1)})
}
