// Freeze the learner using only search 12,8,9. The previous area studies
// already examined 10,11,13. Hold back search 14 vs Shared independently.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {train,test,inputs,labels} from './mistvale-evolution-beacon-area-source.mjs'
import {interval,disjoint,frozen as previous} from './mistvale-evolution-beacon-area.mjs'
import {frozen as intent} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {predict as reference} from './mistvale-evolution-compass-zones.mjs'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'
import {design,learn,project} from './mistvale-evolution-sentry-area-policy.mjs'
const revision=version([import.meta.url,...['sentry-area-policy','beacon-area-source','beacon-area',
  'march-field','rendezvous-zones','maneuver-intent-fit','compass-zones','maneuver-stage']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const home=join(root,'training/mistvale/evolution/sentry-area')
export const prior='1f441a99db6b90605e1b6d375d37ff4a4cc188c6e27794f7fcab4c603f072e14'
const specification={revision,prior,train,exploration:test,unseen:[14],opponent:'shared',
  radius:4,turns:4,arms:['a','b'],penalties:[.25,.05,.01],
  select:'maximize weakest of four paired LOBO lifts in hits (one vs meeting, two vs meeting+home separately on both arms), then total gain, then stronger penalty',
  targets:'first surface recipient only when first incoming has z=0; exact and top3 include unobserved IDs as failures',
  diagnostics:'nearest enemy ETA and highest max MP, fixed position, uniform unit, meeting with residual, 5000 map bootstrap'}
const count=(xs,f)=>xs.filter(f).length
const get=(dir,k)=>read(join(dir,k+'.json'))
const readKey=({index,key,hash})=>({index,key,hash})
const hit=h=>!!h&&!h.to.z
const positionKeys={one:'meeting',two:'pair',still:'meeting',unweighted:'meeting',uniformPair:'pair',backup:'pair'}
export function commit(dir,k,x,verify){
  const path=join(dir,k+'.json')
  if(verify||existsSync(path))assert.equal(digest(read(path)),digest(x),'Changed archive '+k)
  else save(path,x)
}
export function prepare(db){
  return db.rows.map(({i,seat,terrain,x})=>{
    const {players,round}=x.frame
    const {home,meeting}=reference({distance:gap},x.frames.at(-1),x.teams)
    assert.ok(gap(home,meeting)>0)
    return {index:db.index,i,seat,terrain,players,round,actor:(seat+x.teams[0].side)%players,
      d:design(x),home,meeting}
  })
}
export function vote({d,home,meeting,...meta},model){
  const {risk,one,two,backup}=project(d,model,meeting)
  const uniform=project(d,model,meeting,'equal')
  const sites={one,two,backup,meeting:[meeting],pair:[meeting,home],still:project(d,model,meeting,'static').one,
    unweighted:uniform.one,uniformPair:uniform.two}
  for(const [name,ps] of Object.entries(sites)){
    const budget=(positionKeys[name]??name)==='meeting'?1:2
    assert.equal(ps.length,budget)
    assert.equal(new Set(ps.map(p=>p.y*d.w+p.x)).size,budget)
    for(const {x,y} of ps)assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<d.w&&y>=0&&y<d.h)
  }
  const order=f=>d.units.slice().sort((a,b)=>f(a)-f(b)).map(t=>t.id)
  return {...meta,sites,risk,nearest:order(t=>t.nearest),fast:order(t=>-t.speed)}
}
function align(p,t){
  for(const key of ['index','i','seat','terrain','round','players','actor'])assert.equal(p[key],t[key])
}
export function attach(p,t){
  align(p,t)
  assert.deepEqual(p.sites.pair,[t.zone.meeting,t.zone.home])
  const inspect=h=>{
    if(!h)return null
    const {to,step}=h
    assert.ok(step>=1&&step<=4)
    if(!hit(h))return {otherLayer:true}
    const distance=Object.fromEntries(Object.entries(p.sites).map(([k,ps])=>[k,Math.min(...ps.map(q=>gap(q,to)))]))
    assert.equal(distance.meeting,h.meeting)
    assert.equal(distance.pair,Math.min(h.meeting,h.home))
    const index=p.risk.findIndex(r=>r.id===to.id)
    return {to,step,distance,rank:index+1,type:p.risk[index]?.type??null,
      moved:index>=0?gap(p.risk[index].p,to):null,nearest:p.nearest[0]===to.id,fast:p.fast[0]===to.id}
  }
  const {i,seat,index,terrain,players,round}=p
  return {i,seat,index,terrain,players,round,a:inspect(t.a),b:inspect(t.b)}
}
function metrics(rows,bootstrap=false){
  const both=rows.filter(t=>t.a?.distance&&t.b?.distance)
  const summarize=k=>{
    const valid=rows.filter(t=>t[k]?.distance)
    const hits=valid.map(t=>t[k])
    const scores=Object.fromEntries(['meeting','pair',...Object.keys(positionKeys)].map(name=>[
      name,count(hits,t=>t.distance[name]<=4)]))
    const delta=Object.fromEntries(Object.entries(positionKeys).map(([name,baseline])=>{
      const list=valid.map(t=>({terrain:t.terrain,net:Number(t[k].distance[name]<=4)-Number(t[k].distance[baseline]<=4)}))
      const sums=[...Map.groupBy(list,t=>t.terrain).values()].map(a=>a.reduce((s,t)=>s+t.net,0))
      return [name,{gain:count(list,t=>t.net>0),loss:count(list,t=>t.net<0),
        positiveMaps:count(sums,t=>t>0),negativeMaps:count(sums,t=>t<0),
        ci:bootstrap?interval(list):null}]
    }))
    const subset=f=>{
      const ts=hits.filter(f)
      return {n:ts.length,meeting:count(ts,t=>t.distance.meeting<=4),one:count(ts,t=>t.distance.one<=4),
        pair:count(ts,t=>t.distance.pair<=4),two:count(ts,t=>t.distance.two<=4)}
    }
    return {n:valid.length,maps:new Set(valid.map(t=>t.terrain)).size,otherLayer:count(rows,t=>t[k]?.otherLayer),
      observed:count(hits,t=>t.rank>0),top:count(hits,t=>t.rank===1),three:count(hits,t=>t.rank>0&&t.rank<=3),
      nearest:count(hits,t=>t.nearest),fast:count(hits,t=>t.fast),scores,delta,
      first:subset(t=>t.rank===1),lord:subset(t=>t.type==='leader'),
      long:subset(t=>t.moved>=12),close:subset(t=>t.moved!==null&&t.moved<=4)}
  }
  const joint=Object.fromEntries(['meeting','pair','one','two'].map(k=>[
    k,count(both,t=>t.a.distance[k]<=4&&t.b.distance[k]<=4)]))
  return {n:rows.length,both:both.length,joint,a:summarize('a'),b:summarize('b')}
}
export function stats(rows){
  const by=k=>Object.fromEntries([...Map.groupBy(rows,t=>t[k])].map(([n,subset])=>[n,metrics(subset)]))
  return {all:metrics(rows,true),byBatch:by('index'),byPlayers:by('players')}
}
export function compact({all:{a,b,both,joint}}){
  const field=({n,observed,top,three,nearest,fast,scores})=>({n,observed,top,three,nearest,fast,scores})
  return {a:field(a),b:field(b),both,joint}
}
export function rank(records,truth){
  const out=specification.penalties.map(penalty=>{
    const predictions=records.map(()=>null)
    for(const index of train){
      const kept=records.filter(t=>t.index!==index),rest=records.filter(t=>t.index===index)
      disjoint([kept,rest].map(a=>[...new Set(a.map(t=>t.terrain))]))
      const model=learn(kept,penalty)
      for(const [j,t] of records.entries())if(t.index===index){
        const {hits,...features}=t
        predictions[j]=vote(features,model)
      }
    }
    const rows=predictions.map((p,i)=>attach(p,truth[i]))
    const results=stats(rows),gains=['a','b'].flatMap(k=>{
      const {one,meeting,two,pair}=results.all[k].scores
      return [one-meeting,two-pair]
    })
    return {penalty,worst:Math.min(...gains),total:gains.reduce((n,t)=>n+t),gains,results,rows,predictions}
  })
  return out.sort((a,b)=>b.worst-a.worst||b.total-a.total||b.penalty-a.penalty)
}
export function fit(verify=false){
  const batches=train.map(index=>inputs(index,{verify:true})),upstream=intent()
  const maps=batches.flatMap(t=>t.maps)
  assert.equal(disjoint([maps,upstream.plan.terrains]),216)
  const all=batches.flatMap(prepare)
  const files=batches.map(db=>labels(db)),truth=files.flatMap(t=>t.rows)
  const records=all.map((t,j)=>{
    const r=truth[j]
    align(t,r)
    return {...t,hits:[r.a,r.b].filter(hit).map(h=>h.to)}
  })
  const ranked=rank(records,truth),best=ranked[0]
  const model=learn(records,best.penalty)
  const scores=ranked.map(({rows,predictions,...r})=>({...r,hash:digest([rows,predictions])}))
  const plan={specification,maps,inputs:batches.map(readKey),intent:upstream.seal.key,
    truth:files.map(t=>t.hash),records:digest(records),scores}
  const key=digest([plan,model]),dir=join(home,key),locked=verify||existsSync(join(dir,'seal.json'))
  const cv=ranked.map(({penalty,rows,predictions})=>({penalty,rows,predictions}))
  for(const [name,x] of Object.entries({plan,model,cv,seal:{key,cv:digest(cv)}}))commit(dir,name,x,locked)
  return {dir,key,model,plan,results:best.results}
}
export function frozen(key){
  assert.match(key??'',/^[a-f0-9]{64}$/)
  const dir=join(home,key),plan=get(dir,'plan'),model=get(dir,'model'),seal=get(dir,'seal')
  assert.equal(key,digest([plan,model]))
  assert.equal(seal.key,key)
  assert.deepEqual(plan.specification,specification)
  assert.equal(intent().seal.key,plan.intent)
  assert.equal(model.penalty,plan.scores[0].penalty)
  return {dir,key,model,plan}
}
export function predictAll(fit,dbs,mode,verify=false){
  const upstream=intent(),old=previous(prior)
  const maps=[fit.plan.maps,upstream.plan.terrains,...dbs.map(t=>t.maps)]
  assert.deepEqual(fit.plan.maps,old.plan.maps)
  assert.equal(disjoint(maps),216+dbs.length*36)
  const predictions=dbs.map(t=>prepare(t).map(x=>vote(x,fit.model)))
  const plan={key:fit.key,mode,inputs:dbs.map(readKey),prediction:digest(predictions)}
  const id=digest(plan),dir=join(fit.dir,mode,id),locked=verify||existsSync(join(dir,'seal.json'))
  commit(dir,'plan',plan,locked)
  commit(dir,'predictions',predictions,locked)
  return {id,dir,locked,predictions,plan}
}
export function evaluate(run,truth){
  const {id,dir,locked,predictions}=run
  assert.equal(predictions.length,truth.length)
  const rows=predictions.flatMap((block,k)=>{
    assert.equal(block.length,truth[k].rows.length)
    return block.map((p,i)=>attach(p,truth[k].rows[i]))
  })
  const results=stats(rows)
  const seal={id,hash:digest(rows),truth:truth.map(t=>t.hash),results:digest(results)}
  for(const [k,v] of Object.entries({rows,results,seal}))commit(dir,k,v,locked)
  return {id,dir,results}
}
export function explore(key,verify=false){
  const fit=frozen(key)
  const dbs=test.map(index=>inputs(index,{seal:prior,verify:true}))
  const run=predictAll(fit,dbs,'exploration',verify)
  return evaluate(run,dbs.map(db=>labels(db,prior)))
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},explore:{type:'string'}}})
  const result=v.explore?explore(v.explore,v.verify):fit(v.verify)
  console.log(JSON.stringify({dir:result.dir,key:result.key,ranking:result.plan?.scores.map(t=>[t.penalty,t.gains]),...compact(result.results)}))
}
