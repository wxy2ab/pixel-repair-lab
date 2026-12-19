// Supervise with actual damage events and death before the next
// activation. Fit equal-weight maps. Pick the risk head and the alert
// threshold on the middle four batches only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {measure} from './mistvale-evolution-inlet-bastion-alert.mjs'
import {solve} from './mistvale-evolution-inlet-bastion-stable.mjs'
import {families,vector,risk} from './mistvale-evolution-inlet-corridor-view.mjs'
const input=join(home,'corridor-danger','642a5d325aab960149072355a441be918f27df25ef959e321a9a9ebd7e0f4bdd')
const revision=digest(['corridor-fit','corridor-view','bastion-sense','bastion-stable','bastion-alert','pivot-train'].map(k=>
  readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'corridor-fit',revision)
export const labels=['hurt','killed']
const eq=assert.deepEqual
export function bank(){
  const p=get(input,'plan'),s=get(input,'summary')
  eq([p.split,s.plan,p.from,p.to,p.window,s.pages.length],['search',digest(p),184,210,[7,14],27])
  const maps=new Set(),land=new Set(),batches=[]
  for(let index=184;index<=210;index++){
    const page=get(input,'batch-'+index)
    eq([index,digest(page),p.revision,page.hash,page.rows.length],[page.index,s.pages[index-184],page.revision,digest(page.rows),12])
    for(const g of page.rows){
      assert.ok(g.points.length&&!maps.has(g.i)&&!land.has(g.terrain))
      maps.add(g.i);land.add(g.terrain)
      eq(new Set(g.points.map(t=>t.round+'/'+t.seat)).size,g.points.length)
      for(const t of g.points){
        eq([t.i,t.x.base.round,t.x.base.players],[g.i,t.round,g.players])
        assert.ok(t.damage>=0&&[0,1].includes(t.killed)&&t.seat<g.players)
      }
    }
    batches.push(page.rows)
  }
  return {source:digest(s),train:batches.slice(0,17).flat(),cal:batches.slice(17,21).flat(),test:batches.slice(21).flat()}
}
export function fit(history,kind,label){
  assert.ok(labels.includes(label))
  const rows=history.flatMap(g=>g.points.map(t=>({v:vector(kind,t.x),mass:24/g.points.length,
    y:label==='hurt'?+(t.damage>0):t.killed})))
  const {w,path}=solve(rows)
  return {model:{kind,w},path}
}
export function compare(groups,heads,label,cut={}){
  const rows=groups.flatMap(g=>g.points.map(({i,seat,round,damage,killed,x})=>({
    i,seat,round,hits:label==='hurt'?+(damage>0):killed,damage,killed,
    scores:Object.fromEntries(families.map(k=>[k,risk(heads[k],x)]))
  })))
  const report={}
  for(const k of families){
    const s=measure(rows,k)
    const threshold=cut[k]??rows.map(t=>t.scores[k]).sort((a,b)=>b-a)[s.quota-1]
    const alarms=rows.filter(t=>t.scores[k]>=threshold)
    report[k]={...s,threshold,alerts:alarms.length,caught:alarms.filter(t=>t.hits>0).length}
  }
  return {rows,report}
}
export function build(train,cal){
  const heads={},paths={},evaluation={},primary={}
  for(const label of labels){
    heads[label]={};paths[label]={}
    for(const k of families){
      const {model,path}=fit(train,k,label)
      heads[label][k]=model;paths[label][k]=path
    }
    const {report}=compare(cal,heads[label],label)
    evaluation[label]=report
    primary[label]=families.slice().sort((a,b)=>report[a].logLoss-report[b].logLoss)[0]
  }
  return {heads,paths,evaluation,primary}
}
export function run(verify=false){
  const {source,train,cal,test}=bank()
  const plan={split:'search',usage:'retrospective',revision,source,train:[184,200],cal:[201,204],
    test:[205,210],criterion:'minimum calibration log loss',labels,families}
  save(root,'plan',plan,verify)
  const {heads,paths,evaluation,primary}=build(train,cal)
  save(root,'heads',heads,verify);save(root,'paths',paths,verify)
  const ticket={plan:digest(plan),heads:digest(heads),paths:digest(paths),evaluation,primary}
  save(root,'ticket',ticket,verify)
  const report={},events={}
  for(const label of labels){
    const cuts=Object.fromEntries(families.map(k=>[k,evaluation[label][k].threshold]))
    const held=compare(test,heads[label],label,cuts)
    report[label]=held.report;events[label]=held.rows
  }
  save(root,'events',events,verify)
  const summary={ticket:digest(ticket),events:digest(events),primary,report,maps:[train.length,cal.length,test.length]}
  save(root,'summary',summary,verify)
  console.log(root,primary)
  for(const [task,all] of Object.entries(report))console.log(task,JSON.stringify(all))
  return summary
}
export function readModel(){
  const ticket=get(root,'ticket'),heads=get(root,'heads')
  eq([digest(heads),digest(get(root,'plan')),get(root,'plan').split],[ticket.heads,ticket.plan,'search'])
  const {primary:p,evaluation:e}=ticket
  return {key:digest(ticket),hurt:heads.hurt[p.hurt],killed:heads.killed[p.killed],
    threshold:e.killed[p.killed].threshold,damage:e.hurt[p.hurt].threshold}
}
if(import.meta.main)run(process.argv.includes('--verify'))
