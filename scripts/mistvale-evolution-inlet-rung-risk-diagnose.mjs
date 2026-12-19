// The four-class score can improve by predicting unchanged defeats while
// the actionable estimate (chance of rescue minus loss) gets worse.
import assert from 'node:assert/strict'
import {constants,setPriority} from 'node:os'
import {join} from 'node:path'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'

export function diagnostic(rows,tickets){
  const items=[],lost=[]
  let recoverable=0,declined=0
  for(const {b,i,seat,round,players,estimates,routes,results} of rows){
    const prior=tickets[b].prior.flips
    const keys=Object.keys(estimates),before=results.shoal,after=results[routes.risk]
    if(!before.win&&keys.some(k=>results[k].win)){
      recoverable++
      if(routes.risk==='shoal')declined++
    }
    if(before.win&&!after.win)lost.push({b,i,seat,round,arm:routes.risk,p:estimates[routes.risk],before,after})
    for(const k of keys){
      const p=estimates[k],delta=Number(results[k].win)-Number(before.win)
      items.push({w:3/players/keys.length,
        actual:[+(delta>0),+(delta<0),+(before.win&&results[k].win),+(!before.win&&!results[k].win),delta],
        predicted:[p.gain,p.loss,p.bothWon,p.bothLost,p.edge],prior:[...prior,prior[0]-prior[1]]})
    }
  }
  const weight=items.reduce((n,t)=>n+t.w,0)
  const mean=f=>weight?items.reduce((n,t)=>n+t.w*f(t),0)/weight:null
  const metrics=['gain','loss','bothWon','bothLost','edge'].map((k,j)=>[k,{
    observed:mean(t=>t.actual[j]),forecast:mean(t=>t.predicted[j]),
    error:mean(t=>(t.predicted[j]-t.actual[j])**2),prior:mean(t=>(t.prior[j]-t.actual[j])**2)
  }])
  return {alternatives:items.length,recoverable,declined,lost,metrics:Object.fromEntries(metrics)}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [mode,key]=process.argv.slice(2)
  assert.ok(['--verify','--write'].includes(mode))
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,'rung-risk',key),summary=get(dir,'summary')
  const rows=get(dir,'rows'),tickets=get(dir,'tickets')
  assert.deepEqual([digest(summary),summary.split,digest(rows),digest(tickets)],[key,'search',summary.rows,summary.tickets])
  const all=diagnostic(rows,tickets),after=diagnostic(rows.filter(t=>t.b>=summary.afterPriorStudy.skip),tickets)
  for(const [d,r] of [[all,summary],[after,summary.afterPriorStudy]]){
    assert.deepEqual([d.lost.length,d.alternatives],[r.all.by.risk.loss,r.brier.flips.n])
    if(d.alternatives){
      const total=Object.entries(d.metrics).reduce((n,[k,t])=>k==='edge'?n:n+t.error,0)
      assert.ok(Math.abs(total-r.brier.flips.model)<1e-10)
    }
  }
  save(dir,'diagnostics',{key,all,after},mode==='--verify')
  console.log(JSON.stringify({key,all:all.metrics.edge,after:after.metrics.edge}))
}
