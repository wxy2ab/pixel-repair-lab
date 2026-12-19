import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {home,digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {catalogue} from '../scripts/mistvale-evolution-inlet-advance-catalog.mjs'
import {identity} from '../scripts/mistvale-evolution-inlet-advance-retry-index.mjs'
import {pressure} from '../scripts/mistvale-evolution-inlet-advance-screen.mjs'
import {cross} from '../scripts/mistvale-evolution-inlet-advance-adapt.mjs'
import {policy,pairs,frame,arms,report,search,train} from '../scripts/mistvale-evolution-inlet-advance-cover.mjs'
import {root as cover} from '../scripts/mistvale-evolution-inlet-advance-cover-run.mjs'
import {root as replay} from '../scripts/mistvale-evolution-inlet-advance-revisit.mjs'
import {root} from '../scripts/mistvale-evolution-inlet-advance-audit.mjs'
const eq=assert.deepEqual

test('adaptive retries combine two failed approaches and deduplicate by physical seat',()=>{
  const db=catalogue(37,true)
  eq([db.summary.seats,db.summary.solved,db.summary.remaining,db.summary.unique],[192,146,46,1173])
  eq(db.samples.length,new Set(db.samples.map(s=>s.id)).size)
  const r=db.seat(432735,0)
  const successes=r.traces.filter(y=>y.win)
  eq(successes.map(y=>[y.rounds,y.losses]),[[22,12],[22,13]])
  eq(r.frontier,[successes[0].hash])
  for(const y of successes){
    const one=db.trace(identity(r.i,r.seat,y.hash))
    const steps=one.orders[0].map(t=>t.stage)
    assert.ok(steps.includes('command/conversion')&&steps.includes('command/screen'))
    eq(one.data.repairs,[])
  }
  eq(cross([{y:{win:true}}],[]),[])
  eq(db.seat(432615,1).traces.filter(y=>y.win).map(y=>[y.rounds,y.losses]),[[10,0],[13,3]])
})
test('separate the scheduling diagnostic from the final SEARCH block',()=>{
  const s=get(root,'summary'),plan=get(root,'plan')
  eq([plan.prefix,plan.afterBlock],[35,5])
  for(let b=1;b<=6;b++){
    const p=get(root,'block-'+b)
    eq([p.draft,digest(p)],[b<=5,s.pages[b-1]])
    for(const t of p.records)eq(t.traces.length,t.attempts.filter(a=>a.weight).length)
  }
  const sum=k=>s.reports.reduce((n,r)=>n+r[k],0)
  eq([sum('original'),sum('fixed'),sum('diverse'),sum('possible')],[5,7,7,7])
  eq([s.prospective.seats,s.prospective.possible],[16,0])
})
test('command-level revisions continue from the last accepted victory',()=>{
  const {row}=get(join(replay,'block-3','route-16'),'done')
  let parent=row.job.link
  const path=[[row.job.y.rounds,row.job.y.losses]]
  for(const r of row.attempts){
    eq(r.from,parent)
    if(r.accepted){
      eq(r.confirmed,true)
      path.push([r.after.rounds,r.after.losses]);parent=r.link
    }
  }
  eq(row.link,parent)
  eq(path.slice(0,5),[[35,57],[35,56],[35,55],[35,53],[30,35]])
})
test('cover chooses on public turn four and isolates the previous result to offline ranking',()=>{
  eq([pressure(2),pressure(6.5)],[1,0])
  assert.ok(pressure(3)<pressure(2)&&pressure(4)<pressure(3))
  const d=join(cover,'block-1'),model=get(d,'models')
  const {rows}=get(join(d,'432900'),'rows')
  eq(train([],[]),model)
  eq(report(rows),get(cover,'map-1').stats)
  for(const t of rows){
    eq(t.x.round,4)
    eq(frame(t.x),frame({...t.x,seed:123,win:true,result:'injected'}))
    eq(policy(model,t.x),'base')
    eq(search(model,t.x,t.base),t.picks.order)
    assert.throws(()=>frame({...t.x,round:6}))
    for(const a of arms)if(t[a].diff)assert.ok(t[a].diff.now[1]>=5+t.x.large+(a.endsWith('late')?2:0))
  }
  const bad={live:0,base:1,hits:0,fixed:1}
  const fit=train(rows,[bad,bad])
  eq([fit.pause,fit.reset],[true,true])
  eq(pairs.length,8)
  assert.ok(pairs.every(([a,b])=>a.endsWith('late')!==b.endsWith('late')))
})
