// An independent read of the confirmation chain. Reuse the first panel's
// event definitions. No controller receives any of these labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {label,totals} from './mistvale-evolution-inlet-shoal-column-audit.mjs'
import {root,schedule,run} from './mistvale-evolution-inlet-shoal-column-confirm.mjs'
import {arms} from './mistvale-evolution-inlet-shoal-column-policy.mjs'
const eq=assert.deepEqual

// Keep both rotations together. A map that swaps its winning seat has
// net zero wins, and still contributes to the gain/loss breakdown.
export function pairs(rows,arm){
  const groups=Map.groupBy(rows,t=>t.i)
  const same=[],gains=[],losses=[],swapped=[]
  for(const [i,g] of groups){
    eq(g.map(t=>t.seat),[0,1])
    const delta=g.reduce((n,t)=>n+Number(t[arm].y.win)-Number(t.base.win),0)
    if(delta>0)gains.push(i)
    else if(delta<0)losses.push(i)
    else if(g.some(t=>t[arm].y.win!==t.base.win))swapped.push(i)
    else same.push(i)
  }
  const n=gains.length+losses.length,k=Math.min(gains.length,losses.length)
  let mass=1,ways=1
  for(let i=1;i<=k;i++){ways=ways*(n-i+1)/i;mass+=ways}
  return {gains,losses,swapped,same,nonTies:n,twoSidedSign:Math.min(1,2*mass/2**n)}
}

export function audit(verify=false){
  const {jobs}=schedule(),{rows:outcomes,result}=run('--read'),rows=[]
  for(const [k,{map,group,j}] of jobs.entries()){
    const dir=join(root,'map-'+(k+1)),ticket=get(dir,'plan'),ref=artifact(group,j,'base')
    eq(ticket.ref,ref.link)
    for(const seat of map.seats){
      const main=outcomes.find(t=>t.i===map.i&&t.seat===seat)
      const row={i:map.i,seat,base:label(map,seat,ref.one),trigger:{}}
      for(const arm of arms){
        const {link,one,receipt}=verified(join(dir,'seat-'+seat),digest(ticket),map,seat,arm)
        eq([link,receipt.n,receipt.repairs],[main[arm].link,main[arm].y.actions,0])
        row[arm]=label(map,seat,one)
        const orders=one.orders[seat]
        eq(orders.length,main[arm].orders)
        if(!orders.length){
          eq(one.data.trace,ref.one.data.trace)
          eq(row[arm],row.base)
          row.trigger[arm]=null
        }else{
          const first=orders[0].offset
          eq(one.data.trace.slice(0,first),ref.one.data.trace.slice(0,first))
          const obs=one.observations.find(t=>t.offset===first).value
          assert.ok(obs.decision.admit&&obs.arm===arm)
          row.trigger[arm]={first,opening:orders[0].step,...obs}
        }
      }
      rows.push(row)
    }
  }
  const out={source:digest(result),totals:totals(rows),pairs:Object.fromEntries(arms.map(a=>[a,pairs(outcomes,a)])),rows}
  save(root,'audit',out,verify)
  return out
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const {totals,pairs}=audit(process.argv.includes('--verify'))
  console.log({totals,pairs})
}
