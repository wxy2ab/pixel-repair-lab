// Read-only confirmation of the fitted controllers. There is no search,
// rank cache, fitting, or held-out stream evaluation in this entry point.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {plan} from './mistvale-evolution-reactive-fit.mjs'
import {controller} from './mistvale-evolution-reactive-policy.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {audit} from './mistvale-evolution-reactive-check.mjs'

const tag='reactive-audit/',dir=join(location,'fit')
function ready(worker){
  const summary=join(dir,'summary.json')
  assert.ok(existsSync(summary),'Reactive fit is incomplete. Missing '+summary)
  const book=read(summary),p=plan(worker)
  assert.deepEqual(read(join(dir,'config.json')),p.config)
  assert.equal(book.key,p.key)
  assert.deepEqual(book.games.map(g=>g.id),p.tasks.map(label))
  assert.equal(new Set(book.games.map(g=>g.id)).size,p.tasks.length)
  assert.equal(book.maps,p.tasks.length)
  assert.equal(book.episodes,book.maps*p.config.streams.length)
  assert.equal(book.improved,book.games.filter(g=>g.stats.gained>0).length)
  for(const field of Object.keys(book.games[0].stats)){
    assert.equal(book[field],book.games.reduce((sum,g)=>sum+g.stats[field],0),'Changed total '+field)
  }
  const source=version([import.meta.url,'mistvale-evolution-reactive-check.mjs','mistvale-parallel.mjs'])
  const stamp=tag+digest([source,p.key,book])
  return {p,book,stamp}
}

function verifyMap(task,p,book){
  const id=label(task),{proof,data,record,hash,stats}=p.result(task)
  assert.deepEqual(book.games.find(g=>g.id===id),{id,hash,stats,policy:record.policy})
  const {initial,final,policy}=record,rounds=[]
  let kept=0,won=0,late=0,nonwins=0,lossActions=0
  for(const [i,stream] of p.config.streams.entries()){
    const first=initial[i],last=final[i],r=record.rounds.find(t=>t.stream===stream)
    assert.equal(typeof last.win,'boolean')
    assert.equal(typeof last.timeout,'boolean')
    assert.equal(!!r,!first.win)
    if(!last.win){
      assert.ok(!first.win&&!r.won)
      const actual=playRules(proof,stream,controller(policy))
      assert.equal(actual.win,false,'Unexpected win on stream '+stream)
      assert.equal(actual.hash,last.hash,'Final trace mismatch on stream '+stream)
      assert.equal(actual.result.reason==='timeout',last.timeout,'Final timeout mismatch on stream '+stream)
      nonwins++
      lossActions+=actual.trace.length
      continue
    }
    if(r?.won){
      const outcome=(r.trials.at(-1)??r.root).outcome
      assert.equal(outcome.hash,last.hash)
      assert.equal(outcome.timeout,last.timeout)
      rounds.push(r)
      won++
      continue
    }
    // No round exists for an initial success. A failed round can also
    // become a win when a later stream contributes another policy rule.
    // In either case the witness is a full trace, never a trial suffix.
    const witness=first.win?first:last
    assert.ok(witness.win&&Array.isArray(witness.trace),'Missing final winning trace on stream '+stream)
    assert.equal(witness.hash,last.hash)
    assert.equal(witness.timeout,last.timeout)
    const outcome={win:true,winner:proof.row.seat,hash:last.hash,timeout:last.timeout}
    rounds.push({stream,won:true,root:{trace:witness.trace,outcome},trials:[]})
    if(first.win)kept++
    else late++
  }
  assert.equal(kept,stats.kept)
  assert.equal(won,stats.wins)
  assert.equal(won+late,stats.gained)
  assert.equal(rounds.length+nonwins,p.config.streams.length)
  // audit always replays stream zero. Every final win above is additionally
  // replayed under a new controller, comparing all seats' commands.
  const result=audit(proof,data,{...record,rounds},controller)
  assert.equal(result.wins,1+rounds.length)
  return {id,kept,won,late,nonwins,actions:result.actions+lossActions}
}

if(workerData?.startsWith?.(tag)){
  const {p,book,stamp}=ready(true)
  assert.equal(workerData,stamp)
  const M=runtime()
  await batch(new URL(import.meta.url),stamp,null,task=>{
    const restore=installKnownForts(M)
    try{return verifyMap(task,p,book)}finally{restore()}
  })
}

export async function auditFit({threads=10}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=16,'Expected 1 to 16 threads')
  const {p,book,stamp}=ready(false)
  const results=await batch(new URL(import.meta.url),stamp,p.order,null,threads)
  assert.deepEqual(results.map(r=>r.id),p.order.map(label))
  const sum=field=>results.reduce((s,r)=>s+r[field],0)
  const nonwins=sum('nonwins'),finalWins=sum('kept')+sum('won')+sum('late')
  assert.equal(finalWins,book.kept+book.gained)
  assert.equal(finalWins+nonwins,book.episodes)
  assert.equal(digest(read(join(dir,'summary.json'))),digest(book),'Fit changed during audit')
  return {fit:digest(book),maps:book.maps,streams:[0,...p.config.streams],replays:book.maps+book.episodes,
    sourceWins:book.maps,finalWins,initialWins:sum('kept'),roundWins:sum('won'),lateWins:sum('late'),
    nonwins,actions:sum('actions')}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string',default:'10'}}})
  console.log(JSON.stringify(await auditFit({threads:Number(v.threads)})))
}
