// Counterfactual sensitivity only. No perturbed command stream is an
// admissible solution of the original map or a public policy input.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {book,home} from './mistvale-evolution-truce-games.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {existsSync} from 'node:fs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-truce-games.mjs','mistvale-evolution-adaptive-driver.mjs'])
const tag='truce-variance/'+revision
const modes=['base','pause','wait']
function branch(M,src,intent,point,mode,seed){
  const {row,pool}=src.proof,{config,rival,seat}=row,g=open(config)
  try{
    g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(g.view()).tiles),row.terrain)
    const trace=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      const fallback=(v,decide=()=>0)=>adaptiveDriver(M,M.v1313Turn,v,model,decide)
      const ctx=parent({fallback,memory,notify:()=>{}},src.env.config.policy)
      const driver=checked(M,ctx,truce(M,ctx,intent,p=>{
        assert.deepEqual(p,point.proposal)
        return mode==='wait'?'wait':'base'
      }),()=>assert.fail('Repaired command'))
      return v=>{
        const d=driver(v)
        return {next(u){
          const a=d.next(u)
          if(mode==='pause'&&trace.length===point.offset){
            assert.deepEqual(a,point.action)
            return {kind:'end'}
          }
          return a
        }}
      }
    })
    let before
    const result=play(g,players,undefined,(v,k,a)=>{
      if(trace.length===point.offset){
        assert.deepEqual([v.round,k],[point.round,seat])
        before=g.s.rng
        if(seed!==null)g.s.rng=seed
      }
      trace.push([k,v.round,a])
    })
    assert.ok(Number.isInteger(before))
    const data={result,trace,hash:traceHash(trace)}
    return {data,before,after:g.s.rng,outcome:terminal(data,seat)}
  }finally{g.dispose()}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),g=book(33),intent=frozen().model.x
  installKnownForts(M)
  const pick=t=>t.i===1195&&t.seat===0
  const src=input()(g.db.tasks.find(pick)),{point,results}=g.rows.find(pick)
  await batch(url,tag,null,({dir,seed,verify})=>{
    const games=Object.fromEntries(modes.map(mode=>[mode,branch(M,src,intent,point,mode,seed)]))
    if(seed===null)for(const k of ['base','wait'])assert.deepEqual(games[k].outcome,results[k])
    for(const game of Object.values(games)){
      assert.equal(game.before,games.base.before)
      assert.deepEqual(game.data.trace.slice(0,point.offset),games.base.data.trace.slice(0,point.offset))
    }
    const file=join(dir,String(seed)+'.json.gz')
    if(!existsSync(file)&&!verify)compress(file,games)
    assert.deepEqual(packed(file),games)
    return {seed,hash:digest(games),before:games.base.before,
      prefix:traceHash(games.base.data.trace.slice(0,point.offset)),
      ...Object.fromEntries(modes.map(k=>[k,{...games[k].outcome,after:games[k].after}]))}
  })
}
if(isMainThread&&import.meta.main){
  const g=book(33),verify=process.argv.includes('--verify')
  const seeds=Array.from({length:24},(_,k)=>parseInt(digest(['truce-rng-1',k]).slice(0,8),16))
  const plan={revision,source:g.key,hash:g.summary.hash,i:1195,seat:0,seeds,modes}
  const key=digest(plan),dir=join(home,'variance',key)
  write(dir,'plan',plan,verify)
  const [original,...rows]=await batch(url,tag,[null,...seeds].map(seed=>({dir,seed,verify})),null,2)
  assert.equal(new Set(rows.map(t=>t.seed)).size,seeds.length)
  assert.ok(rows.every(t=>t.before===original.before&&t.prefix===original.prefix))
  for(const k of modes)assert.ok(rows.some(t=>t[k].after!==t.seed))
  const summary={key,hash:digest([original,...rows]),counts:rows.length,results:
    Object.fromEntries(modes.map(k=>[k,{won:rows.filter(t=>t[k].win).length,
      flips:rows.filter(t=>!t.base.win&&t[k].win).length,drops:rows.filter(t=>t.base.win&&!t[k].win).length,
      timeout:rows.filter(t=>t[k].timeout).length}]))}
  write(dir,'rows',[original,...rows],verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
