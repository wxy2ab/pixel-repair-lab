// A deliberately positive intercept exercises the live adapter on the
// same SEARCH board. This is a wiring check, never an evaluation.
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {packed,compress} from './mistvale-evolution-jobs.mjs'
import {root as smoke} from './mistvale-evolution-inlet-ladder-arena-smoke.mjs'
import {runtime,audit,game,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {descriptor} from './mistvale-evolution-inlet-ladder-arena.mjs'
import {player} from './mistvale-evolution-inlet-ladder-policy.mjs'
export const root=join(home,'..','inlet-ladder-arena-probe')
const eq=assert.deepEqual
export function probe(verify=false){
  const p=get(smoke,'plan'),m=p.map,base=packed(join(smoke,'shoal.json.gz'))
  eq([p.split,m.i,m.config.seed<0x80000000,base.key,digest(base)],
    ['search',8278,true,digest(p),get(smoke,'verified').rows[0].link])
  const d=descriptor({model:{live:[0.1,...Array(32).fill(0)],margin:0.04,team:null,threshold:0.04}})
  const seat=0,plan={split:'search',baseline:digest(base),seat,source:d.source,model:d.model}
  const key=digest(plan),dir=join(root,key),file=join(dir,'probe.json.gz')
  const rt=runtime()
  try{
    audit(rt,m,base.one)
    save(dir,'plan',plan,verify)
    if(!verify&&!existsSync(file)){
      const one=game(rt,m,seat,player,d.model)
      audit(rt,m,one,seat)
      compress(file,{key,one})
    }
    const item=packed(file),{one}=item
    eq(item.key,key)
    const receipt=audit(rt,m,one,seat)
    const offset=divergence(base.one.data,one.data,seat)
    const e=one.orders[seat].find(t=>t.stage==='command/watchtower')
    eq([offset,e.offset,e.round],[310,310,9])
    eq(one.data.trace.slice(0,offset),base.one.data.trace.slice(0,offset))
    const prior=base.one.data.trace[offset][2]
    eq([prior.kind,e.action.kind],['attack','attack'])
    const proof={key,split:'search',i:m.i,seat,offset,round:e.round,prior,action:e.action,
      receipt,link:digest(item)}
    save(dir,'verified',proof,verify)
    return proof
  }finally{rt.close()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--search','--verify'].includes(process.argv[2]))
  console.log(JSON.stringify(probe(process.argv[2]==='--verify')))
}
