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
export function run(verify=false){
  const seat=1,{map,trial}=baseline(1,'base',seat),guild=baseline(1,'guild',seat).trial
  const plan={revision:version([...sources('mistvale-evolution-inlet-sanctum-outer.mjs')]),map,seat,split:'search',engine:environment(),opponent,methods,base:trial.link,guild:guild.link}
  const key=digest(plan),dir=join(home,'../inlet-sanctum-outer',key)
  write(dir,'plan',plan,verify)
  console.log(key)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    for(const [entry,role] of [[trial,null],[guild,seat]])assert.deepEqual(check(M,map,entry.one,role),entry.receipt)
    for(const [arm,q]of Object.entries(methods)){
      const drive=(...args)=>intercept(...args,q)
      const row=assess(M,mask,dir,key,q.guild?guild:trial,map,seat,arm,drive,verify)
      rows.push(row)
      write(dir,arm,row,verify)
    }
    const summary={key,hash:digest(rows),n:rows.length,unique:new Set(rows.map(t=>t.result.hash)).size,
      wins:rows.filter(t=>t.result.win).length,commands:rows.reduce((n,t)=>n+t.result.actions,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
