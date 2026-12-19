// Final training ledger. Verify the previous two phases first, including
// their native repeats. A fresh witness is required for a new best win.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {best} from './mistvale-evolution-detach-route-archive.mjs'
import {run as combined} from './mistvale-evolution-pivot-route-entry-archive.mjs'
import {setup,source,inspect} from './mistvale-evolution-pivot-route-layer-games.mjs'
const revision=version([import.meta.url,...['pivot-route-layer-games','pivot-route-entry-archive',
  'detach-route-archive','sentry-atlas','beacon-atlas','beacon-search','fork-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const get=(p,k)=>read(join(p,k+'.json'))
export function coverage(trials){
  const count=f=>trials.filter(f).length
  return {trials:trials.length,seats:new Set(trials.map(t=>t.id)).size,
    maps:new Set(trials.map(t=>t.terrain)).size,
    wins:count(t=>t.score.win),rescued:new Set(trials.filter(t=>t.score.win).map(t=>t.id)).size,
    distinct:new Set(trials.map(t=>t.id+'/'+t.score.hash)).size,
    matchesWard:count(t=>t.same===true),repairs:trials.reduce((n,t)=>n+t.repairs,0),
    actions:trials.reduce((n,t)=>n+t.score.actions,0)}
}
export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),load=input(),results=get(db.dir,'rows')
  const state={key:db.key,hash:digest(results),actions:coverage(results).actions}
  assert.equal(results.length,db.jobs.length)
  assert.deepEqual(get(db.dir,'plan'),db.spec)
  assert.deepEqual(get(db.dir,'summary'),state)
  assert.deepEqual(get(db.dir,'verified'),state)
  const previous=combined(['fork-0-51','fork-51-76'],true)
  assert.equal(previous.stats.parent,db.spec.prior)
  const wins=[]
  for(const [j,job] of db.jobs.entries()){
    const src=source(load,job.task)
    const {file,request,game,row}=inspect(db,job,src)
    assert.deepEqual(row,results[j])
    if(!row.score.win)continue
    const receipt=get(join(db.dir,'native',row.k),row.id.replace('/','-'))
    assert.deepEqual(receipt,{request,link:row.link,score:row.score,equivalent:row.same?job.link:null})
    if(row.same)continue
    const witness=evidence(job.task,src.proof,'pivot-'+job.k,file,row.link,game.data,row.score)
    wins.push({tag:row.id,witness})
  }
  const {rows,added:updates}=best(previous.rows,wins)
  const added=[...new Map([...previous.stats.added,...updates].map(t=>[t.id,t])).values()]
  const attempts=[...previous.attempts,...results]
  const plan={revision,parent:db.spec.prior,combined:previous.key,source:db.key,verified:digest(state)}
  const key=digest(plan),dir=join(db.dir,'archive',key)
  const stats={key,parent:db.spec.prior,combined:previous.key,source:db.key,hash:digest(rows),
    attempts:digest(attempts),...summary(rows),updates,added,coverage:coverage(attempts),
    byRoute:Object.fromEntries([...Map.groupBy(attempts,t=>t.k)].map(([k,a])=>[k,coverage(a)]))}
  assert.equal(added.length,stats.coverage.rescued)
  assert.equal(stats.won,497+added.length)
  assert.equal(rows.length,648)
  const locked=verify||existsSync(join(dir,'summary.json'))
  for(const [k,v] of Object.entries({plan,rows,summary:stats,attempts}))write(dir,k,v,locked)
  return {key,rows,dir,stats,attempts}
}
if(import.meta.main){
  const {dir,key,stats:s}=run(process.argv.includes('--verify'))
  console.log(JSON.stringify({dir,key,won:s.won,complete:s.complete,added:s.added.map(t=>t.id),
    updates:s.updates.map(t=>t.id),coverage:s.coverage}))
}
