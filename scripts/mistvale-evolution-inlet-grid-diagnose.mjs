// Training-only ablations. The policy model can only use its current
// decision window. Two paid proposals share the same starting result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {source,root as grid,alive} from './mistvale-evolution-inlet-grid.mjs'
import {root as trainer,decide} from './mistvale-evolution-inlet-grid-evolve.mjs'
import {backward} from './mistvale-evolution-inlet-grid-backward.mjs'
import {path} from './mistvale-evolution-inlet-grid-player.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-grid-diagnose.mjs')])
const root=join(home,'sensitivity',revision)
const names=['control','cold','aggregate','search']
const count=(rs,f)=>rs.filter(f).length
export function compare(rows){
  const stats={}
  for(const name of names)stats[name]=Object.fromEntries(
    ['first','either','rescued','better','repeated'].map(k=>[k,count(rows,t=>t[name][k])]))
  const relativeTo={}
  for(const name of names.slice(0,-1)){
    const more=count(rows,t=>t.search.either&&!t[name].either)
    const less=count(rows,t=>!t.search.either&&t[name].either)
    relativeTo[name]={more,less,net:more-less}
  }
  const indirect={changed:count(rows,t=>t.standard!==t.backward),
    gain:count(rows,t=>!t.before.win&&t.after.win),lost:count(rows,t=>t.before.win&&!t.after.win),
    old:count(rows,t=>t.before.win),new:count(rows,t=>t.after.win)}
  return {seats:rows.length,stats,relativeTo,indirect}
}
function legacy(verify){
  const dir=join(home,'../inlet-cutover-eval-legacy/04b7acc1ac28be7421b5acf39187f56ba97254097af5ea66a7e8cc07339be81d'),spec=get(dir,'plan'),history=get(dir,'training')
  assert.deepEqual([digest(spec),digest(history),history.length,spec.split],
    ['04b7acc1ac28be7421b5acf39187f56ba97254097af5ea66a7e8cc07339be81d',spec.labels,54,'search'])
  const {model,evidence,decisions}=backward(history,181)
  const tests=spec.tasks.map(t=>{
    const a=path(spec.model,t.g,t.windows),b=path(model,t.g,t.windows)
    return {i:t.map.i,seat:t.seat,a,b,before:t.results[a].win,after:t.results[b].win}
  })
  const s={seats:tests.length,changes:count(tests,t=>t.a!==t.b),before:count(tests,t=>t.before),
    after:count(tests,t=>t.after),shifted:count(decisions,t=>t.a!==t.ref)}
  write(root,'legacy',{source:digest(spec),model,evidence,decisions,tests,s},verify)
  console.log(JSON.stringify(s))
}
function replay(index,next){
  const stamp=get(trainer,'batch-'+index),dir=join(trainer,String(index),stamp.key)
  const spec=get(dir,'plan'),s=get(dir,'summary'),picks=get(dir,'rows'),v=get(dir,'positions'),h=get(dir,'models')
  assert.deepEqual([spec.split,spec.index,digest(spec),digest(s),digest(picks),digest(v),digest(h)],
    ['search',index,stamp.key,stamp.chain,s.hash,s.positions,spec.heads])
  const full=get(join(grid,String(index),spec.grid),'rows')
  const orig=get(join(source,String(index),get(source,'batch-'+index).key),'rows')
  assert.equal(digest(full),spec.stamp.hash)
  const rows=full.map((t,j)=>({...t,windows:v[j].windows}))
  const aggregate={index,groups:Object.fromEntries(Object.entries(h.search.groups).map(([g,items])=>
    [g,items.map(t=>({...t,keys:null}))]))}
  const tests=rows.map((t,j)=>{
    const original=orig[j],expected=picks[j]
    assert.deepEqual([original.i,original.seat],[t.i,t.seat])
    const active=decide(h.model,h.search,original,t)
    assert.deepEqual(active,expected)
    const cold=decide(h.model,{index,groups:{}},original,t)
    const prior=decide(h.model,aggregate,original,t)
    const b=path(next.model,t.group,t.windows)
    return {i:t.i,seat:t.seat,group:t.group,control:expected.control,search:expected.search,
      cold:cold.search,aggregate:prior.search,constant:cold.ranked,noContext:prior.ranked,trained:active.ranked,
      standard:expected.candidate,backward:b,before:expected.results.candidate,after:t.results[b]}
  })
  return {stamp,rows,tests}
}
export async function diagnose(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210)
  assert.ok(['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,mode,through}))
    legacy(verify)
    const history=[],all=[]
    let next=backward(history,184)
    for(let index=184;index<=through;index++){
      const file=join(trainer,'batch-'+index+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(trainer))await wait(20000)
      if(!existsSync(file)&&mode==='follow')break
      const {stamp,rows,tests}=replay(index,next)
      all.push(...tests)
      history.push(...rows)
      const changed=count(next.decisions,t=>t.ref!==t.a)
      const s={index,stamp,changed,summary:compare(tests),accumulated:compare(all)}
      const current=next.model
      next=backward(history,index+1)
      write(root,'batch-'+index,{...s,current,tests,next},verify)
      console.log(JSON.stringify({index,changed,...s.summary}))
    }
  }finally{done()}
}
if(import.meta.main)await diagnose(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
