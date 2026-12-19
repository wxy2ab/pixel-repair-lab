// Fit solely from the 108 search maps. The input order is public and
// relative. Held-out predictions for a full batch are sealed BEFORE labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes,score} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {fit,errors,frozen,dir as parent} from './mistvale-evolution-rendezvous-learn.mjs'
import {laneDesign,lanePredict,orderOf} from './mistvale-evolution-rendezvous-lanes.mjs'
import {stats,estimates} from './mistvale-evolution-rendezvous-forecast.mjs'
const revision=version([import.meta.url,'mistvale-evolution-rendezvous-lanes.mjs',
  'mistvale-evolution-rendezvous-forecast.mjs'])
export const dir=join(parent,'lanes',revision)
const json=(d,k)=>read(join(d,k+'.json'))
function* inputs(data,labels){
  for(const [j,r] of data.rows.entries()){
    const history=[]
    const list=labels?.set[j].decisions
    for(const [k,{offset,observation:s}] of r.frames.entries()){
      if(list&&k>=list.length)break
      if(list)assert.equal(offset,list[k].offset)
      history.push(s)
      if(history.length>3)history.shift()
      const design=laneDesign(history,orderOf(r.seat,s.players))
      yield {key:r.terrain,design,id:r.id,seat:r.seat,i:r.i,offset,round:s.round,
        players:s.players,fog:s.fog,actual:list?.[k].actual}
    }
  }
}
export function learn(verify=false){
  const unlock=verify?()=>{}:lock(dir)
  try{
    const data=frames('train'),targets=outcomes(data),original=frozen()
    assert.equal(digest(data.seal),digest(original.plan.source))
    const clock=[],contacts=[],locations=[]
    for(const {key,design,seat,players,actual:a} of inputs(data,targets)){
      const x=design.context
      clock.push({key,x,y:[+!!a]})
      if(!a)continue
      contacts.push({key,x,y:[a.step,+a.initiated]})
      for(const p of design.plans){
        const {correct,max,hit}=errors(p,a,seat,players)
        locations.push({key,x:p.x,y:[+hit,correct?Math.exp(-max/5):0]})
      }
    }
    const plan={revision,base:original.seal,clock:clock.length,contacts:contacts.length,locations:locations.length}
    write(dir,'plan',plan,verify)
    const model={clock:fit(clock,{seed:606,leaf:18}),when:fit(contacts,{seed:607,leaf:18}),
      locations:fit(locations,{seed:608,leaf:32,trees:84,draws:40,depth:13})}
    const seal={plan:digest(plan),model:digest(model)}
    write(dir,'model',model,verify)
    write(dir,'seal',seal,verify)
    console.log(JSON.stringify({dir,plan,seal}))
  }finally{unlock()}
}
export function trained(){
  const model=json(dir,'model'),plan=json(dir,'plan'),seal=json(dir,'seal')
  assert.equal(plan.revision,revision)
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model)})
  return {model,seal,plan}
}
export function readLane(group){
  const dest=join(dir,group),rows=packed(join(dest,'rows.json.gz')),summary=json(dest,'summary')
  assert.equal(summary.data,digest(rows))
  assert.equal(summary.model,trained().seal.model)
  assert.deepEqual(summary.stats,stats(rows))
  return {dir:dest,rows,summary}
}
export async function panel(group,threads=4,verify=false){
  assert.match(group,/^dev-[1-9][0-9]*$/)
  const {model,seal,plan}=trained(),original=frozen(),data=frames(group)
  assert.deepEqual(plan.base,original.seal)
  assert.ok(data.rows.every(t=>!original.plan.terrains.includes(t.terrain)))
  const dest=join(dir,group),locked=verify||existsSync(join(dest,'summary.json'))
  const unlock=locked?()=>{}:lock(dest)
  try{
    const source=digest(data.seal),rows=[]
    const first=estimates(data.rows,original.model)
    for(const {design,id,seat,i,round,offset,players,fog} of inputs(data)){
      const ref=first[rows.length]
      assert.deepEqual([id,offset],[ref.id,ref.offset])
      rows.push({id,seat,i,round,offset,players,fog,prediction:lanePredict(model,design),previous:ref.prediction})
    }
    const raw=join(dest,'predictions.json.gz')
    if(!locked&&!existsSync(raw))compress(raw,rows)
    assert.equal(digest(rows),digest(packed(raw)))
    const before={model:seal.model,source,data:digest(rows)}
    write(dest,'predictions',before,locked)
    console.log(JSON.stringify({group,sealed:before}))
    await score(group,{threads,verify,prediction:{dir:dest,rows,source}})
    const targets=outcomes(data),lookup=new Map(rows.map(t=>[t.id+'@'+t.offset,t]))
    const out=targets.set.flatMap(t=>t.decisions.map(({offset,round,actual})=>{
      const r=lookup.get(t.id+'@'+offset)
      assert.equal(r.round,round)
      return {...r,actual}
    }))
    const file=join(dest,'rows.json.gz')
    if(!locked&&!existsSync(file))compress(file,out)
    const summary={...before,raw:before.data,truth:digest(targets.seal),data:digest(out),stats:stats(out),
      previous:stats(out.map(t=>({...t,prediction:t.previous})))}
    write(dest,'summary',summary,locked)
    const {early,overall}=readLane(group).summary.stats
    console.log(JSON.stringify({group,early,overall,prior:summary.previous.early.top.hits}))
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  if(!v.group)learn(v.verify)
  else for(const group of v.group.split(','))await panel(group,Number(v.threads??4),v.verify)
}
