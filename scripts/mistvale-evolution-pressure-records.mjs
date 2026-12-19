// Keep genuine wins even when an intervention is rejected as a default.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'
import {dir as ledger,improve} from './mistvale-evolution-pressure-ledger.mjs'
import {setup,audit,summarize} from './mistvale-evolution-pressure-hold-finish.mjs'
import {trial} from './mistvale-evolution-pressure-hold-games.mjs'
import {run as reset} from './mistvale-evolution-pressure-reset.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'

const revision=version([import.meta.url,...['pressure-hold-finish','pressure-hold-games',
  'pressure-ledger','pressure-fit','pressure-games','pressure-reset','known-forts']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
export const folder=join(ledger,'combined',revision)
export function run({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const prior=join(ledger,'search-4'),best=read(join(prior,'best.json')),old=read(join(prior,'summary.json'))
  assert.equal(old.book,digest(best))
  assert.equal(old.book,'9769d1d7cd3eea6c0a3bea1eeba3d3cd77ea447d377b0203f758f78f2bdc52eb')
  const byId=new Map(best.map(t=>[t.id,t]))
  const again=reset({verify:true}),db=setup(),group=trials.readTrial('search-3','divert')
  const rows=db.jobs.map(audit)
  const source=read(join(db.dir,'summary.json'))
  assert.deepEqual(source,{key:db.key,hash:digest(rows),stats:summarize(rows)})
  const plan={revision,base:old.book,reset:again.summary.hash,hold:source.hash}
  const locked=verify||existsSync(join(folder,'summary.json'))
  const accepted=[],M=runtime(),undo=installKnownForts(M)
  const {model}=frozen()
  function save(id,j,source,link,result,file,rerun){
    const r=byId.get(id),original=group.rows[j]
    assert.equal(id,original.i+'-'+original.seat)
    if(!improve(r.best,result))return
    assert.equal(result.winner,original.seat)
    if(!locked)rerun?.()
    const next={source,index:3,j,link,result,file:relative(root,file).replaceAll('\\','/')}
    accepted.push({id,previous:r.best,best:next})
    r.best=next
  }
  try{
    for(const r of again.rows)
      save(r.id,r.j,'reset',r.link,r.outcomes.reset,join(again.dir,'games',r.id+'.json.gz'))
    for(const [k,r] of rows.entries()){
      const job=db.jobs[k]
      const id=group.rows[r.j].i+'-'+r.seat
      assert.deepEqual(r.before,group.rows[r.j].results.trial)
      save(id,r.j,'hold',r.link,r.after,job.output,()=>{
        assert.ok(!r.reused)
        const copy=trial(M,job,model,db.policy,true)
        assert.equal(digest(copy),digest(packed(job.output).data))
      })
    }
  }finally{undo()}
  const sets=[...Map.groupBy(best,t=>t.id.split('-')[0]).values()]
  assert.equal(sets.length,180)
  const summary={plan:digest(plan),book:digest(best),history:digest(accepted),
    added:accepted.filter(t=>!t.previous).map(t=>t.id),improved:accepted.filter(t=>t.previous).map(t=>t.id),
    all:sets.filter(g=>g.every(t=>t.best?.result.win)).length,solved:best.filter(t=>t.best?.result.win).length}
  for(const [name,data] of Object.entries({plan,best,accepted,summary}))write(folder,name,data,locked)
  console.log(JSON.stringify({folder,...summary}))
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values)
