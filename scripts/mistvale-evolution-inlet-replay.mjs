import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {load} from './mistvale-evolution-inlet-fit.mjs'
import {fill} from './mistvale-evolution-inlet-complete.mjs'
import {arms,fitSearch,attempt} from './mistvale-evolution-inlet-learn.mjs'
import {train,run} from './mistvale-evolution-inlet-residual.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
const count=(rows,f)=>rows.filter(f).length
export function compare(history,test){
  const search=fitSearch(history),model=train(history)
  assert.ok(history.every(t=>t.index<=model.through))
  const seen=new Set(history.map(t=>t.i))
  const rows=test.filter(t=>t.gate).map(t=>{
    const {i,index,seat,players,gate,results}=t,p=results.prior
    assert.ok(index>model.through&&!seen.has(i))
    const read=()=>{const paid=new Set()
      return a=>{assert.ok(arms.includes(a)&&!paid.has(a)&&paid.size<2)
        paid.add(a)
        return results[a]
      }
    }
    const route=fixed=>{
      const r=attempt(search,gate.x,p,read(),fixed)
      return {first:r.log[0].arm,second:r.log[1].arm,label:r.log[0].label,improved:r.improved}
    }
    const fixed=route(true),dynamic=route(false)
    if(t.fixed)for(const [k,v] of Object.entries({fixed,dynamic})){
      assert.deepEqual([v.first,v.second,v.improved],[...t[k].log.map(a=>a.arm),t[k].improved])
    }
    const residual=run(model,gate.x,p,read())
    const possible=arms.filter(a=>improves(p,results[a]))
    return {index,i,seat,players,won:p.win,possible,fixed,dynamic,residual}
  })
  const stats=xs=>{
    const score=k=>({first:count(xs,t=>t[k].label==='gain'),gain:count(xs,t=>t[k].improved),
      rescued:count(xs,t=>!t.won&&t[k].improved),winBetter:count(xs,t=>t.won&&t[k].improved),
      added:count(xs,t=>!t.fixed.improved&&t[k].improved),lost:count(xs,t=>t.fixed.improved&&!t[k].improved)})
    return {active:xs.length,won:count(xs,t=>t.won),possible:count(xs,t=>t.possible.length),
      fixed:score('fixed'),dynamic:score('dynamic'),residual:score('residual'),
      rerouted:count(xs,t=>t.residual.replaced),changePair:count(xs,t=>t.residual.changedPair)}
  }
  return {rows,model,stats:stats(rows)}
}
export function replay(verify=false){
  const groups=[load(151,162),load(163,174),fill()]
  const plan={revision:version([...sources('mistvale-evolution-inlet-replay.mjs')]),split:'search',
    sources:groups.map(({hash,key})=>({hash,key})),budget:2}
  const key=digest(plan),dir=join(home,'replay',key)
  const epochs=[1,2].map(j=>compare(groups.slice(0,j).flatMap(g=>g.rows),groups[j].rows))
  const rows=epochs.flatMap(e=>e.rows),models=epochs.map(e=>e.model)
  const csv=[['batch','map','seat','players','won','fixed1','fixed2','fixedGain','dynamic1','dynamic2','dynamicGain','residual1','residual2','residualGain','allGains']]
  for(const t of rows)csv.push([t.index,t.i,t.seat,t.players,+t.won,...['fixed','dynamic','residual']
    .flatMap(k=>[t[k].first,t[k].second,+t[k].improved]),t.possible.join('|')])
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'models',models,verify)
  const summary={key,hash:digest(rows),models:digest(models),result:epochs.map(e=>e.stats),csv:table(dir,'choices',csv,verify)}
  write(dir,'summary',summary,verify)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(replay(process.argv.includes('--verify'))))
