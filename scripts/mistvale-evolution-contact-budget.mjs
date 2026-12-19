// Search-2 is a historical benchmark (not an independent policy test).
// The scheduler sees only a proposed movement tree and the old arm count.
// Charge both sides, the replayed prefix, and an unfinished last attempt.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {readTrials} from './mistvale-evolution-contact-trials.mjs'
import {replay,panels} from './mistvale-evolution-duel-budget.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const modes=['old','reset','one','three','five','oneAfter','threeAfter','fiveAfter','select']
export function schedule(name,trees,count){
  assert.ok(modes.includes(name))
  if(!trees||name==='old')return []
  if(name==='select'){
    const top=trees.five.ranks[0]
    const ref=trees.five.ranks.find(t=>t.original)
    if(top.original||top.value-ref.value<.5||top.n<2)return []
    return [{arm:'five',index:Math.min(1,count)}]
  }
  return [{arm:name.replace('After',''),index:name.endsWith('After')?Math.min(1,count):0}]
}
export function compare(old,rows){
  const bySeat=new Map(rows.map(t=>[t.i+'/'+t.seat,t]))
  assert.equal(bySeat.size,rows.length)
  const data=old.map(entry=>{
    const r=bySeat.get(entry.i+'/'+entry.seat)
    assert.deepEqual(r.original,entry.original)
    assert.equal(entry.original.win,false)
    const plans={}
    for(const name of modes){
      const decision=schedule(name,r.proposal?.trees,entry.order.length)
      const extra=decision.map(({index,arm})=>{
        const {actions,win,hash}=r.results[arm]
        return {arm:'contact/'+arm,index,actions,win,hash}
      })
      plans[name]=[1,2,3,4].map(limit=>replay(entry,limit,extra))
    }
    return {id:r.id,plans}
  })
  const stats={}
  for(const key of modes)stats[key]=[0,1,2,3].map(k=>{
    let wins=0,gained=0,lost=0,spent=0,attempts=0
    for(const t of data){
      const q=t.plans[key][k],baseline=t.plans.old[k]
      wins+=!!q.winner
      gained+=!!q.winner&&!baseline.winner
      lost+=!q.winner&&!!baseline.winner
      spent+=q.spent
      attempts+=q.log.some(h=>h.arm.startsWith('contact/'))
    }
    return {wins,gained,lost,spent,attempts}
  })
  return {data,stats}
}
export function benchmark(verify=false){
  const t=readTrials('test'),{test}=panels()
  const {data,stats}=compare(test,t.rows)
  const revision=version([import.meta.url,'mistvale-evolution-duel-budget.mjs'])
  const dir=join(t.dir,'budget',revision)
  const summary={trials:digest(t.summary),base:digest(test),hash:digest(data),count:test.length,stats}
  write(dir,'logs',data,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({dir,count:test.length,wins:Object.fromEntries(modes.map(k=>[k,stats[k].map(t=>t.wins)]))}))
  return summary
}
if(import.meta.main)benchmark(process.argv.includes('--verify'))
