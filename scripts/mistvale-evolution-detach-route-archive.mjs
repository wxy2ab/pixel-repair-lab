// Merge only natively repeated victories. Prove winner, terminal state,
// command hash, initial combat stream, physical seat and exact opponent.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {setup,id,source,inspect,ticket} from './mistvale-evolution-detach-route-games.mjs'

const revision=version([import.meta.url,...['detach-route-games','sentry-atlas','beacon-atlas','beacon-search',
  'fork-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const get=(p,k)=>read(join(p,k+'.json'))
export function range(label,limit){
  const m=/^(sever|sustain|flank)-(0|[1-9][0-9]*)-([1-9][0-9]*)$/.exec(label)
  assert.ok(m,'Unknown batch')
  const k=m[1],from=+m[2],to=+m[3]
  assert.ok(from<to&&to<=limit)
  return {from,to,k}
}
export function validate(db,label){
  const {from,to,k}=range(label,db.jobs.length)
  const p=join(db.dir,'batches',label)
  const rows=get(p,'rows'),stats=get(p,'summary')
  const accepted=rows.filter(t=>t.score.win).map(t=>t.id)
  const actions=rows.reduce((n,t)=>n+t.score.actions,0)
  assert.deepEqual(rows.map(t=>t.id),db.jobs.slice(from,to).map(id))
  assert.ok(rows.every(t=>t.k===k))
  assert.deepEqual(stats,{key:db.key,from,to,k,hash:digest(rows),wins:accepted,actions})
  assert.deepEqual(get(p,'native'),stats)
  return {stamp:digest(stats),rows,from,to,k}
}
const count=(xs,f)=>xs.filter(f).length
export function describe(attempts){
  const seats=Map.groupBy(attempts,t=>t.id)
  return {n:attempts.length,seats:seats.size,maps:new Set(attempts.map(t=>t.terrain)).size,
    wins:count(attempts,t=>t.score.win),rescued:count([...seats.values()],a=>a.some(t=>t.score.win)),
    actions:attempts.reduce((a,t)=>a+t.score.actions,0),release:count(attempts,t=>t.release!==null),
    recruited:count(attempts,t=>t.recruits>0),spent:count(attempts,t=>t.wind>0),
    releasedWins:count(attempts,t=>t.release!==null&&t.score.win),
    elapsed:attempts.reduce((a,t)=>a+t.score.rounds,0)}
}
export function best(rows,wins){
  const index=new Map(rows.map(t=>[id(t),{...t}]))
  assert.equal(rows.length,index.size)
  const accepted=new Map()
  for(const {tag,witness} of wins){
    const t=index.get(tag)
    assert.ok(t)
    assert.ok(witness.score.win&&!witness.score.timeout&&witness.witnessed?.link)
    assert.equal(witness.score.winner,t.seat)
    if(!better(t.score,witness.score))continue
    accepted.set(tag,{id:tag,...witness})
    Object.assign(t,witness)
  }
  return {rows:[...index.values()],added:[...accepted.values()]}
}
export function run(batches,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),getSource=input(),attempts=[],wins=[],seen=new Set()
  assert.deepEqual(get(db.dir,'plan'),db.spec)
  assert.ok(Array.isArray(batches)&&batches.length>0)
  const receipts=[]
  for(const label of batches){
    const {stamp,rows,from,k}=validate(db,label)
    receipts.push({label,stamp})
    for(const [j,attempt] of rows.entries()){
      const job=db.jobs[from+j],tag=id(job),src=source(getSource,job)
      const key=k+'/'+tag
      assert.ok(!seen.has(key)&&!job.score.win)
      seen.add(key)
      const {file,game,row}=inspect(db,job,src,k)
      assert.deepEqual(row,attempt)
      attempts.push(row)
      if(!row.score.win)continue
      const {request}=ticket(db,job,src,k)
      assert.deepEqual(get(join(db.dir,'native',k),tag.replace('/','-')),{request,link:row.link,score:row.score})
      const witness=evidence(job,src.proof,'detach-'+k,file,row.link,game.data,row.score)
      wins.push({tag,witness})
    }
  }
  const {rows,added}=best(db.rows,wins)
  const plan={revision,source:db.key,parent:db.spec.original,receipts}
  const key=digest(plan),dir=join(db.dir,'archive',key)
  const stats={key,parent:db.spec.original,source:db.key,hash:digest(rows),attempts:digest(attempts),
    ...summary(rows),added,coverage:describe(attempts),
    byPlayers:[2,3,4].map(players=>({players,pool:count(db.jobs,t=>t.players===players),
      ...describe(attempts.filter(t=>t.players===players))})),
    byRoute:Object.fromEntries([...Map.groupBy(attempts,t=>t.k)].map(([k,a])=>[k,describe(a)]))}
  assert.equal(added.length,stats.coverage.rescued)
  assert.equal(stats.won,summary(db.rows).won+added.length)
  const locked=verify||existsSync(join(dir,'summary.json'))
  for(const [k,v] of Object.entries({plan,rows,attempts,summary:stats}))write(dir,k,v,locked)
  return {key,dir,rows,attempts,stats}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{batches:{type:'string',default:'sever-0-24'},verify:{type:'boolean'}}})
  const {dir,key,stats:s}=run(v.batches.split(','),v.verify)
  console.log(JSON.stringify({dir,key,won:s.won,complete:s.complete,added:s.added.map(t=>t.id),coverage:s.coverage,byPlayers:s.byPlayers}))
}
