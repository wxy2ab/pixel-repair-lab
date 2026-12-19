// Strictly forward-only challenger selection after the first nine training
// panels. A decline cannot silently replace the accepted model. Internal
// selection never promotes a release or reads a development arena.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {ready} from './mistvale-evolution-vanguard-forward.mjs'
import {run as play} from './mistvale-evolution-sentinel-plays.mjs'
import {dir as home,records,cycle,decide,result} from './mistvale-evolution-sentinel-cycle.mjs'
import {paired,bestFixed} from './mistvale-evolution-sentinel-diagnose.mjs'

const revision=version([import.meta.url,...['sentinel-cycle','sentinel-rank','sentinel-diagnose','sentinel-plays',
  'sentinel-opening','vanguard-forward'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'forward',revision)
export function assess(games,previous,challenger){
  assert.equal(games.length,previous.scores.length)
  assert.equal(games.length,challenger.scores.length)
  const rows=games.map((t,j)=>{
    const a=previous.scores[j],b=challenger.scores[j]
    assert.deepEqual([a.id,b.id,a.base,b.base],[t.id,t.id,t.y.keep,t.y.keep])
    return {terrain:t.terrain,failed:!t.y.keep,live:b.won-a.won,retry:b.two-a.two}
  })
  const failed=rows.filter(t=>t.failed)
  const live=paired(rows,t=>t.live)
  const retry=failed.length?paired(failed,t=>t.retry):null
  // Keep the attempt budget identical. For equal coverage prefer fewer
  // simulations only when the exact same seats are recovered.
  const faster=rows.every(t=>t.retry===0)&&challenger.rollouts<previous.rollouts
  return {live,retry,changeLive:live.lo>0,changeRetry:!!retry&&(retry.lo>0||faster)}
}
export async function forward({until=10,producer=0,threads=2,verify=false,prepare=false}={}){
  assert.ok(Number.isInteger(until)&&until>=9&&until<16384)
  assert.ok(Number.isSafeInteger(producer)&&producer>=0)
  assert.ok([1,2,3,4].includes(threads))
  const release=verify?()=>{}:lock(dir)
  try{
    const origin=cycle({until:8,verify:true})
    let parent=digest([revision,origin.parent])
    let live=null,retry=read(join(home,'stage-5','plan.json')).model
    const history=Array.from({length:9},(_,i)=>records(i).games).flat()
    for(let k=9;k<=until;k++){
      const folder=join(dir,'stage-'+k)
      const sealed=verify||existsSync(join(folder,'summary.json'))
      const next=cycle({until:k,prepare:true,verify:sealed})
      const model=next.plan.model,pair=bestFixed(history)
      const plan={revision,parent,k,source:next.key,live,retry,pair}
      write(folder,'plan',plan,sealed)
      console.log(JSON.stringify({prepared:k,key:digest(plan),pair}))
      if(prepare&&k===until)return {dir,plan}
      await ready(join(root,'training/mistvale/evolution/routing/search/batch-'+k,'outcomes.json'),sealed?0:producer)
      const db=await play(k,{threads,verify:sealed})
      const current=cycle({until:k,verify:sealed})
      const {games,source}=records(k)
      assert.equal(source,digest(db.summary))
      const incumbent=result(games,x=>({...decide(retry,x),live:live?decide(live,x).live:'keep'}))
      const candidate=result(games,x=>decide(model,x))
      const anchor=result(games,()=>({...pair,live:'keep'}))
      const controls=assess(games,anchor,candidate)
      const gain=assess(games,incumbent,candidate)
      if(gain.changeLive&&candidate.won>anchor.won)live=model
      if(gain.changeRetry&&candidate.two>=anchor.two)retry=model
      const selected={live,retry}
      const report={source:current.parent,key:digest(plan),incumbent,candidate,anchor,controls,gain,
        accepted:{live:live===model,retry:retry===model},selected:digest(selected)}
      write(folder,'selected',selected,sealed)
      write(folder,'summary',report,sealed)
      parent=digest(report)
      console.log(JSON.stringify({closed:k,parent,accepted:report.accepted,live:[incumbent.won,candidate.won],
        search:[incumbent.two,candidate.two,anchor.two]}))
      history.push(...games)
    }
    return {dir,parent}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{until:{type:'string'},producer:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},prepare:{type:'boolean'}}})
  await forward({...v,until:Number(v.until??10),producer:Number(v.producer??0),threads:Number(v.threads??2)})
}
