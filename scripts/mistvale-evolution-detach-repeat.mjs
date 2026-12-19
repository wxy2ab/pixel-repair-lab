// Conditional robustness of the saved flips. Preserve the common command
// prefix, then couple the combat stream at the first joint-fire decision.
// Evaluation only: no counterfactual trace may enter the winning index.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {source} from './mistvale-evolution-detach-sweep.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {rotate} from './mistvale-evolution-detach-rotate.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
const home=join(root,'training/mistvale/evolution')
const dirs={pressure:'detach/search/67c792bc8f35d0d512b1f8b1a7fd8f171cf0e24b0f452a8d1d9791c6fd2357c6',flank:'detach/search/6501f3cb98fbecca41eb8875a52236ebccc3f5f3f58583fbda2598e81a7b6975',plain:'detach/ablate/8d5e0ac730c1c3551f94f0819ce6e96d581513fc987ed4406ea5b8a3b9470fd5'}
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['detach-search','detach-policy','detach-lanes',
  'detach-rotate','detach-ablate','adaptive-driver','rescue'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='detach-repeat/'+revision
const get=(k,n)=>read(join(home,dirs[k],n+'.json'))
function sample(M,src,intent,axis,joint,offset,stream){
  const {env,proof:{row:{config,seat,rival,terrain},pool}}=src
  assert.equal(rival,'v1312')
  const g=open(config),view=g.view,trace=[]
  try{
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    g.s.rng=g.s.rng>>>0
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const brain={memory,weights:pool.champion}
      const ctx=parent({notify:()=>{},fallback:(v,choose)=>adaptiveDriver(M,M.v1313Turn,v,brain,choose)},env.config.policy)
      const prior=rotate(M,ctx,intent,axis,[],true)
      return checked(M,ctx,joint?finish(M,ctx,prior,()=>{}):prior)
    })
    let before
    const result=play(g,players,undefined,(v,k,a)=>{
      if(trace.length===offset){
        assert.equal(k,seat)
        before=g.s.rng>>>0
        if(stream!==null)g.s.rng=stream
      }
      trace.push([k,v.round,a])
    })
    assert.ok(Number.isInteger(before))
    return {trace,before,result,win:result.winner===seat,hash:traceHash(trace)}
  }finally{g.dispose()}
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const M=runtime(),readSource=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,({job,base,alt,key,dir,verify})=>{
    const {id,axis,offset}=base,src=readSource(job),series=[]
    const pair=stream=>{
      const a=sample(M,src,intent,axis,false,offset,stream),b=sample(M,src,intent,axis,true,offset,stream)
      assert.equal(a.before,b.before)
      assert.deepEqual(a.trace.slice(0,offset),b.trace.slice(0,offset))
      return {a,b}
    }
    const original=pair(null)
    assert.equal(original.a.hash,base.score.hash)
    assert.equal(original.b.hash,alt.score.hash)
    for(let j=1;j<=4;j++){
      const stream=Number.parseInt(digest(['resample-combat',job.terrain,job.seat,j]).slice(0,8),16)
      const request=digest([key,id,axis,offset,j,stream])
      const file=join(dir,axis,id.replace('/','-')+'-'+j+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=pair(stream)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {game,request:r,link}=packed(file)
      assert.equal(r,request)
      assert.equal(link,digest([request,game]))
      if(verify)assert.deepEqual(pair(stream),game)
      for(const side of ['a','b']){
        assert.equal(game[side].before,original[side].before)
        assert.deepEqual(game[side].trace.slice(0,offset+1),original[side].trace.slice(0,offset+1))
      }
      series.push({stream,link,plain:game.a.win,salvo:game.b.win})
    }
    return {id,axis,offset,series}
  })
}
export async function run(verify=false){
  const {rows}=source()
  const load=k=>{
    const s=get(k,'summary'),a=get(k,'rows')
    assert.equal(digest(get(k,'plan')),s.key)
    assert.equal(digest(a),s.hash)
    return a
  }
  const raw=load('plain'),trials=[...load('pressure'),...load('flank')]
  const jobs=raw.flatMap(base=>{
    const alt=trials.find(t=>t.axis===base.axis&&t.id===base.id)
    if(!alt.score.win||base.score.win)return []
    const job=rows.find(t=>t.i+'/'+t.seat===base.id)
    return [{base,alt,job}]
  })
  assert.equal(jobs.length,7)
  const plan={revision,dirs,cohort:'original wins lost on disabling finish',tasks:jobs.map(t=>[t.base.link,t.alt.link]),draws:4}
  const key=digest(plan),dir=join(home,'detach/repeat',key)
  write(dir,'plan',plan,verify)
  const records=await batch(new URL(import.meta.url),tag,jobs.map(t=>({...t,key,dir,verify})),null,3)
  const all=records.flatMap(t=>t.series),n=f=>all.filter(f).length
  const stats={key,hash:digest(records),n:all.length,plain:n(t=>t.plain),salvo:n(t=>t.salvo),
    gained:n(t=>t.salvo&&!t.plain),lost:n(t=>!t.salvo&&t.plain)}
  write(dir,'rows',records,verify)
  write(dir,'summary',stats,verify)
  console.log(JSON.stringify(stats))
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
