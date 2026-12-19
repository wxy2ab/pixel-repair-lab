// Same training seats for every treatment. Persist outcomes per job and
// checkpoints per completed pass, including duplicates and losses.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {responses as plans,react as execute} from './mistvale-evolution-delta-hard-reply.mjs'
import {home,prior} from './mistvale-evolution-delta-hard-games.mjs'
export const id=t=>t.i+'/'+t.seat
export const arms=Object.keys(plans)
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-hard-games','delta-hard-reply','delta-hard-policy','bay-data','bay-complete','bay-return',
 'toll-eval-control','harbor-front','harbor-clear','harbor-shield','bay-timing-refuge','harbor-retain',
 'fork-play','truce-play','known-forts','relief-mask','detach-lanes','contact-field'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='delta-hard/'+revision
export const file=(dir,j)=>join(dir,'games',[j.i,j.seat,j.arm].join('-')+'.json.gz')
if(!isMainThread&&workerData===tag){
  const P=native()
  installKnownForts(P)
  let weights
  await batch(url,tag,null,({dir,key,map,j,verify,repeat})=>{
    if(!weights){
      weights=get(dir,'weights')
      const p=get(dir,'plan')
      assert.deepEqual([digest(p),digest(weights),plans],[key,p.weights,p.plans])
    }
    const request=digest([key,map,j]),path=file(dir,j)
    const play=()=>game(P,weights,map,j.seat,execute(j.arm))
    if(!existsSync(path)){
      assert.ok(!verify)
      const one=play(),receipt=check(P,map,one,j.seat)
      compress(path,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {request:r,one,receipt,link}=packed(path)
    assert.equal(request,r)
    assert.equal(link,digest([request,one,receipt]))
    const d=one.data
    assert.deepEqual([d.terrain,d.combat],[map.terrain,j.combat])
    if(verify)assert.deepEqual(check(P,map,one,j.seat),receipt)
    const result=terminal(d,j.seat)
    if(result.win){
      const name='proof-'+[j.i,j.seat,j.arm].join('-'),done=existsSync(join(dir,name+'.json'))
      if(!done||repeat)assert.equal(digest(play()),digest(one))
      write(dir,name,{key,request,link,hash:result.hash},verify||done)
    }
    return {j,result,link,repairs:d.repairs.filter(t=>t.seat===j.seat).length}
  })
}
const previous='c4c44da34abafcedec229b9f607cc654641b5b7cc92bff5261c2ad0e22fffaee'
export function setup(){
  const source=join(home,previous),panel=get(source,'plan'),weights=get(source,'weights')
  const previousSummary=get(join(source,'through-3'),'summary')
  assert.deepEqual([digest(panel),previousSummary.key,previousSummary.hash,panel.prior,panel.weights],
    [previous,previous,digest(get(join(source,'through-3'),'rows')),prior,digest(weights)])
  const {inputs,maps,split,domain}=panel
  assert.equal(split,'search')
  assert.equal(inputs.length,38)
  const plan={revision,prior,previous,source:digest(previousSummary),inputs,maps,split,domain,plans,weights:digest(weights)}
  const key=digest(plan),dir=join(home,'reply',key)
  return {key,dir,plan,weights}
}
function summary(key,rows){
  const solved=[...new Set(rows.filter(t=>t.result.win).map(t=>id(t.j)))]
  return {key,hash:digest(rows),n:rows.length,solved,unique:new Set(rows.map(t=>id(t.j)+'/'+t.result.hash)).size,
    wins:rows.filter(t=>t.result.win).map(t=>[id(t.j),t.j.arm]),timeout:rows.filter(t=>t.result.timeout).length,
    repairs:rows.reduce((s,t)=>s+t.repairs,0)}
}
export function book(pass=arms.length){
  const g=setup(),dir=join(g.dir,'through-'+pass),rows=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.deepEqual(s,summary(g.key,rows))
  assert.deepEqual(rows.map(t=>t.j),arms.slice(0,pass).flatMap(arm=>g.plan.inputs.map(x=>({...x,arm}))))
  return {...g,rows,summary:s}
}
export async function run(verify=false,repeat=false){
  const {key,dir,plan,weights}=setup()
  const closed=verify||existsSync(join(dir,'through-'+arms.length,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    console.log(JSON.stringify({key,n:arms.length*plan.inputs.length,pid:process.pid}))
    const rows=[]
    for(const [step,arm] of arms.entries()){
      const stage=join(dir,'through-'+(step+1)),sealed=closed||existsSync(join(stage,'summary.json'))
      const jobs=plan.inputs.map(t=>({dir,key,map:plan.maps.find(m=>m.i===t.i),j:{...t,arm},verify:sealed,repeat}))
      rows.push(...await batch(url,tag,jobs,null,2))
      const result=summary(key,rows)
      write(stage,'rows',rows,sealed)
      write(stage,'summary',result,sealed)
      console.log(JSON.stringify({arm,...result}))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify')||process.argv.includes('--repeat'),process.argv.includes('--repeat'))
