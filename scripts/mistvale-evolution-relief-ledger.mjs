// Hindsight coverage only. Reconstruct the frozen retry queue, bind all
// losses and gains, and natively replay every new winning command trace.
// The producer's files are never modified. Only published receipts count.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {digest,read,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {index} from './mistvale-evolution-tempo-index.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {folder as atlas,summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {choose,queue,routes} from './mistvale-evolution-beacon-retry.mjs'
import {verifyResult} from './mistvale-evolution-beacon-adapt.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

const anchor='087d711685ab109c36d74d970079ffd9d41c706873ade3afbb1afc49c2ce0018'
const retry='94a65db901e1f3b6a550ed638c7242c3415a25f6a76e1fe8fc411538e81ea44a'
const training=join(root,'training/mistvale/evolution')
export const home=join(training,'relief','ledger')
const src=join(training,'beacon','retry',retry)
const get=(dir,k)=>read(join(dir,k+'.json'))
const revision=version([import.meta.url,...['tempo-index','sentry-atlas','beacon-atlas','beacon-search',
  'beacon-retry','beacon-adapt','council-games','fork-play','fork-source','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
const location=t=>[t.index,t.i,t.seat,t.terrain,t.players]
const identity=t=>[t.terrain,t.seat].join('/')
const tally=rows=>Object.fromEntries([2,3,4].map(n=>[n,summary(rows.filter(t=>t.players===n))]))

// records contain only wins beyond the previous checkpoint, each with
// a native replay witness. Preserve the original beacon reference in
// previous, so summary.additional is still cumulative from that atlas.
export function merge(prior,records){
  const rows=prior.map(t=>({...t}))
  const bySeat=new Map(rows.map(t=>[identity(t),t]))
  assert.equal(bySeat.size,rows.length)
  assert.equal(new Set(rows.map(id)).size,rows.length)
  const seen=new Set(),added=[],kept=[]
  for(const {job,witness,pass,n} of records){
    const t=bySeat.get(identity(job))
    assert.equal(job.rival,'v1312')
    assert.equal(job.split,'search')
    assert.deepEqual(location(job),location(t))
    assert.ok(!seen.has(id(t)),'Repeated winning seat')
    seen.add(id(t))
    const {arm,score,witnessed}=witness
    assert.ok(score.win&&!score.timeout&&score.winner===t.seat&&witnessed?.link)
    const attempt={n,pass,id:id(t),arm,hash:score.hash,was:t.score.hash}
    if(!better(t.score,score)){kept.push(attempt);continue}
    added.push({...attempt,newWin:!t.score.win})
    Object.assign(t,{arm,score,witnessed})
  }
  const before=summary(prior),after=summary(rows)
  const fresh=added.filter(t=>t.newWin).length
  assert.equal(after.won,before.won+fresh)
  assert.ok(after.complete>=before.complete&&after.none<=before.none)
  return {rows,added,kept,fresh,refinements:added.length-fresh}
}

export function checkpoint(attempts,key,pass,counts,wins){
  return {key,pass,n:attempts.length,wins,counts,hash:digest(attempts)}
}
export function schedule(jobs,first){
  assert.equal(first.attempts.length,jobs.length)
  const firstWins=first.attempts.filter(t=>t.score.win)
  assert.deepEqual(firstWins.map(q=>q.id),first.wins.map(q=>q.id))
  const tasks=jobs.map((job,i)=>{
    const a=first.attempts[i]
    assert.equal(a.id,id(job))
    assert.equal(a.pass,1)
    return {job,pass:1}
  })
  return tasks.concat(tasks.filter((_,j)=>!first.attempts[j].score.win).map(({job})=>({job,pass:2})))
}
function archive(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const parent=index(true)
  assert.equal(parent.key,anchor)
  const old=get(parent.dir,'plan'),plan=get(join(training,old.primary),'plan')
  const start=get(src,'plan'),a=get(atlas,'summary'),rows=get(atlas,'rows'),first=get(src,'pass-1')
  assert.equal(digest(plan),old.primary.split('/').at(-1))
  assert.equal(plan.through,300)
  assert.equal(plan.retries,retry)
  assert.equal(plan.prior,digest(get(src,'checkpoint-300')))
  assert.equal(digest(start),retry)
  assert.equal(digest(a),start.source)
  assert.equal(start.source,plan.source)
  assert.deepEqual(start.routes,routes)
  assert.equal(digest(rows),a.hash)
  assert.deepEqual(rows.map(location),parent.rows.map(location))
  const jobs=queue(rows)
  assert.deepEqual(jobs.map(t=>[t.i,t.seat,t.terrain]),start.jobs)
  const tasks=schedule(jobs,first),len=tasks.length
  const spec={revision,engine:fingerprint(),anchor,parent:digest(parent.stats),retry,
    source:start.source,first:digest(first),before:plan.through,split:'search',rival:'v1312'}
  const attempts=[],wins=[],counts={},records=[],seen=new Map(),getSource=input()
  function inspect({job:t,pass}){
    const n=attempts.length+1,label=id(t),{proof,env}=getSource(t)
    const {row}=proof
    assert.deepEqual([row.split,row.rival,row.i,row.seat,row.terrain,row.config.races.length],
      ['search','v1312',t.i,t.seat,t.terrain,t.players])
    const group=t.players+'/'+row.config.victory,history=seen.get(label)??[]
    assert.equal(history.length,pass-1)
    assert.ok(!history.some(x=>x.score.win))
    const arm=choose(counts,group,history)
    const file=join(src,'pass-'+pass,t.i+'-'+t.seat+'.json.gz')
    const {request,game,link}=packed(file)
    assert.equal(request,digest([retry,pass,arm,proof,env.config.policy]))
    assert.equal(link,digest([request,game]))
    assert.equal(game.data.terrain,t.terrain)
    const score=terminal(game.data,t.seat)
    verifyResult(score)
    const item={id:label,arm,group,pass,link,score,repairs:game.repairs.length}
    if(score.win){
      const proofOf={id:label,pass,arm,link,score}
      assert.deepEqual(get(src,'proof-'+t.i+'-'+t.seat),proofOf)
      wins.push(proofOf)
      if(n>plan.through){
        const witness=evidence(t,proof,arm,file,link,game.data,score)
        records.push({job:{...t,split:row.split,rival:row.rival},witness,pass,n})
      }
    }
    attempts.push(item)
    seen.set(label,[...history,item])
    for(const k of [arm,group+'/'+arm]){
      const c=counts[k]??={n:0,w:0}
      c.n++;c.w+=Number(score.win)
    }
    if(n%20===0||score.win)assert.deepEqual(get(src,'checkpoint-'+n),checkpoint(attempts,retry,pass,counts,wins))
    if(n===jobs.length)assert.deepEqual(first,{key:retry,pass:1,attempts,wins,counts,total:a.won+wins.length})
  }
  function through(mark,verify=false){
    const done=mark==='pass-2',end=done?len:Number(mark)
    assert.ok(Number.isSafeInteger(end)&&end>=400&&end<=len&&end>=attempts.length)
    const receipt=get(src,done?'pass-2':'checkpoint-'+end)
    while(attempts.length<end)inspect(tasks[attempts.length])
    assert.deepEqual(receipt,done?{key:retry,pass:2,attempts,wins,counts,total:a.won+wins.length}:
      checkpoint(attempts,retry,2,counts,wins))
    const {rows,added,kept,fresh,refinements}=merge(parent.rows,records)
    const next={...spec,through:end,final:done,receipt:digest(receipt),attempts:digest(attempts)}
    const key=digest(next),dir=join(home,key)
    const report={key,hash:digest(rows),...summary(rows),groups:tally(rows),added,kept,
      fresh,refinements,through:end,final:done,old:parent.stats.won,replayed:records.length,
      attempts:next.attempts,tryCount:end-plan.through,retryWins:wins.length}
    const locked=verify||existsSync(join(dir,'summary.json'))
    for(const [k,v] of Object.entries({plan:next,attempts,rows,summary:report}))write(dir,k,v,locked)
    return {key,dir,report,rows}
  }
  return {through,len}
}
export function run({through=400,verify=false}={}){
  const release=verify?()=>{}:lock(home)
  try{return archive().through(through,verify)}finally{release()}
}
export function pending(files,last,max){
  const values=files.map(k=>/^checkpoint-([1-9][0-9]*)\.json$/.exec(k)).filter(Boolean).map(r=>Number(r[1]))
    .filter(n=>n>last&&n>=400&&n<=max).sort((a,b)=>a-b)
  if(files.includes('pass-2.json'))values.push('pass-2')
  return values
}
function announce({key,report:r}){
  console.log(JSON.stringify({key,through:r.through,final:r.final,won:r.won,complete:r.complete,
    remaining:r.remaining.length,fresh:r.fresh,refinements:r.refinements,kept:r.kept.length,
    replayed:r.replayed,added:r.added.map(t=>[t.n,t.id,t.arm,t.newWin])}))
}
export async function follow(){
  const release=lock(home)
  try{
    const a=archive()
    let last=0,stamp=Date.now()
    while(true){
      for(const step of pending(readdirSync(src),last,a.len)){
        announce(a.through(step))
        if(step==='pass-2')return
        last=step;stamp=Date.now()
      }
      assert.ok(Date.now()-stamp<90*60*1000,'No new committed retry checkpoint for 90 minutes')
      await delay(15000)
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  if(v.follow){
    assert.ok(!v.through&&!v.verify)
    await follow()
  }else announce(run(v))
}
