// Regression targets for three different questions, always learned
// on complete earlier maps. Shared execution aliases yield one label.
import assert from 'node:assert/strict'
import {alternatives,features,choose} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

export function samples(c,{first,results,from,players}){
  const keys=alternatives(first),b=results.shoal
  return keys.map(k=>{
    assert.equal(from[k],k)
    const y=results[k]
    return {v:features(c,first,k),w:3/players/keys.length,won:b.win,
      delta:Number(y.win)-Number(b.win),better:+improves(b,y)}
  })
}
export function fit(history){
  const won=history.filter(q=>q.won),lost=history.filter(q=>!q.won)
  function learn(rows,target){
    if(rows.length<24||rows.filter(t=>target(t)!==0).length<4)return null
    return ridge(rows,14,t=>[target(t)])[0]
  }
  return {samples:history.length,live:learn(history,t=>t.delta),
    rescue:learn(lost,t=>t.better),refine:learn(won,t=>t.better)}
}
export function decisions(model,c,first,baselineWon){
  const opts=alternatives(first)
  return {
    live:choose(model,c,first),fixed:opts[0]??'shoal',
    search:choose(model,c,first,baselineWon?'refine':'rescue')
  }
}
export function report(records){
  const by={}
  for(const k of ['shoal','trade','protect','live','fixed','search']){
    const stats=by[k]={changed:0,won:0,timeout:0,gain:0,loss:0,better:0,refined:0,commands:0}
    for(const {results,routes,from} of records){
      const action=routes[k],original=results.shoal,y=results[action]
      const changed=action!=='shoal'&&from[action]!=='shoal'
      stats.changed+=+changed
      stats.commands+=changed?y.actions:0
      stats.won+=+y.win
      stats.timeout+=+y.timeout
      stats.gain+=+(!original.win&&y.win)
      stats.loss+=+(original.win&&!y.win)
      stats.better+=+improves(original,y)
      stats.refined+=+(original.win&&improves(original,y))
    }
  }
  return {n:records.length,by}
}
