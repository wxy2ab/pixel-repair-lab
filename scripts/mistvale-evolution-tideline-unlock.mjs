import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,compress,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'


import {home,runOne} from './mistvale-evolution-tideline-base.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const parent='1d6909d325f7e239ad8388ac909bdbfeb5cb0ee862389115cb34abca705e3aed'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-tideline-unlock.mjs')]),tag='unlock/'+revision

function setup(){
  const d=join(home,'compare',parent),src=get(d,'plan'),rows=get(d,'rows')
  assert.deepEqual([digest(src),get(d,'summary').hash,src.split,src.options],[parent,digest(rows),'search',plans])
  const tasks=rows.filter(({results:r})=>r.base.hash===r.guild.hash&&r.base.hash===r.line.hash).map(t=>{
    const map=src.maps.find(m=>m.i===t.i),{seat}=t
    const {one,link}=verified(join(home,'base',src.ref),src.ref,map,null,'base')
    assert.equal(link,t.links.base)
    const {trace,combat}=one.data
    const cut=trace.findIndex(([k,r])=>k===seat&&r===5)
    assert.ok(cut>0)
    return {seat,map,base:t.results.base,link,combat,cut,prefix:digest(trace.slice(0,cut))}
  })
  assert.equal(tasks.length,22)
  const plan={parent,engine:environment(),revision,tasks,options:plans,split:'search'}
  const key=digest(plan),dir=join(home,'unlock',key)
  return {key,plan,dir}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M),{plan,dir,key}=setup()
  batch(url,tag,null,({j,arm,verify,again})=>{
    const {map,seat,combat,base,cut,prefix}=plan.tasks[j]
    let fifth=false
    const driver=(P,ctx,control,record)=>{
      const turn=release(P,ctx,control,record,plans[arm])
      return v=>{
        if(v.round===5){
          assert.equal(M.recruitCells(v).length,0)
          fifth=true
        }
        return turn(v)
      }
    }
    const fresh=!existsSync(path(dir,map,seat,arm))
    const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,again)
    if(fresh||again)assert.ok(fifth)
    const d=one.data,orders=one.orders[seat]
    assert.deepEqual([d.combat,digest(d.trace.slice(0,cut))],[combat,prefix])
    for(const {offset,round,action} of orders)assert.deepEqual(d.trace[offset],[seat,round,action])
    assert.ok(one.observations.every(t=>t.value.open>0))
    const result=terminal(d,seat)
    return {i:map.i,seat,index:map.index,arm,base,link,result,changed:result.hash!==base.hash,
      cleared:one.observations.length,first:orders[0]?.round??null,
      hires:orders.filter(e=>['recruit','hireHero'].includes(e.action.kind)).length}
  })
}
if(import.meta.main&&isMainThread){
  const {dir,key,plan}=setup(),again=process.argv.includes('--rerun')
  const closed=again||process.argv.includes('--verify')||existsSync(join(dir,'summary.json')),done=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.flatMap((_,j)=>Object.keys(plans).map(arm=>({j,arm,again,verify:closed})))
    console.log(JSON.stringify({key,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||6))
    const csv=[['batch','map','seat','plan','first','vacated','hires','changed','base','win','timeout','hash']]
    for(const a of rows)csv.push([a.index,a.i,a.seat,a.arm,a.first??'',a.cleared,a.hires,+a.changed,+a.base.win,+a.result.win,+a.result.timeout,a.result.hash])
    const n=f=>rows.filter(f).length
    const summary={key,hash:digest(rows),csv:table(dir,'actions',csv,closed),prior:n(t=>t.base.win)/2,
      extra:new Set(rows.filter(t=>!t.base.win&&t.result.win).map(t=>t.i+'/'+t.seat)).size,
      arms:Object.fromEntries(Object.keys(plans).map(k=>{
        const count=f=>n(t=>t.arm===k&&f(t))
        return [k,{clear:count(t=>t.cleared),hires:count(t=>t.hires),changed:count(t=>t.changed),
          wins:count(t=>t.result.win),gained:count(t=>t.result.win&&!t.base.win),lost:count(t=>!t.result.win&&t.base.win),
          timeouts:count(t=>t.result.timeout)}]
      }))}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{done()}
}
