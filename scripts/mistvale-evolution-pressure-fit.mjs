// Learn a compact public forecast for each friendly unit. No game or
// outcome from the evaluation fold is opened while preparing the model.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {panel,dir as home} from './mistvale-evolution-pressure-data.mjs'
import {bin,learn,calibrate,measure,chooseCut,paired} from './mistvale-evolution-vigil-intent-learn.mjs'
import {raw,sigmoid} from './mistvale-evolution-vigil-intent-signal.mjs'

const revision=version([import.meta.url,...['pressure','pressure-data','vigil-intent-learn',
  'vigil-intent-signal'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'forecast',revision)
export const targets=['target','focus','lost','ranged','soon']
const metrics=['target','focus','lost','ranged','soon']
const fields=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const rules={gap:x=>-x.gap,arrival:x=>-x.arrival,power:x=>Math.log1p(x.risk)}
function calibrator(data,k,base){
  const samples=data.map(t=>({y:t.y[k],z:base(t.x)}))
  const {a,b}=calibrate(samples)
  const cut=chooseCut(samples.map(t=>({y:t.y,p:sigmoid(a*t.z+b)})))
  return {calibration:{a,b},cut}
}
function rows(data){return data.games.flatMap(g=>g.periods.flatMap(t=>t.rows))}
export function train(verify=false){
  const parts=[0,1,2].map(panel)
  const maps=parts.flatMap(t=>t.games.map(g=>g.terrain))
  assert.equal(new Set(maps).size,108)
  const fit=[...rows(parts[0]),...rows(parts[1])],cal=rows(parts[2])
  const plan={revision,maps:[...new Set(maps)].sort(),source:parts.map(t=>t.summary.hash),
    labels:targets,fit:fit.length,calibrate:cal.length}
  const layout=bin(fit,true)
  const model=fields(targets,k=>{
    const forest=learn(fit,k,layout)
    return {...forest,...calibrator(cal,k,x=>raw(forest,x))}
  })
  const base=fields(targets,k=>fields(Object.keys(rules),m=>calibrator(cal,k,rules[m])))
  const seal={plan:digest(plan),model:digest(model),base:digest(base)}
  const locked=verify||existsSync(join(dir,'seal.json'))
  for(const [name,value] of Object.entries({plan,model,base,seal}))write(dir,name,value,locked)
  const out=frozen()
  console.log(JSON.stringify({key:out.key,dir,fit:fit.length,calibrate:cal.length,bytes:Buffer.byteLength(JSON.stringify(model))}))
  return out
}
export function frozen(){
  const f=k=>read(join(dir,k+'.json'))
  const plan=f('plan'),model=f('model'),base=f('base'),seal=f('seal')
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model),base:digest(base)})
  assert.equal(plan.revision,revision)
  assert.deepEqual(Object.keys(model),metrics)
  assert.equal(new Set(plan.maps).size,108)
  return {plan,model,base,key:digest(seal)}
}

// Fractional credit for a tie at the cut. Priority never sees the original
// order of units or their ids. A cycle with no actual attack has no rank.
export function top(points,limit){
  const sorted=points.toSorted((a,b)=>b.p-a.p),take=Math.min(limit,points.length)
  if(!take||!points.some(t=>t.y))return null
  const cut=sorted[take-1].p,above=sorted.filter(t=>t.p>cut),ties=sorted.filter(t=>t.p===cut)
  if(above.some(t=>t.y))return 1
  let p=1
  const miss=ties.filter(t=>!t.y).length
  for(let j=0;j<take-above.length;j++)p*=Math.max(0,miss-j)/(ties.length-j)
  return 1-p
}
export function performance(games,k,model,base){
  const methods=['learned',...Object.keys(rules)]
  const scores=fields(methods,()=>[])
  const ranks=fields(methods,()=>({n:0,one:0,three:0}))
  const outputs=[]
  for(const g of games)for(const t of g.periods){
    const rows=t.rows.map(r=>{
      const p=fields(methods,m=>{
        const head=m==='learned'?model:base[m]
        const {a,b}=head.calibration
        const z=m==='learned'?raw(head,r.x):rules[m](r.x)
        return sigmoid(a*z+b)
      })
      const id=[g.j,t.offset,r.id].join('-')
      return {id,terrain:g.terrain,y:r.y[k],p}
    })
    outputs.push(...rows)
    for(const m of methods){
      const pts=rows.map(r=>({...r,p:r.p[m]}))
      scores[m].push(...pts)
      const first=top(pts,1)
      if(first===null)continue
      const s=ranks[m]
      s.n++
      s.one+=first
      s.three+=top(pts,3)
    }
  }
  const result=fields(methods,m=>{
    const r=ranks[m],head=m==='learned'?model:base[m]
    return {...measure(scores[m],head.cut),cycles:r.n,top1:r.one/Math.max(1,r.n),top3:r.three/Math.max(1,r.n)}
  })
  const brier=fields(Object.keys(rules),m=>paired(scores.learned,scores[m]))
  return {result,brier,hash:digest(outputs)}
}
export function evaluate(index,verify=false){
  assert.ok(Number.isInteger(index)&&index>=3)
  const {plan,model,key,base}=frozen(),set=panel(index)
  assert.ok(set.games.every(g=>!plan.maps.includes(g.terrain)))
  const report=fields(targets,k=>performance(set.games,k,model[k],base[k]))
  const summary={key,index,source:set.summary.hash,report}
  write(join(dir,'search-'+index),'summary',summary,verify)
  console.log(JSON.stringify({index,results:fields(targets,k=>fields(['learned','arrival','power'],m=>{
    const {top1,top3,ap,brier,cycles}=report[k].result[m]
    return [cycles,...[top1,top3,ap,brier].map(x=>+x.toFixed(4))]
  }))}))
  return summary
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},held:{type:'string'}}})
  if(v.held)for(const k of v.held.split(','))evaluate(Number(k),v.verify)
  else train(v.verify)
}
