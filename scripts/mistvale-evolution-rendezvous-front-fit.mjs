// Train on complete search maps. Labels may use future turns, but every
// feature and prediction is computed from public turn openings only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes,score} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {nextClash} from './mistvale-evolution-rendezvous-labels.mjs'
import {mainCluster} from './mistvale-evolution-rendezvous-clusters.mjs'
import {fit,errors,frozen} from './mistvale-evolution-rendezvous-learn.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {laneDesign,lanePredict,orderOf} from './mistvale-evolution-rendezvous-lanes.mjs'
import {trained,dir as parent} from './mistvale-evolution-rendezvous-lane-fit.mjs'
import {stats} from './mistvale-evolution-rendezvous-forecast.mjs'

const revision=version([import.meta.url,...['front','clusters','labels','forecast'].map(
  t=>'mistvale-evolution-rendezvous-'+t+'.mjs')])
export const dir=join(parent,'front',revision)
const json=(d,k)=>read(join(d,k+'.json'))
function targets(data){
  const truth=outcomes(data),events=packed(join(truth.dir,'events.json.gz'))
  assert.equal(digest(events),truth.seal.events)
  const list=data.rows.map(({id,seat},j)=>{
    const e=mainCluster(events[j],seat),r=truth.set[j]
    assert.equal(r.id,id)
    return r.decisions.map(({round,offset,actual:first})=>({
      round,offset,first,actual:e?nextClash([e],seat,offset,round):null}))
  })
  return {list,seal:truth.seal}
}
function* windows(data,labels){
  for(const [j,r] of data.rows.entries()){
    const history=[]
    for(const [k,{observation:s,offset}] of r.frames.entries()){
      if(labels&&k>=labels.list[j].length)break
      history.push(s)
      if(history.length>3)history.shift()
      const {seat,terrain,id,i}=r
      const info={id,i,seat,offset,round:s.round,players:s.players,fog:s.fog}
      const label=labels?.list[j][k]
      if(labels)assert.deepEqual([label.round,label.offset],[s.round,offset])
      yield {key:terrain,info,history,design:frontDesign(history,seat),actual:label?.actual}
    }
  }
}
export function learn(verify=false){
  const release=verify?()=>{}:lock(dir)
  try{
    const data=frames('train'),truth=targets(data),base=trained()
    assert.deepEqual(frozen().seal,base.plan.base)
    assert.deepEqual(data.seal,frozen().plan.source)
    const clock=[],when=[],opponent=[],location=[]
    for(const {design,key,info:{seat,players},actual:a} of windows(data,truth)){
      const x=design.context
      clock.push({key,x,y:[+!!a]})
      if(!a)continue
      when.push({key,x,y:[a.step,+a.initiated]})
      for(const f of design.fronts){
        const correct=(f.side+seat)%players===a.other
        if(players>2)opponent.push({key,x:f.x,y:[+correct]})
        if(!correct)continue
        for(const p of f.plans){
          const {hit,max}=errors(p,a,seat,players)
          location.push({key,x:p.x,y:[.65*Number(hit)+.35*Math.exp(-max/5),+hit]})
        }
      }
    }
    const plan={revision,base:base.seal,source:data.seal,truth:truth.seal,clock:clock.length,
      when:when.length,opponent:opponent.length,location:location.length}
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,plan}))
    const model={clock:fit(clock,{seed:801}),when:fit(when,{seed:802}),
      opponent:fit(opponent,{seed:803,leaf:14,trees:80,draws:32}),
      location:fit(location,{seed:804,leaf:25,depth:13,trees:92,draws:38})}
    const seal={plan:digest(plan),model:digest(model)}
    write(dir,'model',model,verify)
    write(dir,'seal',seal,verify)
    console.log(JSON.stringify(seal))
  }finally{release()}
}
export function teamModel(){
  const model=json(dir,'model'),plan=json(dir,'plan'),seal=json(dir,'seal')
  assert.equal(plan.revision,revision)
  assert.deepEqual(plan.base,trained().seal)
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model)})
  return {model,seal,plan}
}
export async function evaluate(group,threads=3,verify=false){
  assert.match(group,/^dev-[1-9][0-9]*$/)
  const data=frames(group),{model,seal}=teamModel(),base=trained().model
  const used=new Set(frozen().plan.terrains)
  assert.ok(data.rows.every(t=>!used.has(t.terrain)))
  const dest=join(dir,group),locked=verify||existsSync(join(dest,'summary.json'))
  const release=locked?()=>{}:lock(dest)
  try{
    const source=digest(data.seal),rows=[]
    for(const {info,design,history} of windows(data)){
      const {seat,players}=info
      const previous=lanePredict(base,laneDesign(history,orderOf(seat,players)))
      rows.push({...info,prediction:frontPredict(model,design),previous})
    }
    const path=join(dest,'predictions.json.gz')
    if(!locked&&!existsSync(path))compress(path,rows)
    const before={model:seal.model,source,data:digest(rows)}
    assert.equal(before.data,digest(packed(path)))
    write(dest,'predictions',before,locked)
    console.log(JSON.stringify({group,before}))
    await score(group,{threads,verify,prediction:{dir:dest,rows,source}})
    const truth=targets(data),lookup=new Map(rows.map(t=>[t.id+'@'+t.offset,t]))
    const records=truth.list.flatMap((list,j)=>list.map(label=>{
      const row=lookup.get(data.rows[j].id+'@'+label.offset)
      assert.equal(row.round,label.round)
      return {...row,...label}
    }))
    const file=join(dest,'rows.json.gz')
    if(!locked&&!existsSync(file))compress(file,records)
    const summary={before,truth:truth.seal,data:digest(records),team:stats(records),
      prior:stats(records.map(r=>({...r,prediction:r.previous})))}
    assert.equal(summary.data,digest(packed(file)))
    write(dest,'summary',summary,locked)
    const {early:e}=summary.team
    console.log(JSON.stringify({group,n:e.count,old:summary.prior.early.top.hits,
      hits:e.top.hits,three:e.any,priorThree:summary.prior.early.any}))
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  if(!v.group)learn(v.verify)
  else for(const group of v.group.split(','))await evaluate(group,Number(v.threads??3),v.verify)
}
