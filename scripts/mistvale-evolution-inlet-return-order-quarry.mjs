// One extra intervention after the R6 exchange. Keep earlier trades, even
// when a proposed quarry could have benefited from a different purchase.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {ledger} from './mistvale-evolution-inlet-return-fork.mjs'
import {order} from './mistvale-evolution-inlet-return-order-policy.mjs'

export function linked(M,ctx,base,record){
  let ready=false,attempted=false,notice
  const start=order(M,{...ctx,notify:e=>{notice=e}},base,t=>{
    if(t.stage==='exchange')ready=t.changed&&t.action.type==='hall'
    record(t)
  },'caravan')
  return live=>{
    const turn=start(live)
    return {next(v=live){
      notice=null
      const prior=turn.next(v)
      if(ready&&!attempted&&v.round===7&&prior?.kind==='economy'&&
        ['build','upgrade','capital'].includes(prior.op)){
        attempted=true
        const s=M.v4Visible(v),E=M.economy,action={kind:'economy',op:'build',type:'quarry'}
        const cost=E.quote(s,prior)?.cost??null,alternative=E.quote(s,action)?.cost??null
        const changed=!!cost&&!!alternative&&prior.type!=='quarry'
        record({stage:'quarry',round:7,prior,action,cost,alternative,changed})
        if(changed){
          ctx.notify({stage:'quarry',round:7,action})
          return action
        }
      }
      if(notice)ctx.notify(notice)
      return prior
    }}
  }
}

const parent='8d4ba0cba613761c33b174954c443013d9b7157de3b49de379a0aa707afa3094'
const src=join(home,'../inlet-return-order',parent)
const revision=version([...sources('mistvale-evolution-inlet-return-order-quarry.mjs')])
const tag='return-order-quarry/'+revision,url=new URL(import.meta.url)
function setup(){
  const p=get(src,'plan'),rows=get(src,'rows'),stamp=get(src,'summary')
  assert.deepEqual([digest(p),digest(rows),p.split,p.opponent,p.engine,p.observer],
    [parent,stamp.hash,'search',opponent,environment(),'protectedView'])
  const tasks=rows.flatMap((t,j)=>t.arm==='caravan'?[{...p.tasks[j],before:t}]:[])
  validate(tasks.map(t=>t.map),'search')
  assert.deepEqual(tasks.map(t=>[t.map.i,t.seat]),[[6626,0],[6772,1]])
  const plan={revision,split:'search',engine:p.engine,opponent,observer:p.observer,parent,hash:stamp.hash,
    useForWinRate:false,tasks,rule:'R6 hall instead of citadel, then R7 quarry if legal at first building order only.'}
  const key=digest(plan),dir=join(home,'../inlet-return-order-quarry',key)
  return {key,plan,dir}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let plan
  await batch(url,tag,null,({dir,key,j,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.split],[key,revision,'search'])
    }
    const {map,seat,combat,before,old,win}=plan.tasks[j]
    const ref=verified(src,parent,map,seat,'caravan'),pre=ref.one.data
    assert.deepEqual([ref.link,ref.receipt.hash,terminal(pre,seat),pre.combat],
      [before.link,before.result.hash,before.result,combat])
    const {one,link,receipt}=runOne(M,mask,map,seat,'quarry',dir,key,linked,verify,false)
    const d=one.data
    assert.deepEqual([d.combat,d.repairs,receipt.hash,receipt.n],[combat,[],d.hash,d.trace.length])
    for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
    assert.deepEqual(one.observations.find(t=>t.value.stage==='exchange'),{offset:before.offset,value:before.exchange})
    const exchanges=one.observations.filter(t=>t.value.stage==='quarry'),test=exchanges[0]??null
    assert.ok(exchanges.length<=1)
    if(test?.value.changed){
      const {offset,value}=test
      assert.deepEqual(d.trace.slice(0,offset),pre.trace.slice(0,offset))
      assert.deepEqual(pre.trace[offset],[seat,7,value.prior])
      assert.deepEqual(d.trace[offset],[seat,7,value.action])
    }else assert.deepEqual(d.trace,pre.trace)
    const later=d.trace.findIndex((t,n)=>n>test?.offset&&!isDeepStrictEqual(t,pre.trace[n]))
    const seven=trace=>trace.filter(([k,r])=>k===seat&&r===7).map(t=>t[2])
    const prev=seven(pre.trace),next=seven(d.trace),bonds=a=>a.filter(t=>t.kind==='bond')
    return {i:map.i,index:map.index,seat,arm:'quarry',key,link,result:terminal(d,seat),
      out:d.result.outAt[seat],remaining:d.result.survivors[seat],original:old.caravan.result,
      equalEarly:win.result.hash===d.hash,previous:before.result,priorOut:before.out,test,prev,next,
      sameBonds:isDeepStrictEqual(bonds(prev),bonds(next)),window:ledger(d.trace,seat),
      nextDifference:later<0?null:{offset:later,prior:pre.trace[later]??null,after:d.trace[later]}}
  })
}
if(import.meta.main&&isMainThread){
  const {dir,key,plan}=setup()
  const verify=process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,tasks:plan.tasks.length}))
    const rows=await batch(url,tag,plan.tasks.map((_,j)=>({key,dir,j,verify})),null,2)
    const cases=rows.map(t=>({i:t.i,seat:t.seat,changed:t.test?.value.changed??false,offset:t.test?.offset??null,
      bond:t.sameBonds,won:t.result.win,timeout:t.result.timeout,rounds:t.result.rounds,
      out:t.out,priorOut:t.priorOut,remaining:t.remaining,equalEarly:t.equalEarly}))
    const summary={key,hash:digest(rows),useForWinRate:false,cases,
      commands:rows.reduce((n,t)=>n+t.result.actions,0),repairs:0}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
