// Preserve all failure, duplicate and victory links, including the
// complementary runs. Supplemental results never modify the six-arm fit.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {book as previous} from './mistvale-evolution-delta-hard-index.mjs'
import {home as bay} from './mistvale-evolution-bay-complete.mjs'
import {home,panel,arms} from './mistvale-evolution-delta-games.mjs'
import {combine} from './mistvale-evolution-delta-archive.mjs'
import {book as revisit,groups} from './mistvale-evolution-delta-repeat.mjs'
const revision=version([import.meta.url,...['delta-games','delta-hard-index','delta-archive','delta-repeat','toll-archive']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
const n=(rows,f)=>rows.filter(f).length
export function stats(rows){
  const failed=rows.filter(t=>!t.results.base.win)
  const win=(r,keys)=>keys.some(k=>r.results[k].win)
  const distinct=(r,keys)=>new Set(keys.map(k=>r.results[k].hash)).size
  const summary={n:rows.length,original:rows.length-failed.length,failed:failed.length,
    first:n(failed,t=>win(t,Object.values(groups).map(g=>g.initial[0]))),all:n(failed,t=>win(t,arms))}
  for(const [k,g] of Object.entries(groups)){
    const keys=g.initial
    summary[k]={rescued:n(failed,t=>win(t,keys)),triples:n(rows,t=>distinct(t,keys)===3)}
    for(const a of keys)summary[k][a]={wins:n(rows,t=>t.results[a].win),
      rescued:n(failed,t=>t.results[a].win),lost:n(rows,t=>t.results.base.win&&!t.results[a].win),
      unique:n(failed,t=>t.results[a].win&&!win(t,arms.filter(k=>k!==a))),
      firedFirst:n(rows,t=>t.contact[a].first==='out'),killedFirst:n(rows,t=>t.contact[a].first==='out'&&t.contact[a].out.killed)}
  }
  return summary
}
export function finish(verify=false){
  const next=revisit(),hard=previous(),old=join(home,'archive',next.plan.origin)
  const before=get(old,'rows'),manifest=get(old,'plan'),s=get(old,'summary'),extra=get(old,'trials')
  assert.deepEqual([next.plan.origin,manifest.prior,digest(before),digest(extra)],[digest(manifest),hard.key,s.hash,s.trials])
  const more=get(join(bay,'more',hard.source.plan.more),'rows')
  assert.equal(digest(more),hard.source.plan.moreHash)
  const plan={revision,origin:next.plan.origin,supplement:next.key,supplementHash:next.summary.hash,split:'search'}
  const key=digest(plan),dir=join(home,'complete',key)
  const closed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed)
  const inputs=Array.from({length:21},(_,k)=>panel(k+43).rows).flat()
  const cv=[['batch','map','seat','players','stage','name','win','timeout','rounds','losses','hash','link']]
  const wins=[['batch','map','seat','players','stage','name','rounds','losses','fastest','safest','pareto','hash','link']]
  const seats=[['batch','map','seat','players','attempts','different','wins','raid_paths','guard_paths','fastest','safest']]
  const failures=[]
  const rows=before.map((t,j)=>{
    const r=more[j],q=inputs[j]
    assert.deepEqual([id(r),id(q),r.terrain,q.terrain],[id(t),id(t),t.terrain,t.terrain])
    const a=Object.entries(r.results).map(([name,score])=>({stage:'panel',name,link:r.links[name],score}))
    for(const {j,result:score,link} of r.more)a.push({stage:'more',name:j.family+'-'+j.round,score,link})
    const ext=hard.source.previous.find(x=>id(t)===id(x))
    for(const {j,result:score,link} of ext?.attempts??[])a.push({stage:'return',name:j.q.policy+'-'+j.mode,score,link})
    for(const u of hard.trials.filter(x=>id(t)===id(x)))a.push({stage:'delta-hard',name:u.name,score:u.score,link:u.link})
    for(const {stage,name,score,link} of extra.filter(x=>id(t)===id(x)))a.push({stage,name,score,link})
    assert.deepEqual(combine(t,a),t)
    const add=next.rows.filter(v=>id(v.j)===id(t))
    for(const {j,result:score,link} of add)a.push({stage:'repeat',name:j.name,score,link})
    const out=combine(t,a)
    const paths=Object.entries(groups).map(([family,g])=>new Set([...g.initial.map(k=>q.results[k].hash),
      ...add.filter(v=>v.j.family===family).map(v=>v.result.hash)]).size)
    const prefix=[t.index,t.i,t.seat,t.players]
    for(const {stage,name,score:v,link} of a){
      cv.push([...prefix,stage,name,+v.win,+v.timeout,v.rounds,v.losses,v.hash,link])
      if(!v.win)failures.push(v.hash)
    }
    for(const {score:v,sources} of out.wins)for(const {stage,name,link} of sources)
      wins.push([...prefix,stage,name,v.rounds,v.losses,+(out.fastest===v.hash),+(out.safest===v.hash),
        +out.front.includes(v.hash),v.hash,link])
    seats.push([...prefix,out.attempts,out.distinct,out.wins.length,...paths,out.fastest??'',out.safest??''])
    return {...out,paths}
  })
  const pending=rows.filter(t=>!t.wins.length).map(id)
  const maps=[...Map.groupBy(rows,t=>t.i).values()]
  const sum=f=>rows.reduce((s,t)=>s+f(t),0)
  const summary={key,hash:digest(rows),pending:digest(pending),maps:maps.length,solved:rows.length-pending.length,
    allSeats:n(maps,g=>g.every(t=>t.wins.length)),noSeat:n(maps,g=>!g.some(t=>t.wins.length)),
    attempts:sum(t=>t.attempts),lost:failures.length,distinct:sum(t=>t.distinct),
    wins:sum(t=>t.wins.length),several:n(rows,t=>t.wins.length>1),tradeoffs:n(rows,t=>t.fastest!==t.safest),
    added:before.filter((t,j)=>!t.wins.length&&rows[j].wins.length).map(id),
    stillShort:sum(t=>t.paths.filter(n=>n<3).length),repairs:s.repairs+next.summary.repairs,
    main:stats(inputs),byPlayers:Object.fromEntries([2,3,4].map(p=>[p,stats(inputs.filter(t=>t.players===p))])),
    blocks:Array.from({length:7},(_,k)=>stats(inputs.filter(t=>Math.floor((t.index-43)/3)===k))),
    seats:table(dir,'seats',seats,closed),records:table(dir,'all',cv,closed),winners:table(dir,'wins',wins,closed)}
  assert.equal(summary.attempts,s.attempts+next.rows.length)
  assert.equal(summary.attempts,cv.length-1)
  assert.equal(summary.attempts,summary.lost+wins.length-1)
  assert.equal(summary.stillShort,next.summary.short.length)
  for(const [k,v] of Object.entries({rows,pending,summary}))write(dir,k,v,closed)
  console.log(JSON.stringify({key,pending,...Object.fromEntries(Object.entries(summary).filter(([,v])=>typeof v==='number'))}))
}
if(import.meta.main)finish(process.argv.includes('--verify'))
