// Signed-zero regression. Compare the original and independently rerun
// generations by content. Never migrate a stale receipt into the new run.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as current} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {root as student} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {opportunities} from './mistvale-evolution-inlet-ladder-source.mjs'
import {verifyTeam} from './mistvale-evolution-inlet-ladder-play.mjs'
const original=join(home,'ladder-loop','4033ded55a262b0de9501bc099704c29fbe71a7e0263fd281355190e5084d016')
const revision=version([...sources('mistvale-evolution-inlet-ladder-recovery.mjs')])
const eq=assert.deepEqual
export function regression(){
  const dir=join(original,'map-5'),ticket=get(dir,'ticket'),{m}=ticket
  const raw=join(student,'map-5'),ref=verified(raw,digest(get(raw,'ticket')),m,null,'base')
  const one=verified(dir,digest(ticket),m,1,'handoff-0').one
  eq([m.i,one.data.repairs],[468005,[]])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const event=opportunities(M,mask,m,1,ref.one.data,Infinity)[0]
    eq([event.round,event.offset],[22,1361])
    assert.ok(event.options.some(t=>Object.is(t.damage,-0)))
    verifyTeam(ref.one.data,one,1,event,'handoff',0)
    const invalid=structuredClone(event)
    invalid.options[0].damage+=.00001
    assert.throws(()=>verifyTeam(ref.one.data,one,1,invalid,'handoff',0))
    return {map:m.i,seat:1,offset:event.offset,hash:one.data.hash}
  }finally{mask.close();undo()}
}
function proof(dir,j){
  const d=join(dir,'map-'+j),seal=get(dir,'closed-'+j)
  const ticket=get(d,'ticket'),rows=get(d,'rows'),model=get(d,'model')
  eq([seal.j,seal.ticket,seal.rows,seal.model,seal.labels],[j,digest(ticket),digest(rows),digest(model),digest(get(d,'labels'))])
  const trace=[]
  for(const r of rows)for(const t of r.trials){
    const q=verified(d,seal.ticket,ticket.m,r.seat,t.arm)
    eq([q.link,q.one.data.hash,q.one.data.repairs],[t.link,t.y.hash,[]])
    trace.push(digest(q.one))
  }
  return {map:ticket.m.i,source:seal.source,model:seal.model,labels:seal.labels,diag:seal.diag,trace}
}
export function compare(n){
  assert.ok(Number.isInteger(n)&&n>=1&&n<=5)
  const maps=[]
  for(let j=0;j<n;j++){
    const prior=proof(original,j),now=proof(current,j)
    eq(prior,now)
    maps.push(now)
  }
  return {n,revision,maps,traces:maps.flatMap(t=>t.trace).length}
}
if(import.meta.main){
  const r=regression()
  console.log(JSON.stringify(r))
  if(process.argv[2]!=='--case'){
    const q=compare(Number(process.argv[3]??5))
    save(join(home,'ladder-recovery',revision),'proof-'+q.n,{...q,regression:r},process.argv[2]==='--verify')
    console.log(revision,q.n,q.traces)
  }
}
