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
import {trio as handoff} from './mistvale-evolution-inlet-tandem-trio-launch.mjs'

const revision=version([...sources('mistvale-evolution-inlet-tandem-trio-legacy.mjs')])
const source='9fec9abd31fd50a62bdac85d02203c3a8556dd21c2af130c78a284259b0a927f',root=join(home,'../inlet-tandem-trio')
export function legacy(verify=false){
  const origin=join(root,source),basePlan=get(origin,'plan'),raw=get(origin,'rows')
  const candidates=raw.filter(r=>r.result.win)
  assert.deepEqual([digest(basePlan),basePlan.opponent,digest(raw),candidates.map(t=>t.arm)],
    [source,opponent,'14df238641212cce256317fcbce11b276f47027a77631d17232884b75b7bcce6',['thrust','assault']])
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
    const summary={key,parent:source,hash:digest(rows),n:rows.length,commands:rows.reduce((n,t)=>n+t.result.actions,0),
      identical:rows.every(t=>t.identical),wins:rows.filter(t=>t.result.win).map(t=>t.arm)}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
    return {dir,key,rows,summary}
  }finally{mask.close();release()}
}
if(import.meta.main)legacy(process.argv.includes('--verify'))
