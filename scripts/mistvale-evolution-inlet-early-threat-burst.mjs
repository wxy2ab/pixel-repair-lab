// Post-hoc explanation, never a feature of the observer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as duel} from './mistvale-evolution-inlet-early-threat-duel.mjs'
import {root} from './mistvale-evolution-inlet-early-threat-report.mjs'

export function bursts(verify=false){
  const plan=get(duel,'plan'),archive=get(duel,'complete'),stats=get(root,'summary')
  assert.equal(digest(archive),stats.duel)
  const rows=[]
  for(const stage of stages(plan.first,plan.last)){
    const batch=get(duel,'batch-'+stage.index)
    assert.deepEqual([digest(batch),batch.source],[archive.pages[stage.index-plan.first],stage.grid])
    for(const m of batch.rows)for(const t of m.observations.filter(t=>t.lost)){
      const {one,link}=artifact(stage,stage.rows.findIndex(t=>t.i===m.i),'base')
      assert.equal(link,m.link)
      const {trace,result}=one.data
      assert.deepEqual(trace[t.offset].slice(0,2),[t.seat,t.round])
      assert.equal(trace[t.offset][2].kind,'end')
      const tail=trace.slice(t.offset+1)
      assert.ok(tail.every(([k])=>k!==t.seat))
      const hits=tail.filter(([,,a])=>a.target===t.id&&a.kind==='attack').map(([,,a])=>a.id)
      const items=tail.filter(([,,a])=>a.kind==='use').map(([,,a])=>a.item)
      const orders=tail.filter(([,,a])=>a.kind==='order').map(([,,a])=>a.order)
      rows.push({split:stage.index<=plan.trainEnd?'fit':stage.index<=plan.calibrateEnd?'calibration':'check',
        index:stage.index,i:t.i,seat:t.seat,round:t.round,out:result.outAt[t.seat],distance:t.end.nearest,
        now:t.end.now,tailwind:items.filter(k=>k==='tailwind').length,items,orders,hits,link})
    }
  }
  const report={revision:digest(readFileSync(new URL(import.meta.url),'utf8')),parent:digest(stats),rows}
  save(root,'bursts-'+report.revision,report,verify)
  return report
}
if(import.meta.main){
  const {rows,revision}=bursts(process.argv[2]==='--verify')
  console.log(JSON.stringify({revision,n:rows.length,unseen:rows.filter(t=>!t.now&&t.split==='check').map(t=>[t.i,t.distance,t.tailwind,t.orders])}))
}
