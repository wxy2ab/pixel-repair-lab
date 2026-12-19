import test from 'node:test'
import assert from 'node:assert/strict'
import {constants,setPriority} from 'node:os'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {read} from '../scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs'
import {root as raw} from '../scripts/mistvale-evolution-inlet-watchtower-trial.mjs'
import {phase,train,select,scorePage,report,snapshot,root} from '../scripts/mistvale-evolution-inlet-ladder-recheck.mjs'

setPriority(0,constants.priority.PRIORITY_LOW)
const eq=assert.deepEqual
const maps=get(raw,'plan').maps.slice(0,6),data=read(0)
test('the first five SEARCH pages reproduce sealed routes and every seat',()=>{
  const {summary,rows,tickets}=snapshot(),dir=join(root,digest(summary))
  eq(summary,get(dir,'summary'))
  eq([digest(rows),digest(tickets)],[digest(get(dir,'rows')),digest(get(dir,'tickets'))])
  eq(tickets.map(t=>t.samples),[0,17,35,53,70])
  eq(tickets.map(t=>t.model.ladder.n),tickets.map(t=>t.samples))
  eq([rows.length,new Set(rows.map(t=>t.i+'/'+t.seat)).size,summary.all.maps],[90,90,30])
  eq([summary.all.eligible,summary.all.by21],[80,76])
  eq(['shoal','trade','protect','watchtower','ladder'].map(k=>summary.all.by[k].won),[31,29,27,33,31])
  eq(summary.all.paired.watchtower.loss,2)
  for(const groups of [summary.byPlayers,summary.byPhase,summary.byPage]){
    const g=Object.values(groups)
    eq(g.reduce((n,v)=>n+v.n,0),rows.length)
    for(const k of Object.keys(summary.all.by))for(const stat of Object.keys(summary.all.by[k]))
      eq(g.reduce((n,v)=>n+v.by[k][stat],0),summary.all.by[k][stat])
  }
})
test('predictions ignore current outcomes, whole pages and alias links are required',()=>{
  const model=train([]),original=scorePage(0,model,maps,data.rows),other=structuredClone(data.rows)
  for(const t of other)for(const y of Object.values(t.results))y.win=!y.win
  eq(scorePage(0,model,maps,other).map(t=>t.selected),original.map(t=>t.selected))
  eq(report(original).by.ladder.changed,0)
  assert.throws(()=>scorePage(0,model,maps,other.slice(1)))
  const t=other.find(t=>t.from.protect==='trade')
  t.links.protect=digest('stale')
  assert.throws(()=>scorePage(0,model,maps,other))
})
test('the first opportunity may be used through round 21, never after it',()=>{
  const t=data.rows.find(r=>r.first?.picks.trade>=0),c=maps.find(m=>m.i===t.i).config
  const head={live:[1,...Array(32).fill(0)],margin:.04}
  const model={watchtower:head,ladder:head,delta21:head}
  const choose=round=>select(model,c,{...t.first,round})
  eq(choose(21).ladder,'trade')
  eq([choose(22).watchtower,choose(22).watchtower21,choose(22).ladder],['trade','shoal','shoal'])
  eq(select(model,c,null).ladder,'shoal')
  eq([9,10,19,20].map(round=>phase({round})),['early','middle','middle','late'])
  eq(phase(null),'none')
})
