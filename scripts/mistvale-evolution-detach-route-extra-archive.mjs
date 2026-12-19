// Merge only natively repeated victories. Prove winner, terminal state,
// command hash, initial combat stream, physical seat and exact opponent.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {setup as initial,id,source,inspect as previous} from './mistvale-evolution-detach-route-games.mjs'
import {best} from './mistvale-evolution-detach-route-archive.mjs'
import {setup,inspect,ticket} from './mistvale-evolution-detach-route-extra.mjs'

const comparison='aef739a060c01917103e192f067daca4f2e54973692d256f39712ef22214ea22'
const revision=version([import.meta.url,...['detach-route-extra','detach-route-archive','detach-route-games','sentry-atlas','beacon-atlas','beacon-search',
  'fork-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const get=(p,k)=>read(join(p,k+'.json'))
export function range(label,limit){
  const m=/^(pressure|flank)-(0|[1-9][0-9]*)-([1-9][0-9]*)$/.exec(label)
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
    actions:attempts.reduce((a,t)=>a+t.score.actions,0),
    assigned:count(attempts,t=>t.focus!==null),fire:count(attempts,t=>t.fire>0),salvo:count(attempts,t=>t.salvo>0),
    combined:count(attempts,t=>t.multiple>0),changedVsSever:count(attempts,t=>t.changed),
    different:count(attempts,t=>t.pivot!==null),singleIntervention:count(attempts,t=>t.comparable),
    singleDifference:count(attempts,t=>t.comparable&&t.pivot!==null),
    singleWins:count(attempts,t=>t.comparable&&t.score.win),
    repairs:attempts.reduce((n,t)=>n+t.repairs,0)}
}
// A change of route and/or forgoing post-kill replenishment would
// confound the volley comparison. A previous sustained-pressure loss
// exists for all three-player seats that switched to replenishment.
export function control(prior,players,k){
  const paired=prior.release!==null&&players===3
  return {arm:paired?'sustain':'sever',comparable:k==='pressure'&&(paired||prior.release===null)}
}
export function difference(a,b,seat){
  assert.equal(a.terrain,b.terrain)
  assert.equal(a.combat,b.combat)
  let offset=0
  while(offset<a.trace.length&&isDeepStrictEqual(a.trace[offset],b.trace[offset]))offset++
  if(offset===a.trace.length){
    assert.equal(b.trace.length,offset);assert.deepEqual(a.result,b.result)
    return null
  }
  assert.ok(b.trace[offset])
  const [actor,round,before]=a.trace[offset]
  assert.deepEqual([actor,round],[seat,b.trace[offset][1]])
  assert.equal(b.trace[offset][0],seat)
  return {offset,round,prefix:digest(a.trace.slice(0,offset)),before,after:b.trace[offset][2],
    stage:b.events.find(t=>t.offset===offset)?.stage??null}
}
export function clusters(data,seat){
  const groups=new Map()
  for(const {action,round,stage,offset} of data.events){
    if(stage!=='salvo-hit')continue
    assert.equal(action.kind,'attack')
    assert.deepEqual(data.trace[offset],[seat,round,action])
    const key=round+'/'+action.target
    if(!groups.has(key))groups.set(key,new Set())
    groups.get(key).add(action.id)
  }
  return count([...groups.values()],s=>s.size>1)
}
function controls(base){
  const dir=join(base.dir,'archive',comparison)
  const plan=get(dir,'plan'),stats=get(dir,'summary'),attempts=get(dir,'attempts')
  assert.deepEqual([digest(plan),stats.key,stats.source,stats.attempts],[comparison,comparison,base.key,digest(attempts)])
  const index=new Map(attempts.map(t=>[t.k+'/'+t.id,t]))
  assert.equal(index.size,attempts.length)
  return index
}
export function run(batches,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),getSource=input(),attempts=[],wins=[],seen=new Set()
  assert.deepEqual(get(db.dir,'plan'),db.spec)
  assert.ok(Array.isArray(batches)&&batches.length>0)
  const base=initial(),index=controls(base),receipts=[]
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
      const prior=db.previous.get(tag)
      assert.deepEqual(index.get('sever/'+tag),prior)
      const {arm,comparable}=control(prior,job.players,k)
      const reference=previous(base,job,src,arm)
      assert.deepEqual(reference.row,index.get(arm+'/'+tag))
      assert.ok(!reference.row.score.win)
      const pivot=difference(reference.game.data,game.data,job.seat)
      const multiple=clusters(game.data,job.seat)
      assert.equal(!!pivot,reference.row.score.hash!==row.score.hash)
      attempts.push({...row,reference:arm,before:reference.row.score,comparable,pivot,multiple})
      if(!row.score.win)continue
      const {request}=ticket(db,job,src,k)
      assert.deepEqual(get(join(db.dir,'native',k),tag.replace('/','-')),{request,link:row.link,score:row.score})
      const witness=evidence(job,src.proof,'detach-finish-'+k,file,row.link,game.data,row.score)
      wins.push({tag,witness})
    }
  }
  const {rows,added}=best(db.rows,wins)
  const plan={revision,source:db.key,parent:db.spec.prior,comparison,receipts}
  const key=digest(plan),dir=join(db.dir,'archive',key)
  const stats={key,parent:db.spec.prior,comparison,source:db.key,hash:digest(rows),attempts:digest(attempts),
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
  const {values:v}=parseArgs({options:{batches:{type:'string',default:'pressure-0-40,pressure-40-60,pressure-60-76'},verify:{type:'boolean'}}})
  const {dir,key,stats:s}=run(v.batches.split(','),v.verify)
  console.log(JSON.stringify({dir,key,won:s.won,complete:s.complete,added:s.added.map(t=>t.id),coverage:s.coverage,byPlayers:s.byPlayers}))
}
