// Repeat matched resource decisions from the original game. Only losses
// without any solution in the joined SEARCH history enter this queue.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root as retry,queue as prior} from './mistvale-evolution-inlet-outlook-retry.mjs'
import {readSnapshot} from './mistvale-evolution-inlet-outlook-index.mjs'
import {root as confirm} from './mistvale-evolution-inlet-outlook-confirm-index.mjs'
import {load} from './mistvale-evolution-inlet-advance-fit.mjs'
import {driver,openings,recovery,recipe,context,order,learn,quality} from './mistvale-evolution-inlet-advance-procure.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-advance-rescue.mjs')])
export const root=join(home,'advance-rescue',revision)
const archive='2b1a3a031919ba5fee3df548271aed7443ceccaf2e9465a73b16b0b6c28f8fe2'
export function queue(){
  const {records}=readSnapshot(archive),seal=get(confirm,'summary')
  for(let k=1;k<=6;k++){
    const page=get(confirm,'block-'+k)
    eq([page.split,digest(page)],['search',seal.pages[k-1]])
    records.push(...page.records)
  }
  const {result,rows}=load(),jobs=prior(),plan=get(retry,'plan'),end=get(retry,'summary')
  eq([plan.split,plan.opponent,plan.engine,records.length],['search',opponent,environment(),192])
  const targets=[]
  let chain=digest(plan)
  for(const [j,t] of jobs.entries()){
    const {i,seat,map,base}=t,dir=join(retry,'seat-'+(j+1))
    const ticket=get(dir,'plan'),p=get(dir,'done'),same=r=>r.i===i&&r.seat===seat
    eq([ticket.chain,p.key,p.chain,p.i,p.seat],[chain,digest(ticket),chain,i,seat])
    chain=digest(p)
    const old=records.find(same),wave=rows.find(same)
    const ys=old.traces.concat(p.attempts.map(a=>a.y))
    if(wave)ys.push(wave.control.y,wave.together.y,wave.sprint.y)
    if(ys.some(y=>y.win))continue
    const known=[...new Set(ys.map(y=>y.hash))].sort()
    assert.ok(known.includes(base.hash))
    targets.push({...t,known,group:context(base)})
  }
  eq([chain,end.chain,targets.length],['2e37ae14024936d1df5b8ff355589af304d06911c46debeff438cec8d6f1281a',chain,52])
  // Fast leader losses first, then exhaustion cases. Preserve source
  // ordering within a group to avoid outcome-dependent arm selection.
  const groups=['raid','contact','attrition']
  targets.sort((a,b)=>groups.indexOf(a.group)-groups.indexOf(b.group))
  const spec={revision,split:'search',usage:'offline-only',archive,second:digest(seal),retry:chain,
    wave:digest(result),opponent,engine:environment(),openings,recovery,
    jobs:targets.map(({i,seat,known,group})=>({i,seat,known:[...known],group}))}
  return {spec,targets}
}
function play(M,mask,t,folder,key,arm,ref,verify,closed){
  const {seat,map}=t,q=recipe(arm)
  const call=(check,again)=>runOne(M,mask,map,seat,arm,folder,key,driver(arm),check,again)
  const {one,link,receipt}=call(verify||closed,verify),{orders,data}=one
  eq([data.combat,receipt.repairs,data.repairs],[ref.one.data.combat,0,[]])
  verifyTrace(data)
  const diff=difference(data.trace,ref.one.data.trace),y=terminal(data,seat)
  if(diff){
    eq(diff.now[0],seat)
    assert.ok(diff.now[1]>=(q.build?1:q.start))
  }
  for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
  if(y.win&&!verify&&!closed)eq(call(true,true).link,link)
  const purchases=orders[seat].filter(t=>['conversion','growth'].includes(t.stage))
    .map(({round,action})=>({round,action}))
  return {arm,y,link,diff,purchases}
}
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=104&&['--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {spec,targets}=queue()
    console.log(root)
    save(root,'plan',spec,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const credit={},solved=new Set(),stats={panels:0,attempts:0,unique:0,wins:0,rescued:0,first:0,two:0,fixed:0}
    let chain=digest(spec)
    for(const stage of [1,2]){
      for(const [j,t] of targets.entries()){
        if(solved.has(j))continue
        if(stats.panels>=limit)return
        const {i,seat,group,map,base,known}=t,folder=join(root,'case-'+(stats.panels+1))
        const done=existsSync(join(folder,'done.json'))
        if(!verify&&!done&&existsSync(join(root,'STOP')))return
        const ref=verified(t.dir,t.key,map,null,'base')
        eq(terminal(ref.one.data,seat),base)
        const menu=order(credit,group,stage)
        const ticket={chain,i,seat,stage,group,menu,origin:ref.link,credit:digest(credit),prior:digest(known)}
        const key=digest(ticket)
        save(folder,'plan',ticket,verify||done)
        const results=menu.map(arm=>play(M,mask,t,folder,key,arm,ref,verify,done))
        for(const a of results)a.novel=!known.includes(a.y.hash)
        for(const a of results){
          stats.attempts++
          if(!known.includes(a.y.hash)){
            known.push(a.y.hash)
            stats.unique++;stats.wins+=+a.y.win
          }
        }
        learn(credit,group,results)
        const m=quality(results,menu),fixed=quality(results,stage===1?openings:recovery)
        stats.first+=m.first;stats.two+=m.two;stats.fixed+=fixed.two
        if(m.all){solved.add(j);stats.rescued++}
        stats.panels++
        const page={chain,key,i,seat,stage,group,results,credit,stats}
        save(folder,'done',page,verify||done)
        chain=digest(page)
        if(!done||verify)console.log(JSON.stringify({i,seat,stage,group,hit:m.all,stats}))
      }
      save(root,'round-'+stage,{stage,chain,stats,credit},verify)
    }
    const unresolved=targets.flatMap((t,j)=>solved.has(j)?[]:[[t.i,t.seat]])
    save(root,'summary',{chain,stats,credit,unresolved},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv[3])
