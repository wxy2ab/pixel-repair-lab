// Truncate two already-funded streams at the smaller realized expense.
// This compares SEARCH work, never offers a player a result after a cutoff.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import * as ledger from './mistvale-evolution-inlet-lance-osprey-ledger.mjs'
import {value} from './mistvale-evolution-inlet-lance-osprey-match.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-bill.mjs')].sort())
export const root=join(home,'lance-osprey-bill',revision)
export function compare(stream,scheme,limit){
  let used=0,complete=0,cuts=0
  const rescued=[],better=[],again=[]
  for(const {j,rows,logs} of stream){
    const best=rows.map(t=>t.b)
    for(const {seat,k,cost,complete:full} of logs[scheme].receipts){
      if(used===limit)break
      const n=Math.min(limit-used,cost)
      used+=n
      if(n<cost||!full){cuts++;continue}
      const {ys,b}=rows[seat],y=ys[k]
      eq(y.actions,n)
      complete++
      if(strict(best[seat],y)){
        const hit={j,seat,k,used,hash:y.hash}
        if(!best[seat].win)rescued.push(hit)
        if(best[seat].hash===b.hash)better.push(hit)
        else again.push(hit)
        best[seat]=y
      }
    }
  }
  eq(used,limit)
  return {used,complete,cuts,rescued,better,again}
}
export function run(mode,n){
  assert.ok(['verify','run'].includes(mode)&&n>ledger.plan.from&&Number.isInteger(n)&&n<=ledger.plan.limit)
  const stream=[],misses=[],players={}
  let chain=digest(ledger.plan),table={}
  for(let j=ledger.plan.from;j<n;j++){
    const t=get(ledger.root,'closed-'+j)
    eq([t.chain,t.j],[chain,j])
    stream.push(t)
    const g=players[t.rows.length]??={seats:0,won:0,available:0,live:0,any:0,ceiling:0}
    for(const {b,ys,offers,seat} of t.rows){
      const k=t.logs.adaptive.choices[seat],available=Object.values(ys).some(y=>y.win)
      g.seats++;g.won+=+b.win;g.live+=+ys[k].win;g.available+=+available
      g.any+=+(offers.length>0);g.ceiling+=+(b.win||offers.length>0)
      if(!available||ys[k].win)continue
      const list=offers.map(o=>({k:o.k,r:o.f.round,kind:o.f.kind,p:o.f.probability,
        score:value(table,o.f),win:ys[o.k].win}))
      misses.push({j,seat,k,before:b.win,list})
    }
    table=t.state.adaptive.table
    chain=digest(t)
  }
  const total=stream.at(-1).total,summary={}
  for(const [tag,names] of [['paid',['seat','pool','adaptive']],['lean',['leanFixed','leanRanked']]]){
    const cap=Math.min(...names.map(k=>total[k].spent))
    summary[tag]=Object.fromEntries(names.map(k=>[k,compare(stream,k,cap)]))
  }
  const result={revision,n,chain,summary,misses,players}
  save(root,'through-'+n,result,mode==='verify')
  console.log(root,JSON.stringify(players))
  for(const group of Object.values(summary))for(const [k,r] of Object.entries(group))
    console.log(k,r.used,r.complete,r.cuts,r.better.length,r.again.length,r.rescued.map(t=>t.j+'/'+t.seat).join(','))
  return result
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
