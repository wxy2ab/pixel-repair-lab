// Offline only. Each chosen package is evaluated on all 2/3/4-player
// rotations. No branch result is given to a controller or used for sampling.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {setup,names,indices,summarize,detail} from './mistvale-evolution-harbor-limited-games.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {improve} from './mistvale-evolution-toll-learn.mjs'
const revision=version([import.meta.url,'mistvale-evolution-harbor-limited-games.mjs',
  'mistvale-evolution-toll-learn.mjs'])
// The frozen rollout's direct flank stores axis=-0 in memory. JSON records
// the same movement as 0. Validate the serialized plan and its content key.
export function book(n=6){
  assert.ok(Number.isInteger(n)&&n>=1&&n<=indices.length)
  const db=setup(),{key,dir}=db,folder=join(dir,'through-'+n)
  const plan=get(dir,'plan')
  assert.equal(digest(plan),key)
  assert.deepEqual(plan,JSON.parse(JSON.stringify(db.plan)))
  const rows=get(folder,'rows'),summary=get(folder,'summary')
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  const id=t=>[t.index,t.i,t.seat,t.players,t.terrain,t.results.base]
  assert.deepEqual(rows.map(id),plan.tasks.slice(0,n*9).map(({t})=>[t.index,t.i,t.seat,t.players,t.terrain,t.source]))
  return {...db,plan,summary,rows}
}
const count=(xs,f)=>xs.filter(f).length
const nwin=t=>count(names,a=>t.results[a].win)
export function independent(row){
  const {index,players,town,fog,results:{base}}=row
  return {index,players,town,fog,won:base.win}
}
export function ranking(previous,x,local){
  assert.ok(previous.every(t=>t.index<x.index))
  const prior=previous.filter(t=>t.results.base.win===x.won)
  return names.map(name=>{
    let weight=0,hits=0
    for(const t of prior){
      const w=local?(t.players===x.players?1:.4)*((t.town===1)===(x.town===1)?1:.5)*(t.fog===x.fog?1:.8):1
      weight+=w
      hits+=w*improve(t.results.base,t.results[name])
    }
    return {name,weight,hits,value:(hits+1)/(weight+4)}
  }).sort((a,b)=>b.value-a.value).map(t=>t.name)
}
export function sample(row,previous){
  const x=independent(row),{base}=row.results
  const choices={fixed:names,earlier:ranking(previous,x,false),similar:ranking(previous,x,true)}
  const result={}
  for(const [k,order] of Object.entries(choices)){
    const j=order.findIndex(name=>improve(base,row.results[name]))
    result[k]={order,first:j<0?null:j+1}
  }
  return {index:x.index,i:row.i,seat:row.seat,won:base.win,result}
}
export function profile(rows){
  const n=rows.length,seen=Object.fromEntries(['fixed','earlier','similar'].map(k=>{
    const reach=(t,budget)=>t.result[k].first!==null&&t.result[k].first<=budget
    return [k,[1,2,3].map(budget=>({
      budget,n,improved:count(rows,t=>reach(t,budget)),
      rescued:count(rows,t=>!t.won&&reach(t,budget)),
      refined:count(rows,t=>t.won&&reach(t,budget)),
      attempts:rows.reduce((s,t)=>s+Math.min(t.result[k].first??3,budget),0)
    }))]
  }))
  assert.equal(new Set(Object.values(seen).map(t=>t[2].improved)).size,1)
  return {n,won:count(rows,t=>t.won),seen}
}
const groups=(xs,f,agg)=>Object.fromEntries([...Map.groupBy(xs,f)].map(([k,g])=>[k,agg(g)]))
export function seatCounts(rows){
  const n=rows.length
  const wins=names.map(a=>count(rows,t=>t.results[a].win))
  return {n,base:count(rows,t=>t.results.base.win),wins,
    frequency:[0,1,2,3].map(k=>count(rows,t=>nwin(t)===k)),
    sameSupply:count(rows,t=>new Set(names.map(a=>t.trials[a].effect.supply)).size===1),
    divergent:count(rows,t=>nwin(t)>0&&nwin(t)<3),
    saved:count(rows,t=>!t.results.base.win&&nwin(t)>0),
    lost:count(rows,t=>t.results.base.win&&!nwin(t))}
}
function impact(row,arm,dir){
  const {i,seat,index,players,town}=row,record=row.trials[arm],q=record.choice.q
  const path=arm+'/'+i+'-'+seat+'.json.gz'
  const {request,link,game}=packed(join(dir,path))
  assert.equal(record.request,request)
  assert.equal(link,record.link)
  assert.equal(link,digest([request,game]))
  const {trace,hash}=game.data
  assert.equal(hash,row.results[arm].hash)
  assert.deepEqual(detail(game.data,seat,q,game.log),record.effect)
  const own=trace.filter(([k])=>k===seat)
  const costs=own.filter(([,r,a])=>r<q.launch&&a.kind==='economy')
  const qty=(op,type)=>count(costs,([,,a])=>a.op===op&&(!type||a.type===type))
  const winds=own.filter(([,,a])=>a.kind==='use'&&a.item==='tailwind')
  const boosted=game.log.filter(t=>t.reason==='wind')
  const use=winds[0]?.[1]??null
  const strikes=use?own.filter(([,r,a])=>r===use&&a.kind==='attack'):[]
  // Count actual attacks, never a move toward a planned shot. A lord
  // identified only by a fallback command is outside this diagnostic.
  const targets=new Set(game.log.filter(t=>t.round===q.launch&&
    ['opening','second'].includes(t.reason)).map(t=>t.target))
  const launch=own.filter(([,r,a])=>r===q.launch&&a.kind==='attack')
  const focused=launch.filter(([,,a])=>targets.has(a.target))
  const exits=game.data.result.outAt.filter((r,k)=>k!==seat&&r===q.launch).length
  return {index,i,seat,players,town,arm,path,link,hash,won:row.results[arm].win,launch:q.launch,
    first:record.first?.round??null,priceOrders:costs.length,crafted:qty('craft','tailwind'),
    upgrades:qty('upgrade'),hired:count(own,([,r,a])=>r<q.launch&&a.kind==='hireHero'),
    recruited:count(own,([,r,a])=>r<q.launch&&a.kind==='recruit'),
    reached:record.effect.reached,wind:use,issued:boosted.length,firstIssued:boosted[0]?.round??null,
    strikes:strikes.length,attackers:new Set(strikes.map(([,,a])=>a.id)).size,
    attacksAtLaunch:launch.length,focused:focused.length,
    leaders:new Set(focused.map(([,,a])=>a.target)).size,otherExitsAtLaunch:exits,
    last:record.effect.last,repairs:record.repairs}
}
function totals(xs){
  const f=pred=>[count(xs,t=>pred(t)&&t.won),count(xs,pred)]
  return {all:f(()=>true),changed:f(t=>t.first!==null),uncrafted:f(t=>!t.crafted),late:f(t=>!t.reached),
    planned:f(t=>t.firstIssued===t.launch),later:f(t=>t.firstIssued>t.launch),never:f(t=>!t.issued),
    wind:f(t=>!!t.wind),strike:f(t=>t.strikes>0),joint:f(t=>t.attackers>1),
    targeted:f(t=>t.focused>0),multiple:f(t=>t.leaders>1),removed:f(t=>t.otherExitsAtLaunch>0),
    repairs:f(t=>!!t.repairs)}
}
export function run(through=6,verify=false){
  const {dir,key,rows,summary}=book(through)
  const prior=[]
  for(let k=1;k<=through;k++){
    const path=join(dir,'through-'+k),r=get(path,'rows'),s=get(path,'summary')
    assert.equal(s.key,key)
    assert.equal(s.hash,digest(r))
    assert.deepEqual(r,rows.slice(0,k*9))
    const current=r.slice(-9)
    assert.equal(new Set(current.map(t=>t.terrain)).size,3)
    assert.ok(current.every(t=>t.index===indices[k-1]))
    prior.push({index:indices[k-1],hash:digest(current),...summarize(current)})
    assert.deepEqual(prior,s.passes)
  }
  assert.deepEqual(summary.all,summarize(rows))
  const trials=rows.flatMap(t=>names.map(a=>impact(t,a,dir)))
  const walk=rows.filter(t=>t.index!==indices[0]).map(t=>sample(t,rows.filter(r=>r.index<t.index)))
  const plan={revision,source:key,hash:summary.hash,through,method:'Static 3-way paired comparison + forward-only historical search ordering after first batch'}
  const receipt=digest(plan),folder=join(dir,'review-'+receipt)
  const body={receipt,plan,impacts:digest(trials),walk:digest(walk),seats:seatCounts(rows),
    byBatch:groups(rows,t=>t.index,seatCounts),byPlayers:groups(rows,t=>t.players,seatCounts),
    totals:totals(trials),byArm:groups(trials,t=>t.arm,totals),
    byPlayersTrials:groups(trials,t=>t.players,totals),
    byCap:groups(trials,t=>t.town===1?'strict':'modest',totals),online:profile(walk)}
  for(const [k,v] of Object.entries({plan,trials,walk,summary:body}))write(folder,k,v,verify)
  const columns=Object.keys(trials[0]),file=join(folder,'trials.csv')
  const csv=[columns,...trials.map(t=>columns.map(k=>t[k]))].map(r=>r.join(',')).join('\n')+'\n'
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  console.log(JSON.stringify({receipt,seats:body.seats,totals:body.totals,online:body.online}))
  return {folder,body}
}
if(import.meta.main)run(Number(process.argv[2]??6),process.argv.includes('--verify'))
