// Match the prospectively scheduled trajectories against a subsequent
// complete sweep. No held-out outcome enters the live queue.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-council-games.mjs'
import {setup,ledger} from './mistvale-evolution-council-response.mjs'
import {first,location,loadPrevious} from './mistvale-evolution-council-cycle.mjs'
import {opening,compare,tally} from './mistvale-evolution-council-schedule.mjs'

const pilots=[
  "95aacd5b6fb696049d9cc0188bf66eebf55b0099b59434f44e1327a491a699f3",
  "6bbebdc637eb4400ceca1329fc8c861c006305db533545096eeab557d004cef0",
  "125fa2538c55fbc0e14d90e8e30b2088659a8b5fac9486bb57dfeda227ade2fc"
]
const revision=version([import.meta.url,...['games','pilot','cycle','schedule','opening','response']
  .map(n=>'mistvale-evolution-council-'+n+'.mjs')])
export async function audit(verify=false){
  const index=first+1
  const db=setup([index]),{summary,rows}=ledger(db)
  const prior=loadPrevious(index)
  const records=await compare(prior.scheduler,rows),starts=rows.map(opening).filter(Boolean)
  const cycle=read(join(location,String(index),'summary.json'))
  assert.equal(digest(records),cycle.records)
  assert.equal(digest(summary),cycle.outcomes)
  const comparisons=pilots.map((key,j)=>{
    const dir=join(home,'pilot',key)
    const plan=read(join(dir,'plan.json')),book=read(join(dir,'summary.json'))
    const strategy=['queue','short','learned'][j]
    assert.equal(plan.strategy,strategy)
    assert.equal(plan.models,digest(prior))
    assert.equal(plan.source,db.source.key)
    assert.equal(digest(plan),key)
    assert.equal(book.key,key)
    assert.equal(book.openings,digest(starts))
    assert.deepEqual(read(join(dir,'verified.json')),{key,hash:digest(book)})
    const trial=records.find(t=>t.strategy===strategy&&t.share===plan.percent/100)
    const {used,attempts,limit}=trial
    assert.equal(digest({used,attempts}),book.attempts)
    assert.equal(limit,book.limit)
    assert.equal(used,limit)
    assert.equal(attempts.length,book.links.length)
    const victories=[]
    for(const [k,t] of attempts.entries()){
      const p=db.tasks.find(p=>p.t.i===t.i&&p.t.seat===t.seat)
      const stub=packed(join(dir,'games',t.i+'-'+t.seat+'-'+t.j+'.json.gz'))
      assert.equal(stub.hash,digest([stub.request,stub.output]))
      assert.equal(stub.hash,book.links[k])
      const live=stub.output.data,full=packed(t.j?p.file:p.t.file).data
      assert.equal(live.trace.length,t.actions)
      assert.deepEqual(live.trace,full.trace.slice(0,t.actions))
      if(t.finished){
        assert.deepEqual(live,full)
        if(t.win)victories.push({i:t.i,seat:t.seat,j:t.j,hash:stub.hash})
      }else{
        assert.equal(live.result,null)
        assert.ok(full.trace.length>t.actions)
      }
    }
    assert.deepEqual(victories,book.victories)
    return {strategy,key,limit,...tally(trial),victories,unfinished:attempts.filter(t=>!t.finished)}
  })
  const record={index,revision,prior:prior.key,cycle:cycle.key,openings:digest(starts),n:starts.length,comparisons}
  const dir=join(home,'budget',digest(record))
  write(dir,'summary',record,verify)
  console.log(JSON.stringify({dir,matched:comparisons.map(t=>[t.strategy,t.n,t.retries,t.wins,t.used])}))
}
if(import.meta.main)await audit(process.argv.includes('--verify'))
