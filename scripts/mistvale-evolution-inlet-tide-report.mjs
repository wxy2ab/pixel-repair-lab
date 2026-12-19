// Preserve map pairs. Candidate comparisons on these SEARCH maps are
// retrospective. The separately frozen DEV match evaluates other models.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {root as series,totals} from './mistvale-evolution-inlet-tide-series.mjs'
import {root as fit} from './mistvale-evolution-inlet-tide-fit.mjs'
import {root as ahead} from './mistvale-evolution-inlet-tide-ahead.mjs'
import {root as archive} from './mistvale-evolution-inlet-tide-archive.mjs'
import {root as intent,loadModel,parity} from './mistvale-evolution-inlet-tide-weights.mjs'
import {root as control} from './mistvale-evolution-inlet-tide-contrast.mjs'
import {evaluate} from './mistvale-evolution-inlet-tide-learn.mjs'
const eq=assert.deepEqual
export const root=join(home,'tide-report')
export function results(){
  const plan=get(series,'plan'),seal=get(series,'summary'),m=loadModel()
  eq([plan.split,plan.maps.length,plan.model],['search',72,digest(m)])
  const seats=[]
  let chain=digest(plan)
  for(const [j,[i,terrain,n]] of plan.maps.entries()){
    const d=join(series,'map-'+(j+1)),ticket=get(d,'plan'),p=get(d,'done')
    eq(ticket,{chain,j,i,terrain})
    eq([p.key,p.rows.map(t=>[t.i,t.seat,t.n])],[digest(ticket),Array.from({length:n},(_,s)=>[i,s,n])])
    for(const t of p.rows){
      eq(t.intent,t.pick?.spot.admit?t.any:t.base)
      if(!t.pick)eq(t.any,t.base)
      seats.push(t)
    }
    chain=digest(p)
  }
  eq(seal,{chain,all:totals(seats),players:[2,3,4].map(n=>totals(seats.filter(t=>t.n===n)))})
  const rows=seats.map(({i,seat,base,any,intent})=>({i,seat,results:{base,any,intent},
    routes:{base:'base',intent:'intent',any:'any'}}))
  const choice=get(fit,'summary'),ticket=get(fit,'ticket'),test=get(fit,'test')
  eq([choice.ticket,choice.rows,ticket.model,choice.stats.all],[digest(ticket),digest(test),digest(get(fit,'model')),evaluate(test)])
  const adv=join(home,'../inlet-advance-match','0eda5e047110bb10889da13b60f4527b77850782bb99ed2045647c50e76a0267')
  const sealed=get(adv,'summary')
  eq(digest(sealed),'84f7db47659e1ff6204d1fe39c557c1623e54dc20ecc3d5393834ef4ea1dd293')
  eq([sealed.id,sealed.hash],[digest(get(adv,'plan')),digest(get(adv,'rows'))])
  const summary=get(ahead,'summary'),contrast=get(control,'summary')
  const sample=get(intent,'summary').test
  return {archive:digest(get(archive,'summary')),source:digest(summary),windows:summary.n,targets:summary.pairs,width:m.w[0].length,
    parity:parity(),test:sample.all,early:choice.stats.all,late:{...seal,vsBase:compare(rows,'intent','base'),vsAny:compare(rows,'intent','any')},
    controls:{chain:contrast.chain,rows:contrast.all.map(t=>[t.i,t.seat,t.pass,t.mode,...['original','full','flat','zoneOnly','flatOnly'].map(k=>t[k].win)])},
    dev:{model:'Advance',plan:sealed.id,physical:sealed.physical,summary:sealed.all}}
}
if(import.meta.main){
  const data=results(),key=digest(data)
  save(root,key,data,process.argv.includes('--verify'))
  console.log(JSON.stringify({key,parity:data.parity,late:data.late.vsBase,gate:data.late.vsAny.all}))
}
