// Offline two-game budgets. Both policies run even on original wins,
// allowing measurement of regressions and alternative winning traces.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {readGames as duties} from './mistvale-evolution-duty-games.mjs'
import {readGames as reserves} from './mistvale-evolution-reserve-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {review} from './mistvale-evolution-duty-review.mjs'

export function prefer(original,other){
  if(original.win!==other.win)return other.win?other:original
  if(!original.win)return original
  if(original.rounds!==other.rounds)return original.rounds<other.rounds?original:other
  return original.losses<=other.losses?original:other
}
export function pairs(rows,options){
  const costs=Object.fromEntries(options.map(k=>[k,{games:rows.length*2,actions:0,different:0,
    gained:0,lostIfReplaced:0,shorter:0,sameLengthLowerLoss:0}]))
  const paired=rows.map(({i,seat,players,results})=>{
    const {shared}=results
    const out={}
    for(const k of options){
      const t=results[k],b=prefer(shared,t),c=costs[k]
      c.actions+=shared.actions+t.actions
      c.different+=+(shared.hash!==t.hash)
      c.gained+=+(!shared.win&&t.win)
      c.lostIfReplaced+=+(shared.win&&!t.win)
      c.shorter+=+(shared.win&&b.rounds<shared.rounds)
      c.sameLengthLowerLoss+=+(shared.win&&b.rounds===shared.rounds&&b.losses<shared.losses)
      out[k]=b
    }
    return {i,seat,players,results:out}
  })
  return {costs,stats:report(paired,options)}
}
export function budget({groups='14,15,16',verify=false}={}){
  const {folder,rows,summary}=review({groups,verify})
  const fresh=rows.filter(t=>t.index!==14)
  assert.equal(fresh.length,216)
  const ref=rows.filter(t=>t.index===14)
  let prior=null
  if(ref.length){
    const a=duties('dev',14),b=reserves('dev',14)
    for(const [j,t] of ref.entries()){
      // review already checked all terrain, seat, and shared trace matches.
      t.results.duty=a.rows[j].results.duty
      t.results.reserve=b.rows[j].results.reserve
    }
    prior=pairs(ref,['base','reserve','duty','first'])
  }
  const result={revision:version([import.meta.url]),source:digest(summary),
    primary:pairs(fresh,['base','first']),prior}
  write(folder,'budget-'+result.revision,result,verify)
  console.log(JSON.stringify({costs:result.primary.costs,stats:result.primary.stats.all,
    prior:prior?.stats.all.arms}))
  return result
}
if(import.meta.main)budget(parseArgs({options:{groups:{type:'string'},verify:{type:'boolean'}}}).values)
