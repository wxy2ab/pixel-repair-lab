import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'

import {baseline} from './mistvale-evolution-inlet-sanctum-origin.mjs'
import {intercept,methods} from './mistvale-evolution-inlet-sanctum-outer-policy.mjs'
import {assess} from './mistvale-evolution-inlet-sanctum-run.mjs'
import {intervene} from './mistvale-evolution-inlet-exchange.mjs'

export function run(verify=false){
  const seat=1,{map,trial}=baseline(1,'base',seat)
  const outer='9f1d36126816f1636f0ead2ee78f6d84985b619cab1f33b3e629102e7cc6dc14',before=join(home,'../inlet-sanctum-outer',outer),obj=get(before,'plan')
  assert.deepEqual([digest(obj),obj.seat,obj.map,obj.split,obj.opponent,obj.engine],[outer,seat,map,'search',opponent,environment()])
  const original=verified(before,outer,map,seat,'corridor')
  const plan={revision:version([...sources('mistvale-evolution-inlet-sanctum-exchange.mjs')]),map,seat,split:'search',engine:environment(),opponent,base:trial.link,prior:original.link,outer,modes:['force','pair']}
  const key=digest(plan),dir=join(home,'../inlet-sanctum-exchange',key)
  write(dir,'plan',plan,verify)
  console.log(key)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    assert.deepEqual(check(M,map,original.one,seat),original.receipt)
    for(const mode of plan.modes){
      const drive=(M,ctx,base,record)=>intervene(M,ctx,sink=>intercept(M,sink,base,record,methods.corridor),{shots:1,mode})
      const row=assess(M,mask,dir,key,original,map,seat,mode,drive,verify)
      const fresh=verified(dir,key,map,seat,mode)
      row.exchange=fresh.one.orders[seat].filter(t=>t.stage==='command/exchange')
      if(row.changed){
        assert.equal(row.exchange[0].offset,row.common)
        const old=original.one.data.trace[row.common]
        assert.equal(old[2].kind,'attack')
        assert.deepEqual(fresh.one.data.trace[row.common+row.exchange.length],old)
      }
      rows.push(row)
      write(dir,mode,row,verify)
      console.log(row.exchange.map(t=>t.action),row.report.own.map(t=>[t.round,t.hp,t.left]))
    }
    const summary={key,hash:digest(rows),n:rows.length,unique:new Set(rows.map(t=>t.result.hash)).size,
      wins:rows.filter(t=>t.result.win).length,commands:rows.reduce((n,t)=>n+t.result.actions,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
