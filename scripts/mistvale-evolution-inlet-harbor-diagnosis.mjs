import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {readGames,readWarm,seal} from './mistvale-evolution-inlet-harbor-diagnosis-source.mjs'
import {inspectSeat,report} from './mistvale-evolution-inlet-harbor-diagnosis-analysis.mjs'
import {evidence} from './mistvale-evolution-inlet-harbor-diagnosis-wind.mjs'
const revision=digest(['','-analysis','-source','-wind'].map(k=>digest(readFileSync(
  new URL('./mistvale-evolution-inlet-harbor-diagnosis'+k+'.mjs',import.meta.url),'utf8'))))
export const root=join(home,'../inlet-harbor-diagnosis',revision)
export function diagnose(verify){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const input=readWarm(),rows=Array.from(readGames(input),inspectSeat)
  const summary=report(rows),{attempts,distinct,pairs}=summary
  const {total}=input.warm
  assert.deepEqual([attempts.n,attempts.silent+attempts.same,distinct.n,distinct.wins],
    [total.trials,total.noChange,total.distinct,total.wins])
  assert.deepEqual([pairs.n,pairs.hash],[2640,pairs.identical])
  for(const {name} of input.actions)assert.equal(summary.arms[name].wins,input.warm.arms[name].wins)
  assert.equal(rows.filter(t=>!t.b.win&&t.distinctWins).length,total.rescued)
  const wind=evidence()
  const plan={revision,split:'search',seal,warm:digest(input.warm),maps:rows.length/2,actions:input.actions,
    protocol:'Closed 20 map development prefix only. Replay archived 7254 pilot traces separately. Never use this retrospective information as policy inputs.'}
  const seats=rows.map(({pairs,...row})=>row)
  const relations=rows.map(({i,seat,pairs})=>({i,seat,pairs}))
  const result={plan:digest(plan),seats:digest(seats),relations:digest(relations),wind:digest(wind),summary}
  for(const [name,t] of Object.entries({plan,seats,relations,wind,result}))save(root,name,t,verify)
  return result
}
if(import.meta.main){
  assert.ok(['--verify','--run'].includes(process.argv[2]))
  const r=diagnose(process.argv[2]==='--verify')
  const {old,distinct,release,late,delayPairs}=r.summary
  console.log(root,JSON.stringify({receipt:digest(r),old,distinct,release,late,
    timing:delayPairs.filter(t=>t.straddle)}))
}
