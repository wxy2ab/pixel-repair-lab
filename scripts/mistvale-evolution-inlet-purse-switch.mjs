// Shadow policies only. If an opening collapses to one arm for three
// batches, require both contextual approaches to beat it before switching.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {revision as parent,root as source} from './mistvale-evolution-inlet-purse.mjs'
import {selectPlan} from './mistvale-evolution-inlet-purse-policy.mjs'

const revision=digest([parent,readFileSync(new URL(import.meta.url),'utf8')])
export const root=join(home,'purse-switch',revision)
export function diagnose(history,index){
  assert.ok(history.every(t=>t.index<index))
  const signals={}
  for(const rule of ['leaders','eliminate']){
    const rows=history.filter(t=>t.index>=index-3&&t.invest.actions===1&&t.rule===rule)
    const days=new Set(rows.map(t=>t.index)).size,arms=[...new Set(rows.map(t=>t.a.mixed))]
    const points={}
    for(const k of ['mixed','army','state']){
      const wins=rows.filter(t=>t.y[k].win).length,timeouts=rows.filter(t=>t.y[k].timeout).length
      points[k]={wins,timeouts}
    }
    const better=({wins,timeouts})=>wins>points.mixed.wins&&timeouts<=points.mixed.timeouts
    const enabled=days===3&&arms.length===1&&better(points.army)&&better(points.state)
    signals[rule]={arms,points,days,seats:rows.length,enabled}
  }
  return signals
}
export function decisions(signals,models,position){
  const {rule,invest,race}=position,at={rule,invest,race}
  const one=invest.actions===1
  const mixed=selectPlan(one?models.quota:models.army,at)
  if(!one||!signals[rule].enabled)return {mixed,army:mixed,state:mixed,agreement:mixed}
  const army=selectPlan(models.army,at),state=selectPlan(models.state,at)
  return {mixed,army,state,agreement:army===state?army:mixed}
}
function report(rows){
  const stats={}
  for(const k of ['mixed','army','state','agreement']){
    const count=f=>rows.filter(f).length
    stats[k]={n:rows.length,switched:count(t=>t.a.mixed!==t.a[k]),wins:count(t=>t.y[k].win),
      timeouts:count(t=>t.y[k].timeout),gain:count(t=>!t.y.mixed.win&&t.y[k].win),
      lost:count(t=>t.y.mixed.win&&!t.y[k].win)}
  }
  return stats
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  const history=[],shadow=[]
  let upstream=parent,chain=revision
  try{
    console.log(JSON.stringify({revision,mode,through}))
    for(let index=184;index<=through+1;index++){
      const signals=diagnose(history,index)
      // Batch 203 closed upstream while implementing this experiment.
      const plan={index,upstream,revision,chain,signals,split:'search',forward:204}
      const key=digest(plan),name='batch-'+index
      save(root,'ready-'+index,plan,verify)
      if(index>through)break
      const file=join(source,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(source))await wait(30000)
      if(mode==='follow'&&!existsSync(file))break
      const b=get(source,name),d=join(source,String(index),b.key),prior=get(d,'plan'),heads=get(d,'heads')
      const rows=get(d,'rows')
      assert.deepEqual([digest(prior),digest(heads),prior.index,prior.chain,prior.split,digest(rows)],
        [b.key,prior.model,index,upstream,'search',b.hash])
      const batch=rows.map(t=>{
        const a=decisions(signals,heads.models,t)
        assert.equal(a.mixed,t.a.mixed)
        const y=Object.fromEntries(Object.entries(a).map(([k,v])=>[k,t.results[v]]))
        return {i:t.i,seat:t.seat,index,a,y}
      })
      history.push(...rows)
      shadow.push(...batch)
      upstream=digest(b)
      const block={index,key,upstream,batch,stats:report(batch),total:report(shadow),
        forward:report(shadow.filter(t=>t.index>=plan.forward))}
      save(root,name,block,verify)
      chain=digest(block)
      console.log(JSON.stringify({index,wins:Object.values(block.stats).map(t=>t.wins)}))
    }
  }finally{done()}
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
