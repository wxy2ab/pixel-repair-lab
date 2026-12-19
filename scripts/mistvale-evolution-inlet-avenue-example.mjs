import assert from 'node:assert/strict'
import {join} from 'node:path'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root} from './mistvale-evolution-inlet-avenue-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as older} from './mistvale-evolution-inlet-portfolio-extend.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
export function run(){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const replay=join(root,'replay'),log=get(replay,'traces'),report=get(replay,'report')
    const prior=get(join(older,'replay'),'traces'),last=get(older,'summary').reports.find(r=>r.name==='replay')
    assert.deepEqual([digest(log),digest(prior),digest(report)],[report.traces,last.report.traces,get(root,'summary').replay])
    const i=7465,seat=1,n=207,here=e=>e.hit&&e.i===i&&e.seat===seat
    assert.ok(!prior.polish.allocate.some(here))
    const winner=log.polish[report.selection.polish].find(here)
    const stamp=get(grid,'batch-'+n),dir=join(grid,''+n,stamp.grid)
    const plan=get(dir,'plan'),rows=get(dir,'rows')
    assert.deepEqual([digest(plan),digest(rows),plan.config.split],[stamp.grid,stamp.hash,'search'])
    const m=plan.maps.find(t=>t.i===i),j=rows.findIndex(t=>t.i===i&&t.seat===seat)
    const results={}
    for(const arm of ['base',winner.k]){
      const ref=artifact({dir,plan,grid:stamp.grid},j,arm)
      assert.equal(ref.link,rows[j].links[arm])
      const old=arm==='base'
      const {data}=game(M,mask,m,old?null:seat,old?null:actor(domain(m.config),arm,{}))
      const y=terminal(data,seat)
      assert.deepEqual([data.hash,data.repairs,y],[ref.one.data.hash,[],rows[j].results[arm]])
      assert.deepEqual(data.trace,ref.one.data.trace)
      const paid=data.trace.filter(([k,,a])=>k===seat&&['recruit','hireHero','economy'].includes(a.kind))
      results[arm]=y
      console.log(JSON.stringify({arm,i,seat,y,first:paid.slice(0,4)}))
    }
    assert.ok(improves(results.base,results[winner.k]))
    assert.equal(results[winner.k].hash,winner.hash)
  }finally{mask.close();undo()}
}
if(import.meta.main)run()
