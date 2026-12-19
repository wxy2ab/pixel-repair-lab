import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {home,opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {opening,prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {provision as handoff} from './mistvale-evolution-inlet-tandem-stock-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-tandem-stock-wins.mjs')])
const source='5d6c88135ae9fac9be2d6192f842e7633ad4b27362d959230be418c12a99bb75',root=join(home,'../inlet-tandem-stock')
export function legacy(verify=false){
  const origin=join(root,source),basePlan=get(origin,'plan'),raw=get(origin,'rows')
  const candidates=[...Map.groupBy(raw.filter(r=>r.result.win),r=>r.result.hash).values()].map(group=>group[0])
  assert.ok(candidates.every(t=>t.legacyIdentical))
  assert.deepEqual([digest(basePlan),basePlan.opponent,digest(raw),candidates.map(t=>t.arm)],
    [source,opponent,'318e6d9f98161605c8e5dd63103291b0d5219daaaaaecfada8e196a1bb174713',['stock','stock-mount','stock-command','stock-both','cache-escort','fast','fast-mount','fast-command','fast-both']])
  const {map,seat,combat,entry,cut}=basePlan
  const riskDir=join(home,'../cairn/fit',basePlan.risk),risk=get(riskDir,'model')
  assert.equal(digest(risk),get(riskDir,'summary').model)
  const plan={revision,parent:source,map,seat,combat,entry,cut,prefix:basePlan.prefix,split:'search',
    sight:'observer',opponent,risk:basePlan.risk,candidates:candidates.map(({arm,q,link})=>({arm,q,link}))}
  const key=digest(plan),dir=join(root,key),closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir),M=native()
  installKnownForts(M)
  const mask=observer(M)
  try{
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,dir}))
    const rows=candidates.map(({arm,q,link:prior})=>{
      const ref=verified(origin,source,map,seat,arm)
      assert.equal(ref.link,prior)
      assert.deepEqual(terminal(ref.one.data,seat),candidates.find(r=>r.arm===arm).result)
      const drive=(P,ctx,base,note)=>handoff(P,ctx,base,sink=>opening(P,sink,base,note,risk,entry),q)
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,closed,closed)
      const d=one.data,result=terminal(d,seat),compared=prefix(ref.one.data.trace,d.trace)
      assert.deepEqual([d.repairs,d.combat,receipt.hash,receipt.n,digest(d.trace.slice(0,cut)),result.win],
        [[],combat,result.hash,result.actions,plan.prefix,true])
      const sameTrace=digest(d.trace)===digest(ref.one.data.trace),identical=digest(one)===digest(ref.one)
      assert.deepEqual([sameTrace,identical,compared],[true,true,d.trace.length])
      console.log(JSON.stringify({arm,result,compared,sameTrace,identical}))
      return {i:map.i,index:map.index,seat,key,arm,q,prior,link,result,cut,compared,sameTrace,identical,
        full:digest(one),reference:digest(ref.one),file:key+'/games/'+[map.i,seat,arm].join('-')+'.json.gz'}
    })
    assert.equal(new Set(rows.map(t=>t.result.hash)).size,rows.length)
    assert.equal(rows.length,9)
    assert.ok(rows.every(t=>t.result.win&&t.identical&&t.sameTrace))
    const summary={key,parent:source,hash:digest(rows),n:rows.length,commands:rows.reduce((n,t)=>n+t.result.actions,0),
      identical:rows.every(t=>t.identical),wins:rows.filter(t=>t.result.win).map(t=>t.arm)}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
    return {dir,key,rows,summary}
  }finally{mask.close();release()}
}
if(import.meta.main)legacy(process.argv.includes('--verify'))
