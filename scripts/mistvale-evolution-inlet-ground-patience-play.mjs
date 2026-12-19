import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {read} from './mistvale-evolution-inlet-ground-recheck-play.mjs'
import {controller} from './mistvale-evolution-inlet-ground-trio-policy.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'

const prior='b2e64f19ac74ba4921497ad8812e3d0d660fe2e29220db58a87046ced6780079'
const eq=assert.deepEqual
export function menu(limited){
  const start=limited?8:5,until=limited?19:14
  const standard={start,until,alarm:8,role:'ranged',buffer:limited?32:24}
  return [
    {...standard,radius:3},
    {...standard,radius:0},
    {...standard,radius:3,role:'defend',buffer:18},
    {...standard,radius:0,role:'defend',buffer:18},
    {...standard,radius:3,start:2,alarm:10},
    {...standard,radius:0,start:2,alarm:10},
    {...standard,radius:3,start:3,role:'support',until:until-3},
    {...standard,radius:0,start:3,role:'support',until:until-3}
  ]
}
export const targets=[432557,432575,432581]
export function source(i){
  assert.ok(targets.includes(i))
  const dir=join(home,'../inlet-ground-index',prior),p=get(dir,'plan'),rows=get(dir,'records')
  eq([digest(p),p.split,p.records],[prior,'search',digest(rows)])
  const r=rows.find(t=>t.i===i),{map,seat}=r
  validate([map],'search')
  eq([seat,map.seat,map.players,map.config.victory,r.frontier,r.attempts.length],[2,2,4,'eliminate',[],9])
  const arms=menu(map.cell.split('/')[2]==='strict')
  const ref=get(join(home,'ground-play',p.proof.revisions.play),'plan')
  eq([digest(ref),ref.split,ref.opponent,ref.engine],[p.proof.plans.play,'search',opponent,environment()])
  const base=read(r,r.attempts.find(t=>t.arm==='base')).data
  const revision=version([...sources('mistvale-evolution-inlet-ground-patience-play.mjs')])
  const plan={revision,split:'search',prior,map,seat,opponent,engine:environment(),arms,combat:base.combat,
    hashes:r.traces.map(t=>t.hash)}
  return {plan,base,out:join(home,'../inlet-ground-patience',digest(plan))}
}
export function run(mode,limit,i){
  const {plan,out,base}=source(i),key=digest(plan),{map,seat,arms}=plan,verify=mode==='--verify'
  assert.ok(['--run','--verify'].includes(mode)&&Number.isInteger(limit)&&limit>=1&&limit<=arms.length)
  save(out,'plan',plan,verify)
  console.log(out)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),seen=new Set(plan.hashes),rows=[]
  try{
    for(const [n,q] of arms.slice(0,limit).entries()){
      const arm='patience-'+n,driver=(...args)=>commit(...args,controller(q))
      const play=(check,again)=>runOne(M,mask,map,seat,arm,out,key,driver,check,again)
      const {one,link,receipt}=play(verify,verify),{data,orders}=one
      eq([data.combat,data.repairs,receipt.repairs],[base.combat,[],0])
      verifyTrace(data)
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const y=terminal(data,seat),diff=difference(data.trace,base.trace),novel=!seen.has(y.hash)
      if(diff)eq(diff.now[0],seat)
      if(y.win&&!verify)eq(play(true,true).link,link)
      const row={arm,q,y,link,novel,diff,outAt:data.result.outAt,winner:data.result.winner,
        orders:orders[seat].length,switchAt:one.observations.find(t=>t.value.decision&&t.value.decision!=='gather')?.value??null,
        reservations:one.observations.filter(t=>t.value.stage==='reservation').length,
        recomputed:y.win}
      save(out,arm,row,verify)
      rows.push(row)
      seen.add(y.hash)
      save(out,'sealed-'+rows.length,{key,rows},verify)
      console.log(JSON.stringify({i,arm,y,novel,out:row.outAt,trigger:row.switchAt?.decision,r:row.switchAt?.x.round,blocked:row.reservations}))
    }
    return rows
  }finally{mask.close();undo()}
}
if(import.meta.main)for(const i of targets)run(process.argv[2],Number(process.argv[3]),i)
