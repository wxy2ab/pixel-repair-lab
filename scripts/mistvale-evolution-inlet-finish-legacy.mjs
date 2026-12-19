import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {out,opening,prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {finish} from './mistvale-evolution-inlet-finish-policy.mjs'
import {setup} from './mistvale-evolution-inlet-finish-run.mjs'

const revision=version([...sources('mistvale-evolution-inlet-finish-legacy.mjs')])
export function legacy(verify=false){
  const src=setup(),frozen=get(src.dir,'rows'),s=get(src.dir,'summary')
  assert.deepEqual([src.key,digest(frozen),s.hash],['04204ded39f0d2c47062f9b47598e03dea7798b421a3c2657d4ae9041add1150',s.hash,
    '08b758bb05eb8e63689a6c0190be006d52dbe05591bb15b216cd44d896431bf2'])
  const candidates=frozen.filter(r=>r.result.win)
  assert.deepEqual(candidates.map(r=>r.arm),['reserve','relay','pursue'])
  const {map,seat,combat,entry,cut}=src.plan
  const plan={revision,parent:src.key,reference:src.ref.key,map,seat,combat,entry,cut,prefix:src.plan.prefix,
    split:'search',sight:'observer',opponent:src.ref.plan.opponent,
    candidates:candidates.map(({arm,q,link})=>({arm,q,link}))}
  const key=digest(plan),dir=join(out,key),closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir),M=native()
  installKnownForts(M)
  const mask=observer(M)
  try{
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,dir}))
    const rows=candidates.map(({arm,q,link:prior})=>{
      const ref=verified(src.dir,src.key,map,seat,arm)
      assert.equal(ref.link,prior)
      const drive=(P,ctx,base,note)=>finish(P,ctx,base,sink=>opening(P,sink,base,note,src.risk,entry),q)
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,closed,closed)
      const d=one.data,result=terminal(d,seat),compared=prefix(ref.one.data.trace,d.trace)
      assert.deepEqual([d.repairs,d.combat,receipt.hash,receipt.n,digest(d.trace.slice(0,cut))],
        [[],combat,result.hash,result.actions,plan.prefix])
      const sameTrace=digest(d.trace)===digest(ref.one.data.trace),identical=digest(one)===digest(ref.one)
      console.log(JSON.stringify({arm,result,compared,sameTrace,identical}))
      return {i:map.i,index:map.index,seat,key,arm,q,prior,link,result,cut,compared,sameTrace,identical,
        full:digest(one),reference:digest(ref.one),file:key+'/games/'+[map.i,seat,arm].join('-')+'.json.gz'}
    })
    const summary={key,parent:src.key,hash:digest(rows),n:rows.length,commands:rows.reduce((n,t)=>n+t.result.actions,0),
      identical:rows.every(t=>t.identical),wins:rows.filter(t=>t.result.win).map(t=>t.arm)}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
    return {dir,key,rows,summary}
  }finally{mask.close();release()}
}
if(import.meta.main)legacy(process.argv.includes('--verify'))
