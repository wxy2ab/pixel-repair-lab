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

import {shieldnet} from './mistvale-evolution-inlet-shieldnet-garrison-policy.mjs'
import {root,source} from './mistvale-evolution-inlet-grid.mjs'
import {honest} from './mistvale-evolution-inlet-sanctum-refill.mjs'
export function run(verify=false){
  const initial='f7135a077561c9b4da81ffec598918443f084151f7aff575535b0dc43aa8e76a',p=get(join(home,'../inlet-shieldnet-next',initial),'plan')
  assert.deepEqual([digest(p),p.engine,p.opponent,p.split],[initial,environment(),opponent,'search'])
  const t=p.tasks.find(t=>t.i===6944&&t.seat===3)
  const {seat,map,grid,index,ref}=t
  validate([map],'search')
  const b=get(join(root,String(index),grid),'plan')
  assert.equal(digest(b),grid)
  const old=verified(join(t.fromResume?source:root,String(index),ref),ref,map,seat,'prior')
  const plan={revision:version([...sources('mistvale-evolution-inlet-sanctum-repair.mjs')]),split:'search',initial,t,control:old.link,opponent,engine:environment()}
  const key=digest(plan),dir=join(home,'../inlet-sanctum-repair',key)
  write(dir,'plan',plan,verify)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M)
  try{
    assert.deepEqual(check(M,map,old.one,seat),old.receipt)
    const drive=(M,ctx,base,record)=>honest(M,shieldnet(M,ctx,base,record,b.config.player,'keep'),base,record)
    const {one,link,receipt}=runOne(M,mask,map,seat,'repair',dir,key,drive,verify,false)
    const events=one.observations.filter(t=>t.value.stage==='refill-preflight')
    assert.equal(old.one.data.combat,one.data.combat)
    for(const {offset,value:{action,round}}of events)assert.deepEqual(one.data.trace[offset],[seat,round,action])
    const report={key,link,prior:terminal(old.one.data,seat),result:terminal(one.data,seat),receipt,events}
    write(dir,'summary',report,verify)
    console.log(JSON.stringify(report))
  }finally{mask.close();restore()}
}
