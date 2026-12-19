// Closed loop receipt chain only. Recompute two known SEARCH wins using
// executable transfer drivers. This entry never schedules an unseen map.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {readSnapshot} from './mistvale-evolution-inlet-ground-ledger-index.mjs'
import {strength,next} from './mistvale-evolution-inlet-ground-patience-loop.mjs'
import {driver,parameters,schedule,arms,budget} from './mistvale-evolution-inlet-ground-transfer-policy.mjs'

const eq=assert.deepEqual
const source=join(home,'patience-loop','640f951cb24497357bbf5d7191e742684722ca06b690af6e68b4c7c38cb8a330')
const seal='df49a02bd8f72647c27469b438a0bcb08e54fe1340588b2630aafc8c230e1b9e'
const revision=digest(['policy','verify'].map(n=>readFileSync(new URL('./mistvale-evolution-inlet-ground-transfer-'+n+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'..','inlet-ground-transfer',revision)
export function readLoop(){
  const spec=get(source,'plan'),{map,seat}=spec,history=[],panel=[]
  eq([spec.split,spec.opponent],['search',opponent])
  const old=readSnapshot(spec.anchor).records.find(r=>r.i===map.i&&r.seat===seat)
  eq([old.map,old.frontier],[map,[]])
  const seen=new Set(old.traces.map(t=>t.hash))
  let chain=digest(spec)
  for(let b=1;b<=8;b++){
    const report=get(source,'pair-'+b),{key}=report
    const dir=join(home,'../inlet-ground-patience',key),plan=get(dir,'plan')
    eq([digest(plan),plan.b,plan.split,plan.anchor,plan.revision,plan.chain,plan.opponent,plan.map,plan.seat,plan.arms],
      [key,b,'search',spec.anchor,spec.revision,chain,opponent,map,seat,next(history)])
    const rows=[]
    for(const [j,q] of plan.arms.entries()){
      const arm='patience-'+j,t=get(dir,arm)
      rows.push(t)
      eq(get(dir,'sealed-'+rows.length),{key,rows})
      const {one,receipt,link}=verified(dir,key,map,seat,arm),{orders,data}=one
      verifyTrace(data)
      const y=terminal(data,seat)
      eq([t.arm,t.q,t.link,t.y,t.newPath,t.recomputed,receipt.hash,receipt.n,receipt.repairs,data.combat],
        [arm,q,link,y,!seen.has(y.hash),y.win,y.hash,data.trace.length,0,plan.combat])
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const paid=orders[seat].filter(e=>['hireHero','recruit'].includes(e.action.kind))
      eq(t.purchases,paid.length)
      seen.add(y.hash)
      history.push(t)
      const name=q.program+'-'+q.kind
      if(arms.includes(name)&&digest(parameters(name))===digest(q))
        panel.push({name,b,key,dir,arm,link,q,y,one})
    }
    eq(report,{chain,key,b,labels:rows.map(t=>({q:t.q,y:t.y,newPath:t.newPath,purchases:t.purchases,
      reward:strength(t)})),wins:history.filter(t=>t.newPath&&t.y.win).length})
    chain=digest(report)
  }
  eq([chain,get(source,'through-8')],[seal,{chain:seal,b:8,wins:2}])
  eq(panel.map(t=>t.name).sort(),[...arms].sort())
  eq(panel.filter(t=>t.y.win).map(t=>t.name),schedule().map(t=>t.candidate))
  return {spec,history,panel}
}
export function run(verify){
  const {spec,history,panel}=readLoop(),{map,seat}=spec
  const plan={revision,seal,split:'search',usage:'development-only',spec,budget,schedule:schedule(),history:digest(history)}
  save(root,'plan',plan,verify)
  console.log(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),records=[]
  try{
    for(const {name,b,key,dir,arm,link,q,y,one} of panel){
      if(y.win){
        const full=runOne(M,mask,map,seat,arm,dir,key,driver(name),true,true)
        eq([full.link,digest(full.one)],[link,digest(one)])
      }
      const record={name,b,key,arm,link,q,y,decisions:digest(one),recomputed:y.win}
      save(root,name,record,verify)
      records.push(record)
      console.log(name,y.win,y.rounds,y.losses,y.hash)
    }
    const report={key:digest(plan),attempts:history.length,unique:new Set(history.map(t=>t.y.hash)).size,
      won:history.filter(t=>t.newPath&&t.y.win).length,records}
    save(root,'summary',report,verify)
    return report
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
