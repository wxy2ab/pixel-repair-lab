// One actionable appointment per seat, selected without access to labels.
// A no-call, an encounter outside the horizon and a location miss differ.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as base,teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {errors} from './mistvale-evolution-rendezvous-learn.mjs'

export const dir=join(base,'alerts',version([import.meta.url]))
export function firstAlerts(rows){
  const alert=new Map()
  for(const {id,offset,prediction} of rows){
    if(alert.has(id))continue
    const eta=prediction.zones[0].step
    if(prediction.chance>=.5&&eta>=3&&eta<=5)alert.set(id,offset)
  }
  return alert
}
function evaluate(group,model){
  const folder=join(base,group),s=read(join(folder,'summary.json'))
  assert.equal(s.before.model,model)
  const raw=packed(join(folder,'predictions.json.gz'))
  assert.equal(digest(raw),s.before.data)
  const picks=firstAlerts(raw)
  const scored=packed(join(folder,'rows.json.gz'))
  assert.equal(digest(scored),s.data)
  const lookup=new Map(raw.map(t=>[t.id+'@'+t.offset,t]))
  const rows=Object.values(Object.groupBy(scored,t=>t.id)).map(set=>{
    const {id,i,players}=set[0]
    const row=set.find(t=>t.offset===picks.get(id))
    // Censor at first strike just like the location evaluation. No
    // opportunity later in the game can replace an earlier miss.
    if(!row)return {id,i,players,called:false}
    const {prediction:p,seat,actual,offset,round}=row
    assert.deepEqual(p,lookup.get(id+'@'+offset).prediction)
    const marks=p.zones.map(z=>!!actual&&errors(z,actual,seat,players).hit)
    const timing=!!actual&&actual.step>=3&&actual.step<=5
    return {id,i,players,called:true,offset,round,chance:p.chance,step:p.zones[0].step,
      actual:actual?.step??null,timing,primary:marks[0],any:marks.some(Boolean)}
  })
  assert.equal(rows.length,108)
  return {key:digest(s),rows}
}
export function count(rows){
  const calls=rows.filter(t=>t.called)
  return {seats:rows.length,called:calls.length,abstain:rows.length-calls.length,
    withinFive:calls.filter(t=>t.actual).length,inWindow:calls.filter(t=>t.timing).length,
    top:calls.filter(t=>t.timing&&t.primary).length,any:calls.filter(t=>t.timing&&t.any).length}
}
if(import.meta.main){
  const {seal}=teamModel(),parts=[11,12,13].map(i=>evaluate('dev-'+i,seal.model))
  const rows=parts.flatMap(t=>t.rows)
  assert.equal(new Set(rows.map(t=>t.id)).size,324)
  const summary={sources:parts.map(t=>t.key),model:seal.model,all:count(rows),
    panels:parts.map(t=>count(t.rows)),rows:digest(rows)}
  for(const [k,data] of Object.entries({summary,rows}))write(dir,k,data,process.argv.includes('--verify'))
  console.log(dir)
  console.log(JSON.stringify(summary.all))
}
