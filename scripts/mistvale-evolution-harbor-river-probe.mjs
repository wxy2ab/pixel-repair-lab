// Force each adapter exactly once on a fixed, previously sampled training
// map. This is dispatch conformance only, not a later-batch outcome.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {game,native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {design,home} from './mistvale-evolution-harbor-river-games.mjs'
import {player,compatible,source} from './mistvale-evolution-harbor-river-stream.mjs'

export function probe({index=43,verify=false}={}){
  const M=native()
  installKnownForts(M)
  const {dir,plan,key,weights}=design(index)
  const map=plan.maps.find(m=>m.config.sides===2),seat=0
  const {i}=map,summary=read(join(dir,'summary.json')),scores=read(join(dir,'scores.json'))
  assert.equal(summary.key,key)
  assert.equal(summary.scores,digest(scores))
  const context={index,domain:plan.domain,weights,champion:plan.base}
  const matches=[]
  for(const arm of ['base','shared','staged']){
    const pack={source,base:digest(plan.base),weights:plan.weights,forBatch:index,domain:plan.domain,routes:{2:arm}}
    assert.equal(compatible(pack,context),true)
    assert.equal(compatible(pack,{...context,index:index+1}),false)
    assert.equal(compatible(pack,{...context,domain:'different'}),false)
    assert.equal(compatible(pack,{...context,champion:{...context.champion,stage:1}}),false)
    assert.equal(compatible(pack,{...context,weights:{...weights,intent:[]}}),false)
    const previous=arm==='staged'?null:seat
    const ref=packed(join(dir,'games',[i,previous??'all',arm].join('-')+'.json.gz'))
    assert.equal(ref.link,scores.find(t=>t.i===i&&t.seat===previous&&t.arm===arm).link)
    assert.equal(ref.link,digest([ref.request,ref.one,ref.receipt]))
    const current=game(M,weights,map,seat,(engine,ctx)=>player(engine,pack,context,ctx.notify))
    check(M,map,current,seat)
    const a=current.data,b=ref.one.data
    assert.equal(a.hash,b.hash)
    assert.equal(a.combat,b.combat)
    assert.deepEqual(a.trace,b.trace)
    assert.deepEqual(a.result,b.result)
    assert.deepEqual(current.orders,ref.one.orders)
    matches.push({arm,prior:ref.link,hash:a.hash,instructions:a.trace.length,repairs:a.repairs.length})
  }
  const data={key,index,i,seat,source,revision:version([import.meta.url]),matches}
  const receipt=digest(data)
  write(join(home,'probe',receipt),'result',data,verify)
  return {receipt,matches}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string',default:'43'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(probe({...v,index:Number(v.index)})))
}
