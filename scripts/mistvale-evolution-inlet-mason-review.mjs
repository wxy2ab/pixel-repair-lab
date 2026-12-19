// Reconcile actual spending and within-turn follow-ups from the native
// command stream, rather than treating the reservation as a purchase.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dest} from './mistvale-evolution-inlet-mason-pick.mjs'

const source='9d83cc611949e3913690f3545fb428af762dd25895547dadd9273bae9a2b35a7'
const src=join(dest,source)
const p=get(src,'plan'),rows=get(src,'rows'),summary=get(src,'summary')
assert.deepEqual([digest(p),p.split,p.useForWinRate,digest(rows),rows.length],
  [source,'search',false,summary.hash,10])
const selection=get(join(dest,'selection',p.selection),'plan')
assert.equal(digest(selection),p.selection)
const plan={source,hash:summary.hash,split:'search',revision:version([import.meta.url])}
const key=digest(plan),dir=join(dest,'review',key)
const cases=[],purchases=[]
for(const [j,row] of rows.entries()){
  const {map,seat}=p.tasks[j],sample=selection.seats[j]
  assert.deepEqual([map.i,seat,row.i,row.seat],[sample.i,sample.seat,sample.i,sample.seat])
  const result={index:map.index,i:map.i,seat,group:row.group,
    priorWinners:Object.keys(row.old).filter(k=>row.old[k].win)}
  for(const arm of ['caravan','hallFirst','quarryFirst']){
    const a=row[arm]
    result[arm]={win:a.result.win,timeout:a.result.timeout,out:a.out,rounds:a.result.rounds,hash:a.result.hash,
      heroes:a.heroes,bonds:a.bonds,troops:a.troops,buildings:a.buildings,trades:a.trades,
      economy:a.orders.filter(o=>[7,8,9].includes(o.r)&&o.kind==='economy')}
    if(arm==='caravan')continue
    const {one,receipt,link}=verified(src,source,map,seat,arm)
    const {trace}=one.data
    assert.deepEqual([trace.length,one.data.hash,link,receipt.hash,one.data.repairs],
      [receipt.n,a.result.hash,a.link,a.result.hash,[]])
    const actual=[]
    for(const step of a.steps){
      const {round,target,changed}=step,op=target==='hall'?'upgrade':'build'
      const offset=trace.findIndex(([k,r,o])=>k===seat&&r===round&&o.kind==='economy'&&o.op===op&&o.type===target)
      assert.equal(offset,step.offset??-1)
      const submitted=one.orders[seat].some(t=>t.round===round&&t.stage==='command/investment'&&t.offset===offset)
      assert.equal(submitted,changed)
      const record={...step,arm,i:map.i,seat}
      if(changed){
        const offer=a.offers.find(e=>e.offset===offset)
        assert.deepEqual(trace[offset],[seat,round,offer.action])
        record.prior=offer.prior
        record.before={gold:offer.gold,stock:offer.stock,income:offer.income,production:offer.production}
        record.cost=offer.alternative
        if(offer.prior.op==='buy'){
          record.laterPurchase=trace.slice(offset+1).some(([k,r,x])=>k===seat&&r===round&&
            x.kind==='economy'&&x.op==='buy'&&x.type===offer.prior.type)
          purchases.push(record)
        }
      }
      actual.push(record)
    }
    result[arm].actual=actual
  }
  cases.push(result)
}
const tally={}
for(const arm of ['hallFirst','quarryFirst']){
  const a=cases.flatMap(t=>t[arm].actual)
  tally[arm]={all:a.length,swapped:a.filter(t=>t.changed).length,natural:a.filter(t=>t.status==='natural').length,
    unavailable:a.filter(t=>t.status==='unavailable').length,noSlot:a.filter(t=>t.status==='no-slot').length,
    buy:purchases.filter(t=>t.arm===arm).length,deferredSameTurn:purchases.filter(t=>t.arm===arm&&t.laterPurchase).length}
}
const report={key,hash:digest(cases),purchases:digest(purchases),tally}
for(const [k,v] of Object.entries({plan,cases,purchases,summary:report}))write(dir,k,v,process.argv.includes('--verify'))
console.log(JSON.stringify(report))
