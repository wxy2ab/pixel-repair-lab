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
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {team} from './mistvale-evolution-inlet-ground-intercept-team.mjs'

const prior='b2e64f19ac74ba4921497ad8812e3d0d660fe2e29220db58a87046ced6780079'
const eq=assert.deepEqual
export const arms=[
  {until:3,radius:3,hire:'defend',team:true},
  {until:5,radius:0,team:true},
  {until:2,radius:0,team:true},
  {until:5,radius:3,hire:'defend',team:true},
  {until:3,radius:3,hire:'defend',team:false},
  {until:5,radius:0,team:false},
  {until:6,radius:2,team:true},
  {until:4,radius:0,team:true}
]
export function source(){
  const dir=join(home,'../inlet-ground-index',prior),p=get(dir,'plan'),rows=get(dir,'records')
  eq([digest(p),p.split,p.records],[prior,'search',digest(rows)])
  const r=rows.find(t=>t.i===432545),{map,seat}=r
  validate([map],'search')
  eq([seat,map.seat,map.players,map.config.victory,r.frontier,r.attempts.length],[0,0,4,'leaders',[],9])
  const ref=get(join(home,'ground-play',p.proof.revisions.play),'plan')
  eq([digest(ref),ref.split,ref.opponent,ref.engine],[p.proof.plans.play,'search',opponent,environment()])
  const base=read(r,r.attempts.find(t=>t.arm==='base')).data
  const revision=version([...sources('mistvale-evolution-inlet-ground-quartet-play.mjs')])
  const plan={revision,split:'search',prior,map,seat,opponent,engine:environment(),arms,combat:base.combat,
    hashes:r.traces.map(t=>t.hash)}
  return {plan,base,out:join(home,'../inlet-ground-quartet',digest(plan))}
}
export function run(mode,limit){
  assert.ok(['--run','--verify'].includes(mode)&&Number.isInteger(limit)&&limit>=1&&limit<=arms.length)
  const {plan,out,base}=source(),key=digest(plan),{map,seat}=plan,verify=mode==='--verify'
  save(out,'plan',plan,verify)
  console.log(out)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),seen=new Set(plan.hashes),rows=[]
  try{
    for(const [n,q] of arms.slice(0,limit).entries()){
      const arm='quartet-'+n,driver=(q.team?team:hold)(q)
      const play=(check,again)=>runOne(M,mask,map,seat,arm,out,key,driver,check,again)
      const {one,link,receipt}=play(verify,false),{data,orders}=one
      eq([data.combat,data.repairs,receipt.repairs],[base.combat,[],0])
      verifyTrace(data)
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const y=terminal(data,seat),diff=difference(data.trace,base.trace),novel=!seen.has(y.hash)
      if(diff)eq(diff.now[0],seat)
      if(y.win)eq(play(true,true).link,link)
      const row={arm,q,y,link,novel,diff,outAt:data.result.outAt,winner:data.result.winner,
        orders:orders[seat].length,intercept:orders[seat].find(e=>e.stage==='command/intercept')?.round??null,
        recomputed:y.win}
      save(out,arm,row,verify)
      rows.push(row)
      seen.add(y.hash)
      save(out,'sealed-'+rows.length,{key,rows},verify)
      console.log(JSON.stringify(row))
    }
    return rows
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv[2],Number(process.argv[3]))
