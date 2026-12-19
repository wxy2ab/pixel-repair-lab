// Finite, one-process benchmark of sealed training branches only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {environment,root,version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {root as grid} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {branch} from './mistvale-evolution-inlet-fastprefix.mjs'

const home=join(root,'training/mistvale/evolution')
const source='d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66'
const contact='4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7'
const engine=environment()
function training(index,key){
  const dir=join(grid,String(index),key),plan=get(dir,'plan')
  assert.deepEqual([digest(plan),plan.config.split,plan.config.opponent,plan.config.engine],
    [key,'search',opponent,engine])
  return {dir,plan,grid:key}
}
function samples(){
  const dir=join(home,'inlet/polish',source),plan=get(dir,'plan'),key=digest(plan)
  assert.deepEqual([plan.revision,plan.split],[source,'search'])
  const cases=[]
  let chain=key
  for(let n=1;n<=64;n++){
    const visit=get(dir,'visit-'+n)
    assert.equal(visit.chain,chain)
    chain=digest(visit)
    if(![4,5,24,64].includes(n))continue
    const folder=join(dir,'g'+visit.id)
    const {index,i,j,seat,link,group,arm}=plan.jobs[visit.id]
    const stamp=plan.inputs.find(t=>t.index===index),stage=training(index,stamp.grid)
    assert.equal(digest(get(stage.dir,'rows')),stamp.hash)
    const map=stage.plan.maps.find(t=>t.i===i)
    const parent=artifact(stage,j,arm)
    const attempts=visit.labels.map(name=>get(folder,name)),a=attempts[0]
    assert.equal(digest(attempts),visit.hash)
    const expected=verified(folder,key,map,seat,a.label)
    assert.deepEqual([parent.link,a.from,expected.link,a.after],[link,link,a.link,terminal(expected.one.data,seat)])
    cases.push({map,seat,parent,expected,policy:{group,arm,edits:a.edits},
      offset:a.point.offset,action:a.action,seal:chain})
  }
  const series=join(home,'inlet/contact-series',contact),bank=get(series,'plan')
  assert.deepEqual([bank.split,bank.revision],['search',contact])
  chain=digest(bank)
  for(let n=1;n<=10;n++){
    const page=get(series,'map-'+n)
    assert.equal(page.chain,chain)
    chain=digest(page)
    if(n!==10)continue
    const job=bank.jobs[n-1],{map}=job,seat=1,arm='early'
    const folder=join(series,String(map.i)),spec=get(folder,'plan'),rows=get(folder,'rows'),t=rows[seat]
    assert.deepEqual([spec.split,spec.job,digest(spec),digest(rows),map.i,t.alias[arm]],
      ['search',job,page.key,page.hash,7410,undefined])
    const stage=training(map.index,job.source),j=stage.plan.tasks.findIndex(t=>t.i===map.i)
    const parent=artifact(stage,j,'base'),expected=verified(folder,page.key,map,seat,arm)
    assert.deepEqual([parent.link,expected.link],[t.links.base,t.links[arm]])
    cases.unshift({map,seat,parent,expected,policy:{arm:'base',contact:arm},...t.first[arm],seal:chain})
  }
  return cases
}
function timer(){
  const start=performance.now(),cpu=process.cpuUsage()
  return ()=>{
    const {user,system}=process.cpuUsage(cpu)
    return {wall:Math.round(performance.now()-start),cpu:(user+system)/1000}
  }
}
function trial(M,mask,item,fastFirst){
  const {map,seat,policy,parent,expected,offset,action}=item
  const checkParent=timer()
  assert.deepEqual(check(M,map,parent.one,policy.arm==='base'?null:seat),parent.receipt)
  const timing={parent:checkParent()}
  let reference
  for(const fast of [fastFirst,!fastFirst]){
    const clock=timer()
    let prefix
    const {one,proof,stats}=branch(M,mask,map,seat,policy,parent.one.data,offset,
      {fast,audit:true,onCut:()=>{prefix=clock()}})
    const elapsed=clock()
    assert.equal(digest(one),digest(expected.one))
    assert.deepEqual(one.data.trace,expected.one.data.trace)
    assert.deepEqual(one.data.trace.slice(0,offset),parent.one.data.trace.slice(0,offset))
    assert.deepEqual(one.data.trace[offset],[seat,proof.cut.rounds[seat]+1,action])
    if(reference)assert.deepEqual(proof,reference)
    reference=proof
    const verify=timer(),receipt=check(M,map,one,seat),validation=verify()
    assert.deepEqual(receipt,expected.receipt)
    assert.equal(receipt.repairs,0)
    assert.ok(!fast||stats.reused>0)
    timing[fast?'fast':'normal']={prefix,elapsed,validation,...stats}
  }
  const result={i:map.i,seat,players:map.players,arm:policy.contact??policy.arm,fog:map.config.fog,
    actions:expected.one.data.trace.length,offset,link:expected.link,proof:reference,timing}
  console.log(JSON.stringify(result))
  return result
}
export function run(){
  const cases=samples()
  const revision=version([...sources('mistvale-evolution-inlet-fastprefix-bench.mjs')])
  const plan={revision,engine,opponent,source,contact,split:'search',
    cases:cases.map(({map,seat,parent,expected,policy,offset,seal})=>
      ({i:map.i,seat,parent:parent.link,link:expected.link,policy,offset,seal}))}
  const key=digest(plan),dir=join(home,'inlet-fastprefix',key)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    write(dir,'plan',plan)
    console.log(JSON.stringify({key,opponent,cases:plan.cases.map(t=>t.i)}))
    const rows=cases.map((c,i)=>trial(M,mask,c,!!(i%2)))
    const summary={}
    for(const mode of ['normal','fast'])for(const metric of ['wall','cpu']){
      const sum=f=>rows.reduce((n,{timing:t})=>n+f(t[mode],t),0)
      summary[mode+'_'+metric]={prefix:sum(m=>m.prefix[metric]),game:sum(m=>m.elapsed[metric]),
        withBothChecks:sum((m,t)=>t.parent[metric]+m.elapsed[metric]+m.validation[metric])}
    }
    const result={key,rows,summary}
    write(dir,'timing-'+digest(result),result)
    console.log(JSON.stringify(summary))
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL)
  run()
}
