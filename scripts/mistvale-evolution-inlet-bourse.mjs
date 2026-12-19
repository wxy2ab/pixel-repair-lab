import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {alive} from './mistvale-evolution-inlet-grid.mjs'
import {root as trainer,pair as baseline} from './mistvale-evolution-inlet-grid-evolve.mjs'
import {root as films} from './mistvale-evolution-inlet-film.mjs'
import {panel} from './mistvale-evolution-inlet-horizon.mjs'
import {searchModel} from './mistvale-evolution-inlet-grid-fit.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {train,play,continuation,examples,pair,families} from './mistvale-evolution-inlet-bourse-model.mjs'

const revision=version([...sources('mistvale-evolution-inlet-bourse.mjs')])
export const root=join(home,'bourse',revision)
const variants=['grid','pooled','shared','joint']
export function assess(model,original,t){
  const {index,i,seat,group,windows,former,results:y}=t
  assert.equal(model.index,index)
  const {active,pooled}=play(model,group,windows)
  const trial=(arm,learned)=>{
    const ctx={index,group,active:arm,x:windows.invest.x}
    const reads=[]
    function read(k){
      assert.ok(!reads.includes(k))
      reads.push(k)
      return y[k]
    }
    const {tried,firstScores,secondScores}=learned?pair(model.history,ctx,read):
      {tried:baseline(original,ctx,read)}
    const allowed=[arm,...(learned&&arm!=='base'?['base']:[]),tried[0]]
    assert.deepEqual(reads,allowed)
    assert.equal(new Set([arm,...tried]).size,3)
    assert.ok(!tried.includes('base'))
    const a=y[arm],kept=y.base.win||a.win
    const improved=tried.some(k=>improves(a,y[k]))
    return {arm,tried,win:a.win,timeout:a.timeout,hash:a.hash,
      distinct:new Set([a.hash,...tried.map(k=>y[k].hash)]).size,
      rescued:!a.win&&improved,better:a.win&&improved,gained:!kept&&improved,
      solved:kept||improved,...(learned?{firstScores,secondScores}:{})}
  }
  const result={grid:trial(former,false),pooled:trial(pooled,false),shared:trial(active,false),joint:trial(active,true)}
  return {index,i,seat,group,slots:windows.invest.x.actions,base:y.base.win,ceiling:Object.values(y).some(y=>y.win),
    continuation:continuation(model,t),result}
}
export function totals(rows){
  const n=f=>rows.filter(f).length
  const scores={}
  for(const k of variants){
    const count=f=>n(t=>f(t.result[k],t.result.grid,t.result.shared))
    scores[k]={wins:count(r=>r.win),timeouts:count(r=>r.timeout),changed:count((r,b)=>r.hash!==b.hash),
      plus:count((r,b)=>r.win&&!b.win),minus:count((r,b)=>!r.win&&b.win),
      rescued:count(r=>r.rescued),better:count(r=>r.better),newWins:count(r=>r.gained),
      solved:count(r=>r.solved),repeated:count(r=>r.distinct!==3),
      vsSharedPlus:count((r,b,s)=>r.solved&&!s.solved),vsSharedMinus:count((r,b,s)=>!r.solved&&s.solved)}
  }
  return {seats:rows.length,base:n(t=>t.base),possible:n(t=>t.ceiling),scores}
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['run','verify','follow'].includes(mode))
  const verify=mode==='verify',release=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,mode,through}))
    const past=[],all=[]
    let chain=revision
    for(let index=184;index<=through+1;index++){
      const model={...train(past,index),history:examples(past,index)}
      const plan={revision,chain,split:'search',index,hash:digest(model)}
      const key=digest(plan),dir=join(root,String(index),key)
      write(dir,'plan',plan,verify)
      write(dir,'model',model,verify)
      if(index>through)break
      const name='batch-'+index
      for(const source of [trainer,films]){
        const file=join(source,name+'.json')
        while(mode==='follow'&&!existsSync(file)&&alive(source))await wait(20000)
        if(mode==='follow'&&!existsSync(file))return
      }
      const original=searchModel(past,index)
      const data=panel(index),sample=data.rows.filter(t=>families.includes(t.group))
      assert.equal(sample.length,72)
      const rows=sample.map(t=>assess(model,original,t))
      all.push(...rows)
      for(const [j,t] of sample.entries())past.push({...t,continuation:rows[j].continuation})
      const batch=totals(rows),total=totals(all),forward=totals(all.filter(t=>t.index>=196))
      const groups=Object.fromEntries(Array.from(Map.groupBy(all,t=>t.group),([k,rs])=>[k,totals(rs)]))
      const report={index,key,seal:data.seal,stamp:data.stamp,film:data.film,hash:digest(rows),batch,total,forward,groups}
      write(dir,'rows',rows,verify)
      write(root,name,report,verify)
      chain=digest(report)
      console.log(JSON.stringify({index,key,v:variants.map(k=>{
        const r=batch.scores[k]
        return [r.wins,r.timeouts,r.solved]
      })}))
    }
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
