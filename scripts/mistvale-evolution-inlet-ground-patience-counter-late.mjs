// SEARCH follow-up to the zero-radius picket. If a visible leader is
// severely wounded, try to finish the attack before it can recover.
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
import {source as prior} from './mistvale-evolution-inlet-ground-patience-play.mjs'
import {inspect} from './mistvale-evolution-inlet-ground-trio-policy.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'


import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {counter} from './mistvale-evolution-inlet-ground-patience-counter.mjs'
const eq=assert.deepEqual
const targets=[432575]
export function menu(){
  const q={kind:'picket',start:5,until:10,radius:0}
  return [{...q,launch:14,size:4},{...q,launch:13,size:6},{...q,launch:16,size:3,guard:true}]
}
export function late(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),old=counter(q)(M,ctx,base,record)
    const wing=wings(M,ctx,base,{start:q.launch,fire:q.launch,axis:0,size:q.size,wind:true,guard:!!q.guard})
    let active=0
    return view=>{
      if(view.round<q.launch)return old(view)
      const b=situation(P,view)
      if(!active&&b&&b.foes.some(t=>t.u.type==='leader'&&(t.u.hp<=24||q.guard))){
        active=view.round
        record({stage:'pursuit',decision:'finish',x:inspect(P,b)})
      }
      return active&&view.round<=active+1?wing(view):old(view)
    }
  }
}
export function source(i){
  const old=prior(i),arms=menu(i)
  const plan={...old.plan,arms,revision:version([...sources('mistvale-evolution-inlet-ground-patience-counter-late.mjs')])}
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
      const arm='patience-'+n,driver=(...args)=>commit(...args,late(q))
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
if(import.meta.main){
  const [mode,n,id]=process.argv.slice(2)
  if(id)assert.ok(targets.includes(+id))
  for(const i of id?[+id]:targets)run(mode,+n,i)
}
