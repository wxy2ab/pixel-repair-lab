// Fit position only. Keep the clock and opponent priors identical to
// the archived player. Assess ranking on held-out maps, not held-out turns.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {frames,home} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {nextClash} from './mistvale-evolution-rendezvous-labels.mjs'
import {mainCluster} from './mistvale-evolution-rendezvous-clusters.mjs'
import {fit,errors} from './mistvale-evolution-rendezvous-learn.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {frontDesign} from './mistvale-evolution-rendezvous-front.mjs'
import {gap,value} from './mistvale-evolution-rendezvous-zones.mjs'
import {marchDesign} from './mistvale-evolution-march-field.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-evolution-march-field.mjs',
  ...['learn','front-fit','front','zones','clusters','labels'].map(t=>'mistvale-evolution-rendezvous-'+t+'.mjs')])
export const folder=join(home,'march',revision)
const params={trees:56,leaf:42,depth:11,draws:26,seed:952}
function prepare(){
  const data=frames('train'),truth=outcomes(data)
  const {seal,plan}=teamModel()
  assert.deepEqual(plan.source,data.seal)
  assert.deepEqual(plan.truth,truth.seal)
  const events=packed(join(truth.dir,'events.json.gz'))
  assert.equal(digest(events),truth.seal.events)
  const samples=[],terrains=[...new Set(data.rows.map(t=>t.terrain))]
  assert.equal(terrains.length,108)
  const seen=new Map()
  for(const [j,row] of data.rows.entries()){
    const {seat,i,terrain}=row,fold=Math.floor(i/36)
    if(seen.has(terrain))assert.equal(seen.get(terrain),fold)
    seen.set(terrain,fold)
    const e=mainCluster(events[j],seat)
    if(!e)continue
    const history=[]
    for(const [k,{offset,observation:s}] of row.frames.entries()){
      const desc=truth.set[j].decisions[k]
      if(!desc)break
      assert.equal(desc.offset,offset)
      history.push(s)
      if(history.length>3)history.shift()
      const actual=nextClash([e],seat,offset,s.round)
      if(!actual)continue
      const base=frontDesign(history,seat),side=(actual.other+s.players-seat)%s.players
      const before=base.fronts.find(f=>f.side===side)
      const after=marchDesign(history,seat,{...base,fronts:[before]}).fronts[0]
      function rows(choices){
        return choices.map(({x,own,foe,kind})=>{
          const {max,hit}=errors({side,own,foe},actual,seat,s.players)
          return {key:terrain,x,own,foe,kind,y:[.65*Number(hit)+.35*Math.exp(-max/5),+hit]}
        })
      }
      samples.push({fold,step:actual.step,before:rows(before.plans),after:rows(after.plans)})
    }
  }
  assert.equal(samples.length,plan.when)
  return {samples,plan:{revision,source:seal,params,terrains,frames:samples.length,
    original:samples.reduce((s,t)=>s+t.before.length,0),expanded:samples.reduce((s,t)=>s+t.after.length,0)}}
}
function validate(samples,fold){
  const train=samples.filter(t=>t.fold!==fold),test=samples.filter(t=>t.fold===fold&&t.step>=3)
  const stats={}
  for(const column of ['before','after']){
    const model=fit(train.flatMap(t=>t[column]),params)
    const m={n:test.length,top:0,three:0,pool:0}
    for(const row of test){
      const choices=row[column].map(t=>({...t,score:value(model,t.x)[0]})).sort((a,b)=>b.score-a.score)
      const top=[]
      for(const p of choices){
        if(top.some(q=>Math.max(gap(p.own,q.own),gap(p.foe,q.foe))<5))continue
        top.push(p)
        if(top.length===3)break
      }
      m.top+=top[0].y[1]
      m.three+=+top.some(p=>p.y[1])
      m.pool+=+choices.some(p=>p.y[1])
    }
    stats[column]=m
  }
  return {fold,stats}
}
if(workerData===revision)await batch(url,revision,null,({samples,fold})=>validate(samples,fold))

export function trained(){
  const load=k=>read(join(folder,k+'.json'))
  const plan=load('plan'),model=load('model'),seal=load('seal'),cv=load('folds')
  assert.equal(plan.revision,revision)
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model),cv:digest(cv)})
  assert.deepEqual(teamModel().seal,plan.source)
  return {model,plan,seal,cv}
}
export async function learn(verify=false){
  const locked=verify||existsSync(join(folder,'seal.json')),release=locked?()=>{}:lock(folder)
  try{
    const {plan,samples}=prepare()
    write(folder,'plan',plan,locked)
    console.log({folder,examples:plan.expanded,frames:plan.frames})
    const cv=await batch(url,revision,[0,1,2].map(fold=>({samples,fold})),null,3)
    write(folder,'folds',cv,locked)
    console.log(JSON.stringify(cv))
    const model=fit(samples.flatMap(t=>t.after),params)
    write(folder,'model',model,locked)
    const seal={plan:digest(plan),model:digest(model),cv:digest(cv)}
    write(folder,'seal',seal,locked)
    console.log(trained().seal)
  }finally{release()}
}
if(import.meta.main&&isMainThread)await learn(process.argv.includes('--verify'))
