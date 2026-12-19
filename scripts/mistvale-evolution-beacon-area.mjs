// Preregister one center per first intervention. Both staged and rally
// share that center. Save every held prediction before opening hit labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'
import {design,predict,choose} from './mistvale-evolution-beacon-area-policy.mjs'
import {inputs,labels,home,revision as source,train,test} from './mistvale-evolution-beacon-area-source.mjs'

const revision=version([import.meta.url,...['beacon-area-source','beacon-area-policy','march-field',
  'rendezvous-zones','routing-boards'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const sum=(xs,f)=>xs.reduce((s,t)=>s+Number(f(t)),0)
const get=(dir,k)=>read(join(dir,k+'.json'))
function write(dir,k,value,verify){
  const path=join(dir,k+'.json')
  if(verify||existsSync(path))assert.equal(digest(read(path)),digest(value),'Changed archive '+k)
  else save(path,value)
}
export const rules=Object.freeze({
  line:'line',cross:'cross',push:'push',flank:'flank',protect:'protect',
  early:['lead',0,'protect','line'],
  fast2:['us_first',2,'line','protect'],fast25:['us_first',2.5,'line','protect'],
  fast3:['us_first',3,'line','protect'],
  spread2:['compact',-2,'protect','line'],spread3:['compact',-3,'protect','line'],
  spread4:['compact',-4,'protect','line']})
const arms=['a','b'],references=['home','fixed','meeting','line']
const radius=4
export function disjoint(blocks){
  const seen=new Set()
  for(const maps of blocks)for(const m of maps){
    assert.ok(!seen.has(m),'Overlapping terrain')
    seen.add(m)
  }
  return seen.size
}
function hit(t){return !!t&&!t.to.z}
const score=(p,t)=>Number(hit(t)&&gap(p,t.to)<=radius)
export function trainingCases(db,truth){
  return db.rows.map(({i,seat,x,terrain},j)=>{
    const r=truth.rows[j]
    const {zones,signals}=design(x)
    const table=Object.fromEntries(Object.entries(rules).map(([name,model])=>{
      const center=zones[choose(signals,model)]
      return [name,arms.map(arm=>score(center,r[arm]))]
    }))
    return {index:db.index,i,seat,terrain,table}
  })
}
export function rank(rows){
  assert.ok(rows.length)
  return Object.keys(rules).map(name=>{
    const [a,b]=[0,1].map(n=>sum(rows,t=>t.table[name][n]))
    return {name,a,b,total:a+b,minimum:Math.min(a,b)}
  }).sort((a,b)=>b.minimum-a.minimum||b.total-a.total)
}
export function folds(rows){
  return train.map(index=>{
    const keep=rows.filter(t=>t.index!==index),other=rows.filter(t=>t.index===index)
    disjoint([keep,other].map(a=>[...new Set(a.map(t=>t.terrain))]))
    const [{name}]=rank(keep)
    return {index,...rank(other).find(t=>t.name===name)}
  })
}
export function vote(db,model){
  return db.rows.map(({i,seat,x,terrain})=>{
    const {k,center}=predict(x,model)
    const line=design(x).zones.line
    assert.ok(center.x>=0&&center.x<x.frame.w&&center.y>=0&&center.y<x.frame.h)
    return {index:db.index,i,seat,terrain,players:x.frame.players,round:x.frame.round,
      target:(seat+x.teams[0].side)%x.frame.players,k,center,line}
  })
}
export function attach(votes,truth){
  assert.equal(votes.length,truth.length)
  return votes.map((v,j)=>{
    const r=truth[j]
    for(const key of ['index','i','seat','terrain','round','players'])assert.equal(v[key],r[key])
    assert.equal(v.target,r.actor)
    const distances=arm=>{
      const h=r[arm]
      if(!h)return null
      assert.ok(h.step>=1&&h.step<=4)
      assert.equal(h.expected,h.actor===r.actor)
      const measure=p=>hit(h)?gap(p,h.to):null
      for(const key of ['home','fixed','meeting'])assert.equal(h[key],measure(r.zone[key]))
      const {home,fixed,meeting,step,expected,to}=h
      return {step,expected,to,home,fixed,meeting,line:measure(v.line),area:measure(v.center)}
    }
    return {...v,a:distances('a'),b:distances('b')}
  })
}
// Resample whole maps, retaining all their seats. The paired bootstrap
// denominator is the number of qualifying incoming attacks in each draw.
export function interval(items){
  const maps=[...Map.groupBy(items,t=>t.terrain).values()]
  if(maps.length<2)return null
  const parts=maps.map(a=>[a.length,sum(a,t=>t.net)])
  let seed=17029
  const values=[]
  for(let j=0;j<5000;j++){
    let n=0,total=0
    for(let k=0;k<maps.length;k++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const [size,value]=parts[Math.floor(seed/4294967296*parts.length)]
      n+=size;total+=value
    }
    values.push(total/n)
  }
  values.sort((a,b)=>a-b)
  return [values[124],values[4874]]
}
export function stats(rows,arm,uncertainty=false){
  const incoming=rows.filter(t=>t[arm])
  const items=incoming.filter(t=>Number.isFinite(t[arm].area))
  const n=items.length
  const field=k=>{
    const ds=items.map(t=>t[arm][k]).sort((a,b)=>a-b)
    const within4=sum(ds,d=>d<=radius)
    return {n,within4,rate:n?within4/n:null,median:ds[Math.floor(n/2)]??null}
  }
  const contrast=k=>{
    const pairs=items.map(t=>({terrain:t.terrain,net:+(t[arm].area<=radius)-Number(t[arm][k]<=radius)}))
    const gain=sum(pairs,t=>t.net>0),loss=sum(pairs,t=>t.net<0)
    const sums=[...Map.groupBy(pairs,t=>t.terrain).values()].map(ts=>sum(ts,t=>t.net))
    return {gain,loss,net:gain-loss,positive:sum(sums,t=>t>0),negative:sum(sums,t=>t<0),
      deltaCI:uncertainty?interval(pairs):null}
  }
  return {votes:rows.length,incoming:incoming.length,expected:sum(incoming,t=>t[arm].expected),
    maps:new Set(items.map(t=>t.terrain)).size,
    coverage:Object.fromEntries([...references,'area'].map(k=>[k,field(k)])),
    paired:Object.fromEntries(references.map(k=>[k,contrast(k)]))}
}
export function analyze(rows){
  const scores=(a,u=false)=>Object.fromEntries(arms.map(k=>[k,stats(a,k,u)]))
  const by=field=>Object.fromEntries([...Map.groupBy(rows,t=>t[field])].map(([k,a])=>[k,scores(a)]))
  const both=rows.filter(t=>hit(t.a)&&hit(t.b))
  const stable=Object.fromEntries([...references,'area'].map(k=>[k,sum(both,t=>t.a[k]<=4&&t.b[k]<=4)]))
  return {n:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,all:scores(rows,true),
    both:both.length,stable,byBatch:by('index'),byRegion:by('k'),byPlayers:by('players')}
}
const identity=({index,key,hash})=>({index,key,hash})
const specification={revision,source,train,test,radius,horizon:4,rules,
  select:'maximize smaller of a/b counts then pooled coverage then insertion order',
  objective:'one public center per pivot, same for both arms, within 4 of first surface hit',
  primary:'compare area against meeting separately on both arms',
  secondary:'compare home, fixed and fixed line; both-arm coverage; descriptive panels',
  uncertainty:'paired map bootstrap, 5000 draws, conditional on ground hits'}
export function fit(verify=false){
  const dbs=train.map(i=>inputs(i,{verify})),truth=dbs.map(t=>labels(t))
  const records=dbs.flatMap((db,j)=>trainingCases(db,truth[j]))
  const scores=rank(records),name=scores[0].name,model=rules[name]
  const maps=dbs.flatMap(t=>t.maps)
  assert.equal(disjoint([maps]),108)
  const plan={...specification,inputs:dbs.map(identity),truth:truth.map(({key,hash})=>({key,hash})),maps,
    name,scores,folds:folds(records),samples:digest(records)}
  const key=digest([plan,model]),dir=join(home,'fit',key),locked=verify||existsSync(join(dir,'seal.json'))
  const rows=dbs.flatMap((db,j)=>attach(vote(db,model),truth[j].rows))
  const summary={key,hash:digest(rows),stats:analyze(rows)}
  for(const [k,v] of Object.entries({plan,model,records,rows,summary,seal:{key,summary:digest(summary)}}))
    write(dir,k,v,locked)
  return {dir,key,model,plan,summary}
}
export function frozen(key){
  assert.match(key??'',/^[0-9a-f]{64}$/)
  const dir=join(home,'fit',key)
  const plan=get(dir,'plan'),model=get(dir,'model'),seal=get(dir,'seal')
  assert.equal(digest([plan,model]),key)
  assert.equal(seal.key,key)
  assert.equal(seal.summary,digest(get(dir,'summary')))
  for(const [k,v] of Object.entries(specification))assert.deepEqual(plan[k],v)
  assert.deepEqual(model,rules[plan.name])
  return {plan,model,key,dir}
}
export function forward(key,verify=false){
  const prior=frozen(key)
  const dbs=test.map(i=>inputs(i,{seal:key,verify}))
  assert.equal(disjoint([prior.plan.maps,...dbs.map(t=>t.maps)]),216)
  const plan={revision,key,inputs:dbs.map(identity)}
  const id=digest(plan),dir=join(prior.dir,'forward',id),done=verify||existsSync(join(dir,'seal.json'))
  write(dir,'plan',plan,done)
  const predictions=dbs.map(db=>vote(db,prior.model))
  const commitment=digest([plan,predictions])
  write(dir,'predictions',predictions,done)
  write(dir,'commitment',{commitment},done)
  // This is the first read of any of the three held forecast outcome files.
  const truth=dbs.map(db=>labels(db,key))
  const rows=predictions.flatMap((items,j)=>attach(items,truth[j].rows))
  const summary={id,commitment,hash:digest(rows),truth:truth.map(({key,hash})=>({key,hash})),stats:analyze(rows)}
  write(dir,'rows',rows,done)
  write(dir,'summary',summary,done)
  write(dir,'seal',{id,summary:digest(summary)},done)
  return {key,id,dir,summary,rows}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{forward:{type:'string'},verify:{type:'boolean'}}})
  const result=v.forward?forward(v.forward,v.verify):fit(v.verify)
  const {a,b}=result.summary.stats.all
  console.log(JSON.stringify({dir:result.dir,model:result.model,ranking:result.plan?.scores,
    folds:result.plan?.folds,a:a.coverage,b:b.coverage}))
}
