import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {replayEnds} from './mistvale-evolution-inlet-corridor-round.mjs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as model,readModel} from './mistvale-evolution-inlet-corridor-fit.mjs'
import {defend,actor} from './mistvale-evolution-inlet-corridor-guard.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import assert from 'node:assert/strict'
import {join} from 'node:path'

export function load(){
  const watch=readModel(),t=get(model,'ticket'),heads=get(model,'heads')
  assert.deepEqual([watch.hurt.kind,watch.killed.kind,digest(heads)],['approach','approach',t.heads])
  const route={hurt:heads.hurt.path,killed:heads.killed.path,threshold:t.evaluation.killed.path.threshold,damage:t.evaluation.hurt.path.threshold}
  return {watch,route}
}
export function run(n,mode){
  const db=readLedger(),M=native(),undo=installKnownForts(M),mask=protectedView(M),models=load()
  try{
    const proofs=[]
    for(const r of db.records.filter(t=>t.seat===0).slice(0,n)){
      const data=db.trace(r.i,r.seat,r.traces[0].hash).data
      const rows=replayEnds(M,mask,r.map,data,(P,v)=>{
        const choices={}
        for(const arm of ['watch','route']){
          const records=[]
          const chosen=defend(P,v,{held:new Set()},e=>records.push(e),models[arm])
          choices[arm]={records,chosen:chosen??null}
        }
        return choices
      },7,14)
      const summary={i:r.i}
      for(const arm of ['watch','route']){
        const all=rows.filter(t=>t.x[arm].chosen),hits=all.filter(t=>t.killed).length
        summary[arm]=[all.length,hits]
        if(mode==='--play'&&all.length){
          const trip=all[0]
          const {data:run,orders}=game(M,mask,r.map,trip.seat,actor(models,arm))
          assert.deepEqual([run.trace.slice(0,trip.offset),orders[trip.seat][0].offset,orders[trip.seat][0].action],
            [data.trace.slice(0,trip.offset),trip.offset,trip.x[arm].chosen.action])
          summary[arm].push(terminal(run,trip.seat).win)
          proofs.push({i:r.i,arm,seat:trip.seat,offset:trip.offset,hash:run.hash,orders:orders[trip.seat]})
        }
      }
      console.log(JSON.stringify(summary))
    }
    if(proofs.length)save(join(home,'corridor-inspect'),digest(proofs),proofs)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(Number(process.argv[2]??1),process.argv[3])
