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
import {options,sweep} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'

// Probe two sizes of raiding party on the same failed foggy opening.
// Keep the initial economic decisions unless the rally is brought forward.
export function menu(){
  return [8,7,9,6].flatMap(go=>[options.torrent,options.needle].map(policy=>({
    ...policy,start:go-1,go,stop:go+3
  })))
}
export function source(i){
  const old=prior(i)
  const {config}=old.plan.map
  assert.ok(config.victory==='eliminate'&&!config.townLimits&&config.fog==='all')
  const plan={...old.plan,arms:menu(),revision:version([...sources('mistvale-evolution-inlet-ground-patience-raid.mjs')])}
  return {plan,base:old.base,out:join(old.out,'..',digest(plan))}
}
const eq=assert.deepEqual
export function run(mode,limit,i){
  const {plan,out,base}=source(i),key=digest(plan),{map,seat,arms}=plan,verify=mode==='--verify'
  assert.ok(['--run','--verify'].includes(mode)&&Number.isInteger(limit)&&limit>=1&&limit<=arms.length)
  save(out,'plan',plan,verify)
  console.log(out)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),seen=new Set(plan.hashes),rows=[]
  try{
    for(const [n,q] of arms.slice(0,limit).entries()){
      const arm='patience-'+n,driver=(...args)=>commit(...args,(...params)=>sweep(...params,q))
      const play=(check,again)=>runOne(M,mask,map,seat,arm,out,key,driver,check,again)
      const {one,link,receipt}=play(verify,verify),{data,orders}=one
      eq([data.combat,data.repairs,receipt.repairs],[base.combat,[],0])
      verifyTrace(data)
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const y=terminal(data,seat),diff=difference(data.trace,base.trace),novel=!seen.has(y.hash)
      if(diff)eq(diff.now[0],seat)
      if(y.win&&!verify)eq(play(true,true).link,link)
      const row={arm,q,y,link,novel,diff,outAt:data.result.outAt,winner:data.result.winner,
        orders:orders[seat].length,aim:one.observations.filter(e=>e.value.stage==='aim').length,switchAt:null,
        reservations:one.observations.filter(t=>t.value.stage==='reservation').length,
        recomputed:y.win}
      save(out,arm,row,verify)
      rows.push(row)
      seen.add(y.hash)
      save(out,'sealed-'+rows.length,{key,rows},verify)
      console.log(JSON.stringify({i,arm,y,novel,out:row.outAt,aim:row.aim,orders:row.orders,blocked:row.reservations}))
    }
    return rows
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv[2],Number(process.argv[3]),Number(process.argv[4]))
