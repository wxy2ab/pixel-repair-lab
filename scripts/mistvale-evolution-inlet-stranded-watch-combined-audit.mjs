// A single targeted SEARCH experiment. No map features, command offset,
// prior actions or archived outcomes enter the active controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {audit} from './mistvale-evolution-inlet-stranded-replay.mjs'
import {watch} from './mistvale-evolution-inlet-stranded-watch-combined-policy.mjs'

const source=join(home,'gap','3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02')
function prepare(j,seat){
  const stamp=get(source,'map-'+j),folder=join(source,String(stamp.i)),plan=get(folder,'plan'),{map}=plan
  assert.deepEqual([plan.split,digest(plan),digest(get(folder,'rows')),map.i,map.config.victory,map.config.fog],
    ['search',stamp.key,stamp.hash,stamp.i,'leaders','partial'])
  validate([map],'search')
  const entry=verified(folder,stamp.key,map,null,'base')
  assert.equal(entry.link,get(folder,'rows')[seat].links.base)
  return {j,map,seat,link:entry.link,entry}
}
function collect(M,map,seat,arm,base,trial){
  const {one,receipt,link}=trial,d=one.data,old=base.one.data
  const common=prefix(old.trace,d.trace),orders=one.orders[seat]
  assert.deepEqual([receipt.hash,receipt.n,receipt.repairs,d.repairs,d.combat],[d.hash,d.trace.length,0,[],old.combat])
  const compared=orders[0]?.offset??common
  if(!orders.length)assert.deepEqual(old.trace,d.trace)
  else{
    assert.ok(common<=compared)
    assert.equal(old.trace[common][0],seat)
    for(const t of orders){
      assert.deepEqual(d.trace[t.offset],[seat,t.round,t.action])
      assert.ok(['order','move','recruit','economy'].includes(t.action.kind))
      if(t.why==='ward')assert.equal(t.action.order,'ward')
    }
  }
  const details=audit(map,seat,d)
  const {hits,shots,dead,out,kills}=details
  const result=terminal(d,seat),start=terminal(old,seat)
  const info={i:map.i,seat,arm,prior:base.link,link,result,receipt,common,changed:d.hash!==old.hash,original:start,
    before:old.result.outAt[seat],out,dead,hits,shots,kills,orders,alerts:one.observations,
    refills:[],frames:details.frames.map(f=>({round:f.r,start:f.lord,end:f.end?.lord??null}))}
  for(const [i,[actor,r,a]]of d.trace.entries()){
    if(actor===seat||r>(out??d.result.rounds))continue
    if(a.kind==='use'&&['tailwind','elixir'].includes(a.item))
      info.refills.push({offset:i,actor,r,item:a.item})
  }
  console.log(JSON.stringify([map.i,seat,arm,common,orders.map(t=>[t.round,t.why]),info.before,out,result.win,result.rounds,shots.map(t=>[t.r,t.left]),hits.map(t=>[t.r,t.left])]))
  return info
}
export function run(verify=false){
  const tasks=[[9,1],[10,1],[12,2],[12,3],[9,0]].map(t=>prepare(...t))
  const methods=['both','enclose']
  const spec={revision:version([...sources('mistvale-evolution-inlet-stranded-watch-combined.mjs')]),split:'search',opponent,engine:environment(),methods,
    sample:tasks.map(({entry,...r})=>r),
    selection:'Target 432006/1. Upon any later survival or victory, compare all three remaining partial-fog leaders losing by round 10 in the original unresolved cohort plus the paired original winner 432006/0.'}
  const key=digest(spec),dir=join(home,'../inlet-stranded-watch',key)
  assert.equal(key,'6033d41ce611d705e319c6cda8894f8ef8b5a6a25abcd9d8213a878091cbcd24')
  const saved=join(dir,'audit')
  write(dir,'plan',spec,true)
  write(saved,'plan',{key,replay:version([...sources('mistvale-evolution-inlet-stranded-watch-combined-audit.mjs')])},verify)
  console.log(key)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    for(const [index,{map,seat,entry}]of tasks.entries()){
      assert.deepEqual(check(M,map,entry.one,null),entry.receipt)
      const before=collect(M,map,seat,'base',entry,entry),pair=[before]
      for(const arm of methods){
        const drive=(...args)=>watch(...args,arm)
        const trial=runOne(M,mask,map,seat,arm,dir,key,drive,true,false)
        pair.push(collect(M,map,seat,arm,entry,trial))
      }
      write(saved,map.i+'-'+seat,pair,verify)
      rows.push(...pair)
      if(!index){
        const gains=pair.slice(1).filter(t=>t.result.win||(t.out??t.result.rounds)>before.out)
        write(saved,'checkpoint',{key,hash:digest(pair),gain:gains.map(t=>t.arm)},verify)
        if(!gains.length)break
      }
    }
    const tally=Object.fromEntries(['base',...methods].map(arm=>{
      const a=rows.filter(t=>t.arm===arm)
      return [arm,{n:a.length,wins:a.filter(t=>t.result.win).length,commands:a.reduce((s,t)=>s+t.result.actions,0),
        changed:a.filter(t=>t.changed).length,saved:a.filter(t=>t.result.win&&!t.original.win).map(t=>[t.i,t.seat]),
        lost:a.filter(t=>!t.result.win&&t.original.win).map(t=>[t.i,t.seat])}]
    }))
    const summary={key,hash:digest(rows),tally}
    write(saved,'rows',rows,verify)
    write(saved,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
