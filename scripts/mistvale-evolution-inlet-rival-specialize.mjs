// Retrospective SEARCH-only diagnostic. Do not promote from these outcomes.
// Compute the fit/check comparison before refitting on the whole scope.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {constants,setPriority} from 'node:os'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {train,assess,heads} from './mistvale-evolution-inlet-rival-learn.mjs'
import {best,predict} from './mistvale-evolution-inlet-rival-model.mjs'

const data=join(home,'rival-data/72940b6a657525f8f09318c3f636059cbd6ad92f05d929bee02215ff653226ff')
const fit=join(home,'rival-fit/5735deaecfaccc64be730f3465f14851c41c1395de461dd0471926ae6d23f5d3')
const panel=join(home,'rival-panel/2c9dee48f51be27c52b41c46579f85220c33c01f09efeeee9e5cb069a9b4dcd0')
const out=join(home,'rival-specialize')
const eq=assert.deepEqual
const count=(rows,f)=>rows.filter(f).length
const eligible=m=>m.n>2&&m.rule==='leaders'&&!m.limited
const seats=maps=>maps.flatMap(m=>m.rows)
const size=maps=>({maps:maps.length,seats:seats(maps).length})
function inputs(){
  const source=get(data,'plan'),plan=get(fit,'plan'),proof=get(fit,'summary')
  eq([source.revision,source.split,source.first,source.fitThrough,source.last],
    [basename(data),'search',184,202,210])
  eq([plan.revision,plan.split,plan.penalty,plan.source,proof.plan],
    [basename(fit),'search',3,digest(source),digest(plan)])
  eq(digest(proof),'94b7fdb5077c5f0fb533d8204b02f832a4e9545b46d92abe7c0cc5c5ea793bfa')
  const prior=get(fit,'initial'),report=get(fit,'report')
  eq([digest(prior),digest(report)],[proof.initial,proof.report])
  const past=[],review=[],terrain=new Set(),ids=new Set()
  let chain=digest(source)
  for(let index=184;index<=210;index++){
    const page=get(data,'page-'+index)
    eq([page.index,page.chain,page.maps.length],[index,chain,36])
    for(const m of page.maps){
      assert.ok(!terrain.has(m.terrain)&&!ids.has(m.i))
      terrain.add(m.terrain);ids.add(m.i)
      if(!eligible(m))continue
      eq(m.rows.length,m.n)
      const subset=index<=202?past:review
      subset.push(m)
    }
    chain=digest(page)
  }
  eq([chain,get(data,'summary')],[proof.source,{total:2916,chain}])
  eq([size(past),size(review)],[{maps:76,seats:266},{maps:32,seats:112}])
  eq(assess(prior,review),report.open)
  return {past,review,prior,proof,terrain,penalty:plan.penalty}
}
function forecast(model,r,head){
  const {p,none}=predict(model[head],r.choices),i=best(p)
  return {rank:i,call:p[i]>none?i:-1,p,none}
}
function classification(model,rows,head){
  const z={positive:0,correctRank:0,correctCall:0,missed:0,wrongTarget:0,negative:0,falseAlarm:0,correctNone:0}
  for(const r of rows){
    const y=r[head],{rank,call}=forecast(model,r,head)
    assert.ok(r.choices.length>=2&&y>=-1&&y<r.choices.length)
    if(y===-1){
      z.negative++
      z[call===-1?'correctNone':'falseAlarm']++
    }else{
      z.positive++
      z.correctRank+=+(y===rank)
      z[y===call?'correctCall':call===-1?'missed':'wrongTarget']++
    }
  }
  return z
}
function reviewModels(prior,initial,maps){
  const rows=seats(maps)
  const measure=model=>{
    const report=assess(model,maps)
    for(const h of heads){
      const table=classification(model,rows,h)
      eq([table.positive,table.correctRank,table.correctCall+table.correctNone],
        [report[h].events,report[h].predicted,report[h].correct])
      report[h].table=table
    }
    return report
  }
  const changed={}
  for(const h of heads){
    const z=changed[h]={}
    for(const r of rows){
      const tag=model=>{
        const {call}=forecast(model,r,h)
        if(r[h]===-1)return call===-1?'none':'falseAlarm'
        return call===-1?'missed':call===r[h]?'hit':'wrong'
      }
      const k=tag(prior)+'->'+tag(initial)
      z[k]=(z[k]??0)+1
    }
  }
  return {broad:measure(prior),specialized:measure(initial),changed}
}
function panelRows(broad,specialized,seen){
  const plan=get(panel,'plan'),rows=[]
  eq([plan.split,plan.revision],['search',basename(panel)])
  let chain=digest(plan),extra=0
  for(let j=0;j<=90;j++){
    const z=get(panel,'closed-'+j),{page}=z
    eq([z.j,z.chain],[j,chain])
    chain=digest(z)
    if(!page){eq([z.key,z.count],[null,extra]);continue}
    const ticket=get(join(panel,'map-'+j),'ticket'),{m,view,arm}=ticket
    eq([digest(ticket),ticket.j,ticket.chain,ticket.source,ticket.arm],
      [z.key,j,z.chain,z.source,page.n===3?'marksman':'pair'])
    eq([page.i,page.terrain,page.n,page.rows.length],[m.i,m.terrain,m.players,m.players])
    assert.ok(eligible(page)&&!seen.has(m.terrain))
    seen.add(m.terrain)
    eq({...page,rows:page.rows.map(({ys,base,links,...r})=>r)},view)
    for(const r of page.rows){
      const {choices,seat}=r
      // No outcome or none threshold enters these forced target choices.
      const before=forecast(broad,r,'threat'),after=forecast(specialized,r,'threat')
      const picks={original:0,initiative:best(choices.map(t=>-((seat+t.side)%page.n))),
        distance:best(choices.map(t=>-t.x[20])),broad:before.rank,specialized:after.rank}
      eq([r.links.length,r.ys.length,choices.length],[page.n-1,page.n-1,page.n-1])
      for(const y of [r.base,...r.ys]){
        eq(y.win,y.winner===seat)
        assert.ok(y.actions>0&&y.hash.length===64)
      }
      extra+=r.ys.length-1
      const wins=Object.fromEntries(Object.entries(picks).map(([k,i])=>[k,r.ys[i].win]))
      rows.push({j,seat,arm,n:page.n,picks,wins,base:r.base.win,threat:r.threat,before,after,
        oldSide:choices[picks.broad].side,newSide:choices[picks.specialized].side})
    }
    eq(z.count,extra)
  }
  eq(chain,'fe5f15423c340447deec041c1c78701f34b879530131c22efb9bbb68fc1908be')
  eq([extra,rows.length,new Set(rows.map(t=>t.j)).size],[63,39,11])
  return {chain,rows}
}
function tally(rows){
  const targets=Object.keys(rows[0].picks)
  const wins=Object.fromEntries(targets.map(k=>[k,count(rows,t=>t.wins[k])]))
  const hits=Object.fromEntries(targets.map(k=>[k,count(rows,t=>t.picks[k]===t.threat)]))
  return {maps:new Set(rows.map(t=>t.j)).size,seats:rows.length,baseline:count(rows,t=>t.base),
    events:count(rows,t=>t.threat>=0),hits,wins,
    rerouted:count(rows,t=>t.newSide!==t.oldSide),
    saved:count(rows,t=>!t.wins.broad&&t.wins.specialized),
    lost:count(rows,t=>t.wins.broad&&!t.wins.specialized)}
}
export function specialize(){
  const {past,review,prior,proof,terrain,penalty}=inputs()
  const initial=train(past,penalty),historical=reviewModels(prior,initial,review)
  const full=past.concat(review),model=train(full,penalty)
  const broad=get(fit,'model')
  eq(digest(broad),proof.model)
  const {chain,rows}=panelRows(broad,model,terrain)
  const summary={split:'search',retrospective:true,promotion:false,penalty,source:proof.source,
    fit:[184,202],review:[203,210],refit:[184,210],training:size(past),full:size(full),
    initial:digest(initial),model:digest(model),broadInitial:proof.initial,broadModel:proof.model,historical,
    panel:{range:[0,90],chain,all:tally(rows),three:tally(rows.filter(t=>t.n===3)),
      four:tally(rows.filter(t=>t.n===4)),rows}}
  return {summary,initial,model}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const archive=specialize()
  if(process.argv[2]==='--verify'){
    for(const [key,value] of Object.entries(archive))eq(digest(get(out,key)),digest(value))
    console.log(digest(archive.summary))
  }else console.log(JSON.stringify(archive))
}
