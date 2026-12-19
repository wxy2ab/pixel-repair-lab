// Verify stored orders, remnant turns and all terminal fields independently
// of live policies. This is a linear replay, not another policy evaluation.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {play,open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {setup,audit,summarize} from './mistvale-evolution-pressure-hold-finish.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['pressure-hold-games','pressure-hold-finish','pressure-hold-reuse','known-forts','runtime']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
export function replay(M,row,data){
  const g=open(row.config)
  try{
    const view=g.view,seen=new Set(),orders=[]
    g.view=()=>{const v=view();v.config.seed=0;return v}
    g.s.rng=g.s.rng>>>0
    assert.equal(g.s.rng,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    assert.equal(row.terrain,data.terrain)
    const players=row.config.races.map(()=>()=>({
      next:()=>structuredClone(data.trace[orders.length][2])
    }))
    const result=play(g,players,(v,k)=>{
      if(!seen.has(k)){M.wildUnits(v);seen.add(k)}
    },(v,k,a)=>{
      const recorded=data.trace[orders.length]
      assert.deepEqual(recorded,[k,v.round,a])
      orders.push(recorded)
    })
    assert.equal(orders.length,data.trace.length)
    assert.equal(traceHash(orders),data.hash)
    assert.deepEqual(result,data.result)
    return {orders:orders.length,hash:data.hash,terminal:digest(result),winner:result.winner}
  }finally{g.dispose()}
}
export function verify({verify=false}={}){
  const db=setup()
  const rows=db.jobs.map(audit)
  const source=read(join(db.dir,'summary.json'))
  assert.deepEqual(source,{key:db.key,hash:digest(rows),stats:summarize(rows)})
  assert.deepEqual(rows,read(join(db.dir,'rows.json')))
  const M=runtime(),undo=installKnownForts(M)
  try{
    const proofs=db.jobs.map((job,i)=>{
      const {data,link}=packed(job.output)
      assert.equal(link,rows[i].link)
      const proof=replay(M,job.proof.row,data)
      return {id:job.id,j:job.j,seat:job.old.seat,link,...proof}
    })
    const dir=join(db.dir,'check',revision)
    const summary={revision,key:db.key,source:source.hash,hash:digest(proofs),count:proofs.length,
      actions:proofs.reduce((s,t)=>s+t.orders,0),wins:proofs.filter(t=>t.seat===t.winner).length}
    assert.equal(summary.wins,source.stats.after)
    write(dir,'rows',proofs,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({dir,summary}))
    return summary
  }finally{undo()}
}
if(import.meta.main)verify(parseArgs({options:{verify:{type:'boolean'}}}).values)
