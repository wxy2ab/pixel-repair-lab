// Test the bottleneck revealed by the first patience panel. Spending
// thresholds and one local skirmish can otherwise cancel the entire plan.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {source as prior,targets} from './mistvale-evolution-inlet-ground-patience-play.mjs'
import {inspect,controller} from './mistvale-evolution-inlet-ground-trio-policy.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'

const eq=assert.deepEqual
export function menu(strict){
  const q={start:strict?7:5,until:strict?14:12,alarm:8,radius:3,buffer:strict?25:8}
  return ['ranged','defend'].flatMap(role=>[4,7].map(leash=>({...q,role,leash})))
}
// Use actual remaining movement for supply and strike choices. A lone
// contact near the keep does not authorize a deep advance for every unit.
export function stay(x,q){
  return x.round<q.until&&x.threats<=2&&x.nearest<=q.alarm
}
export function controllerLocal(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    const local=live=>{
      const b=situation(P,live),turn=base(live)
      if(!b||live.round<q.start||!stay(inspect(P,b),q))return turn
      return {next(v=live){
        const a=turn.next(v)
        if(a?.kind!=='move'||P.distance(b.lord,a)<=q.leash)return a
        const here=situation(P,v)
        if(!here||here.foes.length>2)return a
        record({stage:'screen',round:v.round,skipped:a,leash:q.leash,foes:here.foes.length})
        return {kind:'end'}
      }}
    }
    return controller(q)(M,ctx,local,record)
  }
}
export function source(i){
  const old=prior(i),arms=menu(old.plan.map.cell.split('/')[2]==='strict')
  const plan={...old.plan,arms,revision:version([...sources('mistvale-evolution-inlet-ground-patience-local.mjs')])}
  return {plan,base:old.base,out:join(old.out,'..',digest(plan))}
}
export function run(mode,limit,i){
  const {plan,out,base}=source(i),key=digest(plan),{map,seat,arms}=plan,verify=mode==='--verify'
  assert.ok(['--run','--verify'].includes(mode)&&Number.isInteger(limit)&&limit>=1&&limit<=arms.length)
  save(out,'plan',plan,verify)
  console.log(out)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),seen=new Set(plan.hashes),rows=[]
  try{
    for(const [n,q] of arms.slice(0,limit).entries()){
      const arm='patience-'+n,driver=(...args)=>commit(...args,controllerLocal(q))
      const play=(check,again)=>runOne(M,mask,map,seat,arm,out,key,driver,check,again)
      const {one,link,receipt}=play(verify,verify),{data,orders}=one
      eq([data.combat,data.repairs,receipt.repairs],[base.combat,[],0])
      verifyTrace(data)
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const y=terminal(data,seat),diff=difference(data.trace,base.trace),novel=!seen.has(y.hash)
      if(diff)eq(diff.now[0],seat)
      if(y.win&&!verify)eq(play(true,true).link,link)
      const row={arm,q,y,link,novel,diff,outAt:data.result.outAt,winner:data.result.winner,
        orders:orders[seat].length,screen:one.observations.filter(t=>t.value.stage==='screen').map(t=>t.value.round),
        paid:orders[seat].filter(e=>e.stage==='command/reserve'&&e.action.kind==='recruit').length,
        switchAt:one.observations.find(t=>t.value.decision&&t.value.decision!=='gather')?.value??null,
        reservations:one.observations.filter(t=>t.value.stage==='reservation').length,
        recomputed:y.win}
      save(out,arm,row,verify)
      rows.push(row)
      seen.add(y.hash)
      save(out,'sealed-'+rows.length,{key,rows},verify)
      console.log(JSON.stringify({i,arm,y,novel,out:row.outAt,paid:row.paid,screen:row.screen,trigger:row.switchAt?.decision,r:row.switchAt?.x.round,blocked:row.reservations}))
    }
    return rows
  }finally{mask.close();undo()}
}
if(import.meta.main)for(const i of targets)run(process.argv[2],Number(process.argv[3]),i)
