// Exploratory re-use of previously inspected holdout blocks. No new
// episodes or labels. Each policy sees the same precomputed public menu
// and pays for exactly two distinct radius-four centers at every pivot.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'
import {predict as meeting} from './mistvale-evolution-compass-zones.mjs'
import {design} from './mistvale-evolution-beacon-area-policy.mjs'
import {train,test,inputs,labels,home} from './mistvale-evolution-beacon-area-source.mjs'
import {frozen,disjoint,interval} from './mistvale-evolution-beacon-area.mjs'

const origin='1f441a99db6b90605e1b6d375d37ff4a4cc188c6e27794f7fcab4c603f072e14'
const revision=version([import.meta.url,...['beacon-area','beacon-area-policy','beacon-area-source','compass-zones',
  'maneuver-stage','rendezvous-zones','march-field'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const get=(d,n)=>read(join(d,n+'.json'))
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
function write(dir,name,value,verify){
  const file=join(dir,name+'.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(value))
  else save(file,value)
}
export const modes=['origin','fixed','depth','flanks','screen','advance','balanced','moving','shift']
// Target-side, not map-side. Measure closing distance among units visible
// in BOTH frames; a unit appearing in fog is not evidence of a charge.
export function closing(frames,side){
  const now=frames.at(-1),home=now.homes.find(t=>!t.side)
  if(!home||frames.length<2)return {n:0,mean:0}
  const speeds=[]
  for(const u of now.units.filter(t=>t.side===side&&t.type!=='leader')){
    const earlier=frames.slice(0,-1).find(f=>f.round<now.round&&f.units.some(p=>p.id===u.id&&p.side===side))
    if(!earlier)continue
    const p=earlier.units.find(t=>t.id===u.id&&t.side===side)
    speeds.push((gap(p,home)-gap(u,home))/(now.round-earlier.round))
  }
  return {n:speeds.length,mean:sum(speeds,t=>t)/Math.max(1,speeds.length)}
}
export function two(first,...options){
  const second=options.find(p=>p&&gap(first,p)>0)
  if(!second)throw Error('Need two distinct public centers')
  return [first,second]
}
export function menu(observation){
  const {teams,frames}=observation
  const [main,next]=teams
  const forecast=team=>meeting({distance:gap},frames.at(-1),[team])
  const {home,meeting:mid,fixed}=forecast(main)
  const second=next?forecast(next).meeting:undefined
  const {signals,zones}=design(observation)
  const {protect:guard,line}=zones
  const firstMotion=closing(frames,main.side)
  const rivalMotion=next?closing(frames,next.side):null
  const open=!!next&&next.seen>0&&gap(mid,second)>4
  const multiple=open&&next.press>=.7*main.press
  const arriving=open&&rivalMotion.n>=2&&rivalMotion.mean>.5
  const urgent=firstMotion.n>=2&&firstMotion.mean>.5
  const likely=signals.them_spread>=3||urgent
  const alternate=p=>two(mid,p,home,fixed)
  const policies={
    origin:alternate(home),
    fixed:alternate(fixed),
    depth:two(guard,line,mid,home,fixed),
    flanks:alternate(second),
    screen:alternate(guard),
    advance:alternate(line),
    balanced:alternate(multiple?second:guard),
    moving:alternate(arriving?second:likely?guard:line),
    shift:alternate(likely?guard:line)}
  return {policies,firstMotion,rivalMotion,open,multiple,arriving,urgent,likely,
    reference:{home,fixed,meeting:mid}}
}
export function evaluate(prediction,record){
  assert.equal(record.index,prediction.index)
  for(const k of ['seat','terrain','players','i'])assert.equal(prediction[k],record[k])
  for(const [key,p] of Object.entries(prediction.reference))assert.equal(gap(record.zone[key],p),0)
  const distances=arm=>{
    const t=record[arm]
    if(!t||t.to.z)return null
    const score=Object.fromEntries(modes.map(name=>{
      const points=prediction.policies[name]
      assert.equal(points.length,2)
      assert.ok(gap(...points)>0)
      return [name,points.map(p=>gap(p,t.to))]
    }))
    assert.deepEqual(score.origin,[t.meeting,t.home])
    return score
  }
  return {...prediction,a:distances('a'),b:distances('b')}
}
export function covered(pair){
  if(!Array.isArray(pair)||pair.length!==2||!pair.every(d=>Number.isFinite(d)&&d>=0))throw Error('Two distances required')
  return pair[0]<=4||pair[1]<=4
}
export function rank(rows){
  const scores=modes.filter(t=>t!=='origin').map(mode=>{
    const [a,b]=['a','b'].map(k=>sum(rows,t=>!!t[k]&&covered(t[k][mode])))
    return {mode,a,b,minimum:Math.min(a,b),total:a+b}
  })
  return scores.sort((a,b)=>b.minimum-a.minimum||b.total-a.total)
}
function pairs(rows,mode){
  const flags=t=>[covered(t[mode]),covered(t.origin)]
  const both=rows.filter(t=>t.a&&t.b)
  const metric=key=>{
    const records=rows.filter(t=>t[key]).map(t=>{
      const [hit,base]=flags(t[key])
      return {terrain:t.terrain,hit,base,net:Number(hit)-Number(base),
        extra:t[key][mode][0]>4&&t[key][mode][1]<=4}
    })
    const n=records.length,hits=sum(records,r=>r.hit)
    return {n,hits,rate:n?hits/n:null,base:sum(records,r=>r.base),secondOnly:sum(records,t=>t.extra),
      gain:sum(records,r=>r.net>0),loss:sum(records,r=>r.net<0),deltaCI:interval(records)}
  }
  return {a:metric('a'),b:metric('b'),samePair:both.length,both:sum(both,t=>covered(t.a[mode])&&covered(t.b[mode]))}
}
export function stats(rows){
  const count=xs=>Object.fromEntries(modes.map(mode=>[mode,pairs(xs,mode)]))
  const by=f=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,a])=>[k,count(a)]))
  return {n:rows.length,all:count(rows),players:by(t=>t.players),batches:by(t=>t.index),
    multiple:sum(rows,t=>t.multiple),arriving:sum(rows,t=>t.arriving),urgent:sum(rows,t=>t.urgent)}
}
const protocol={revision,origin,train,test,modes,priorHoldoutInspected:true,radius:4,centers:2,horizon:4,
  primary:'highest minimum arm count on training versus home and meeting, then total, then listed order',
  fallback:'if second absent or coincident use home then fixed',uncertainty:'resample entire maps within arm'}
function votes(dbs){
  return dbs.map(db=>db.rows.map(({i,seat,terrain,x})=>({index:db.index,i,seat,terrain,players:x.frame.players,...menu(x)})))
}
function score(dbs,predictions,seal){
  const records=dbs.map(db=>labels(db,seal))
  const rows=predictions.flatMap((block,i)=>block.map((p,j)=>evaluate(p,records[i].rows[j])))
  return {rows,labels:records.map(t=>t.hash)}
}
export function fit(verify=false){
  const dbs=train.map(k=>inputs(k,{verify:true}))
  const predictions=votes(dbs)
  const {rows,labels}=score(dbs,predictions)
  const ranked=rank(rows),choice=ranked[0].mode
  const folds=train.map(index=>{
    const selected=rank(rows.filter(t=>t.index!==index))[0].mode
    return {index,...rank(rows.filter(t=>t.index===index)).find(t=>t.mode===selected)}
  })
  const plan={protocol,labels,choice,folds,ranked,pivots:dbs.map(t=>t.hash),hash:digest(rows)}
  const key=digest(plan),dir=join(home,'pair',key),sealed=verify||existsSync(join(dir,'seal.json'))
  const results=stats(rows)
  for(const [name,data]of Object.entries({plan,rows,results,seal:{key,results:digest(results)}}))
    write(dir,name,data,sealed)
  return {dir,key,plan,results}
}
export function forward(key,verify=false){
  assert.match(key,/^[0-9a-f]{64}$/)
  const dir=join(home,'pair',key)
  const plan=get(dir,'plan'),receipt=get(dir,'seal')
  assert.equal(key,digest(plan))
  assert.equal(receipt.key,key)
  assert.deepEqual(plan.protocol,protocol)
  assert.equal(receipt.results,digest(get(dir,'results')))
  const original=frozen(origin)
  const dbs=test.map(k=>inputs(k,{seal:origin,verify:true}))
  assert.equal(disjoint([original.plan.maps,...dbs.map(t=>t.maps)]),216)
  const predictions=votes(dbs)
  const commitment=digest([key,dbs.map(t=>t.hash),predictions])
  const path=join(dir,'exploration',commitment),locked=verify||existsSync(join(path,'seal.json'))
  write(path,'predictions',predictions,locked)
  const {rows,labels}=score(dbs,predictions,origin)
  const results=stats(rows)
  const seal={key,commitment,choice:plan.choice,labels,hash:digest(rows),results:digest(results)}
  for(const [name,value] of Object.entries({rows,results,seal}))write(path,name,value,locked)
  return {dir:path,key,plan,results}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},forward:{type:'string'}}})
  const {dir,plan,results}=v.forward?forward(v.forward,v.verify):fit(v.verify)
  const {choice,folds}=plan
  console.log(JSON.stringify({dir,choice,folds,primary:results.all[choice],origin:results.all.origin,
    all:modes.map(m=>[m,results.all[m].a.hits,results.all[m].b.hits,results.all[m].both])}))
}
