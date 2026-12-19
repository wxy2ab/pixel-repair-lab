// Fixed, prospective development comparison. No counterfactual action
// is tried before choosing the single live order from its public inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,readControl,label} from './mistvale-evolution-ledger-eval-control.mjs'
import {pair,summarize} from './mistvale-evolution-ledger-eval-pairs.mjs'
import {book} from './mistvale-evolution-ledger-cycle.mjs'
import {select} from './mistvale-evolution-ledger-policy.mjs'

const control='fb99ebefc81c972fa28a67040e3c21b5a2a38fa7824e11b470b2695093f7a325'
const source='b22521fa0c7feee53d3cff46311308bffc7e0d00bcbff448eea4214dad884443'
const url=new URL(import.meta.url)
const revision=version([url.href,...[
  'ledger-eval-control','ledger-eval-pairs','ledger-games','ledger-play','ledger-cycle','ledger-learn',
  'ledger-policy','truce-games','known-forts','runtime','campaign-stats','concert-eval-audit','fork-source','fork-play'
].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger-trial/'+revision,dir=join(home,'trial')
const get=(folder,name)=>read(join(folder,name+'.json'))

export function setup(){
  const {key,player,records,summary}=book(35)
  assert.equal(key,source)
  assert.equal(digest(player),summary.player)
  const db=readControl()
  assert.equal(db.key,control)
  const excluded=new Set(db.excluded)
  assert.equal(records.length,3)
  const fits=records.map(({key,rows,summary},j)=>{
    const index=33+j
    assert.equal(rows.length,54)
    assert.ok(rows.every(t=>t.index===index&&excluded.has(t.terrain)))
    return {index,key,hash:summary.hash}
  })
  const plan={revision,control,receipt:db.receipt,source,player:summary.player,weights:db.plan.weights,
    indices:db.plan.indices,fits,policy:'select(player, first live proposal), one order, no search',
    scope:'All 108 physical seats. Reuse exact base when no repair, repeat both arms on flips or repairs.'}
  return {key:digest(plan),dir,db,plan,player}
}

if(!isMainThread&&workerData===tag){
  const M=runtime()
  installKnownForts(M)
  const baseDir=join(home,'control'),db={dir:baseDir,key:control,plan:get(baseDir,'plan')}
  const weights=get(baseDir,'weights'),plan=get(dir,'plan'),player=get(dir,'player'),key=digest(plan)
  assert.equal(digest(player),plan.player)
  assert.equal(digest(db.plan),control)
  assert.equal(digest(weights),plan.weights)
  assert.deepEqual([plan.source,plan.revision,plan.control],[source,revision,control])
  const decide=p=>select(player,p)
  await batch(url,tag,null,({pin,t,link,verify,repeat})=>{
    assert.equal(key,pin)
    return pair(M,db,t,link,{key,dir,weights,decide,verify,repeat})
  })
}

export async function run({threads=2,verify=false,repeat=false,prepare=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  if(repeat)verify=true
  const release=verify?()=>{}:lock(dir)
  try{
    const {key,db,plan,player}=setup()
    write(dir,'plan',plan,verify)
    write(dir,'player',player,verify)
    console.log(JSON.stringify({key,source,threads,pid:process.pid,seats:db.tasks.length}))
    if(prepare)return
    const jobs=db.tasks.map(t=>({t,pin:key,link:db.links.get(label(t)),verify,repeat}))
      .sort((a,b)=>b.t.players-a.t.players)
    const rows=await batch(url,tag,jobs,null,threads)
    const order=new Map(db.tasks.map((t,j)=>[label(t),j]))
    rows.sort((a,b)=>order.get(label(a))-order.get(label(b)))
    assert.deepEqual(rows.map(label),db.tasks.map(label))
    const by=field=>Object.fromEntries(Array.from(Map.groupBy(rows,t=>t[field]),([k,g])=>[k,summarize(g)]))
    const summary={key,hash:digest(rows),...summarize(rows),byBatch:by('index'),byTown:by('town'),byFog:by('fog')}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({...summary,byBatch:undefined,byFog:undefined,byTown:undefined,play:summary.play.all}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'},prepare:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??2)})
}
