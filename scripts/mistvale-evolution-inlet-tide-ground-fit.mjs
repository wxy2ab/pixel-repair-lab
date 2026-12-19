// Retrospective SEARCH analysis. The old series has already been read.
// Never interpret even the second repetition here as a fresh tournament.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {get,save,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {choose,example} from './mistvale-evolution-inlet-ground-transfer-learn.mjs'
import {features,decide,methods,arms,pairs,fixed} from './mistvale-evolution-inlet-tide-ground-policy.mjs'
import {launch} from './mistvale-evolution-inlet-tide-ground-view.mjs'

const eq=assert.deepEqual
const input=join(home,'../inlet-tide-ground/data/61375117612344b9b8d4577557b3d0511687eabf01b85b3a42a758aa2d3badca')
const source='af23f7b2d1e1558dfd4ac15968fd47e89b33035a44a85b04378bb93ba4b78ca0'
const revision=digest(['tide-ground-fit','tide-ground-view','tide-ground-policy','ground-transfer-learn','pivot-train'].map(k=>
  readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'../inlet-tide-ground','fit',revision)
const spec={split:'search',usage:'retrospective',revision,source,methods,primary:'guarded',lambda:48,
  train:'whole board with equal weight, separate open and limited towns',penalty:'0.75 paired standard errors plus one board',
  score:'win minus 0.2 timeout',arms,pairs,fixed}
const utility=y=>+y.win-.2*y.timeout
export function targets(t){
  const a=t.outcomes,profits=arms.map(k=>utility(a[k])-utility(a.base))
  // Pool 20% with the alternative execution of the same recruitment
  // programme, 20% with the other programme of the same formation.
  const blends=profits.map((s,j)=>.6*s+.2*profits[(j+1)%4]+.2*profits[(j+3)%4])
  const hit=p=>Number(p.some(k=>a[k].win))
  const search=pairs.map(p=>hit(p)-hit(fixed))
  return {label:[...blends,...search],raw:[...profits,...search]}
}
function train(xs,kind){
  if(!xs.length)return null
  const rows=xs.map(t=>({v:features(t.x,kind),w:1,...targets(t)}))
  const w=ridge(rows,spec.lambda,t=>t.label)
  const penalty=w.map((_,j)=>{
    if(kind!=='guarded'||j===arms.length)return 0
    const n=rows.length
    const mean=rows.reduce((s,t)=>s+t.raw[j],0)/n
    const variance=rows.reduce((s,t)=>s+(t.raw[j]-mean)**2,0)/Math.max(1,n-1)
    return 1/(n+1)+.75*Math.sqrt(variance/n)
  })
  return {n:rows.length,w,penalty}
}
export function fit(history,kind='guarded'){
  assert.ok(methods.includes(kind))
  eq(new Set(history.map(t=>t.terrain)).size,history.length)
  return {kind,open:train(history.filter(t=>!t.x.limited),kind),limited:train(history.filter(t=>t.x.limited),kind)}
}
export function openings(rows){
  return rows.map(t=>example(t.prior,Object.entries(t.outcomes).map(([arm,y])=>({arm,y}))))
}
function picks(history,t){
  const old=choose(openings(history),t.prior)
  const routes={base:{live:'base',pair:fixed},old:{live:old.live,pair:old.search.slice(0,2)}}
  for(const k of methods)routes[k]=decide(fit(history,k),t.x)
  return routes
}
export function split(rows,kind,t){
  if(kind==='forward')return rows.filter(q=>q.n<t.n)
  if(kind==='repeat'){
    assert.equal(t.rep,2)
    return rows.filter(q=>q.rep===1)
  }
  if(kind==='group')return rows.filter(q=>q.group!==t.group)
  throw Error('Unknown map split')
}
function predict(rows,kind){
  return rows.filter(t=>kind!=='repeat'||t.rep===2).map(t=>{
    const history=split(rows,kind,t)
    assert.ok(!history.some(u=>t.i===u.i||u.terrain===t.terrain))
    const routes=picks(history,t)
    if(kind==='forward')eq(routes.old,t.old)
    return {i:t.i,seat:t.seat,trained:history.length,train:digest(history.map(q=>q.i)),routes}
  })
}
export function summarize(rows,choices,k){
  const s={n:rows.length,base:0,wins:0,timeout:0,rescued:0,dropped:0,takeovers:0,
    arms:{},search:0,missFixed:0,gainFixed:0,rescuedByPair:0,anyWin:0}
  for(const t of rows){
    const q=choices.find(c=>c.i===t.i&&c.seat===t.seat)
    const {live,pair}=q.routes[k],a=t.outcomes,b=a.base,y=a[live]
    assert.ok(pair.length===2&&new Set(pair).size===2&&pair.every(u=>arms.includes(u)))
    const hit=pair.some(u=>a[u].win),ref=fixed.some(u=>a[u].win)
    s.base+=+b.win;s.wins+=+y.win;s.timeout+=+y.timeout
    s.rescued+=+(!b.win&&y.win);s.dropped+=+(b.win&&!y.win);s.takeovers+=+(live!=='base')
    s.arms[live]=(s.arms[live]??0)+1
    s.search+=+hit;s.gainFixed+=+(hit&&!ref);s.missFixed+=+(!hit&&ref)
    s.rescuedByPair+=+(!b.win&&hit);s.anyWin+=+Object.values(a).some(y=>y.win)
  }
  eq(s.wins,s.base+s.rescued-s.dropped)
  return s
}
function evaluate(rows,choices){
  const sample=rows.filter(t=>choices.some(q=>t.i===q.i&&t.seat===q.seat))
  eq(sample.length,choices.length)
  const subset=xs=>Object.fromEntries(['base','old',...methods].map(k=>[k,summarize(xs,choices,k)]))
  const by=f=>Object.fromEntries([...Map.groupBy(sample,f)].map(([k,v])=>[k,subset(v)]))
  return {all:subset(sample),town:by(t=>t.x.limited?'limited':'open'),players:by(t=>t.x.players),
    strata:by(t=>t.x.players+'/'+(t.x.limited?'limited':'open'))}
}
export function data(){
  const d=get(input,'summary'),rows=get(input,'rows')
  eq([digest(d),digest(rows),d.split,rows.length],[source,d.rows,'search',48])
  eq(new Set(rows.map(t=>t.group)).size,24)
  for(const ts of Map.groupBy(rows,t=>t.group).values())eq(ts.map(t=>t.rep),[1,2])
  eq(new Set(rows.map(t=>t.i)).size,48)
  return rows
}
export function readModel(){
  const t=get(root,'summary'),release=get(root,'model')
  eq([get(root,'plan'),t.plan,digest(release),release.kind],[spec,digest(spec),t.model,spec.primary])
  return release
}
export function actor(model){
  return (M,ctx,base,record=()=>{})=>launch(M,ctx,base,record,x=>decide(model,x).live)
}
export function run(verify=false){
  const rows=data(),reports={},picks={}
  save(root,'plan',spec,verify)
  for(const k of ['forward','repeat','group']){
    const choices=predict(rows,k)
    save(root,k,choices,verify)
    picks[k]=digest(choices)
    reports[k]=evaluate(rows,choices)
    console.log(k,JSON.stringify(Object.fromEntries(Object.entries(reports[k].all).map(([k,s])=>
      [k,[s.wins,s.timeout,s.rescued,s.dropped,s.takeovers,s.search,s.rescuedByPair]]))))
  }
  const model=fit(rows)
  save(root,'model',model,verify)
  const end={plan:digest(spec),model:digest(model),picks,reports}
  save(root,'summary',end,verify)
  eq(readModel(),model)
  console.log(root,digest(end))
  return end
}
if(import.meta.main)run(process.argv.includes('--verify'))
