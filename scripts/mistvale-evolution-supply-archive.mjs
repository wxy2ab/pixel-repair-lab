// Only the still-unsolved assignments were run. Keep the original cohort's
// indices, and attach the actual local indices and branch files separately.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {trials as sector} from './mistvale-evolution-vigil-sector-games.mjs'
import {readTrial,unpack} from './mistvale-evolution-vigil-cycle-games.mjs'
import {previous,run} from './mistvale-evolution-supply-games.mjs'
import {sameAssignment,history} from './mistvale-evolution-entry-sector-archive.mjs'
import {checkedBook,verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'

export {previous}
const revision=version([import.meta.url,...['entry-archive','entry-sector-archive','march-recover',
  'joint-recover','vigil-sector-games','vigil-cycle-games','supply-games','supply-menu']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
const path=key=>join(home,'recovery',key)
const name=file=>relative(root,file).replaceAll('\\','/')
const load=key=>checkedBook(key,read(join(path(key),'summary.json')))

export function incremental(prior,attempts,extra){
  const byId=Map.groupBy(attempts,t=>t.id)
  const seen=new Set()
  for(const t of attempts){
    assert.equal(prior.remaining[t.local],t.id)
    assert.equal(prior.ids[t.j],t.id)
    assert.ok(t.file&&t.link&&!seen.has(t.file)&&!seen.has(t.link))
    seen.add(t.link)
    seen.add(t.file)
  }
  assert.deepEqual([...byId.keys()],prior.remaining)
  for(const list of byId.values()){
    const cycle=list.filter(t=>t.mode==='vigil-cycle')
    assert.equal(cycle.length,1)
    const forks=list.filter(t=>t.mode.startsWith('supply-'))
    assert.equal(forks.length+1,list.length)
    assert.deepEqual(forks.map(t=>t.arm),forks.map((_,i)=>i))
    assert.equal(new Set(forks.map(t=>t.result.hash)).size,forks.length)
  }
  const wins=attempts.filter(t=>t.result.win)
  assert.equal(extra.length,wins.length)
  for(const [i,w] of extra.entries()){
    const a=wins[i]
    for(const key of ['id','mode','terrain','combat','players','seat','base','result'])
      assert.deepEqual(w[key],a[key])
    assert.equal(w.result.winner,w.seat)
    assert.equal(w.orders.length,a.orders)
    assert.equal(w.origin.source,a.link)
  }
  const union=combine(prior,extra)
  assert.deepEqual(union.improved,[])
  assert.equal(union.added.length,new Set(wins.map(w=>w.id)).size)
  return union
}

export async function archive({verify=false}={}){
  const prior=load(previous),past=history(prior,load)
  const old=sector.readTrial('hard','vigil-sector')
  assert.deepEqual(old.summary,prior.receipts['vigil-sector'])
  assert.deepEqual(old.jobs.map(t=>t.id),prior.ids)
  const jobs=new Map(old.jobs.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)
  const supply=await run({verify:true})
  const cycle=readTrial()
  assert.deepEqual(supply.rows.map(t=>t.id),prior.remaining)
  assert.deepEqual(cycle.jobs.map(t=>t.id),prior.remaining)
  assert.equal(cycle.plan.mode,'vigil-cycle')
  const plan=read(join(supply.dir,'plan.json'))
  assert.equal(plan.previous,previous)
  assert.equal(digest(plan),supply.key)
  const attempts=[],wins=[]
  for(const [local,s] of supply.rows.entries()){
    const original=jobs.get(s.id),fixed=prior.attempts.find(t=>t.id===s.id&&t.mode==='vigil-sector')
    const {seat,players,terrain}=s
    const anchor={id:s.id,j:original.j,local,seat,players,terrain,combat:s.combat,base:s.control.hash}
    sameAssignment(fixed,anchor)
    assert.equal(original.base.combat,s.combat)
    assert.equal(local,s.j)
    assert.equal(digest(original.proof),s.proof)
    assert.deepEqual(terminal(original.base,seat),s.control)
    for(const t of s.attempts){
      const file=join(supply.dir,'games',local+'-'+t.arm+'.json.gz')
      attempts.push({...anchor,mode:'supply-'+t.mode,file:name(file),link:t.link,arm:t.arm,
        first:s.offset,orders:1,result:t.result})
      if(t.result.win){
        const win=supply.wins.find(w=>w.origin.source===t.link)
        assert.ok(win)
        wins.push(win)
      }
    }
    const job=cycle.jobs[local],{data,row}=unpack(job)
    assert.deepEqual(row,cycle.rows[local])
    assert.equal(digest(job.proof),s.proof)
    assert.equal(job.base.hash,anchor.base)
    assert.equal(cycle.plan.tasks[local][1],fixed.link)
    assert.deepEqual(terminal(job.control,seat),fixed.result)
    const result=terminal(data,seat),mode=cycle.plan.mode
    assert.equal(result.hash,row.results.trial.hash)
    attempts.push({...anchor,mode,file:name(job.file),link:row.link,
      first:data.events[0]?.offset??null,orders:data.events.length,result})
    if(result.win)wins.push({job,mode,data,result,
      origin:{mode,source:row.link,begin:job.begin,plan:cycle.key}})
  }
  assert.equal(attempts.length,supply.summary.attempts+cycle.summary.count)
  const extra=wins.map(w=>witness(w.job,w.mode,w.data,w.result,w.origin,verify))
  for(const w of extra)audit(w)
  const union=incremental(prior,attempts,extra)
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  assert.deepEqual(full.remaining,union.remaining)
  assert.equal(full.training.after,union.training.after)
  const cumulative={previous:prior.cumulative.previous,added:full.added,
    improved:full.improved,training:full.training}
  const receipts={supply:supply.summary,'vigil-cycle':cycle.summary}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),folder=path(key)
  write(folder,'summary',{key,...body},verify)
  const checked=checkedBook(key,read(join(folder,'summary.json')))
  history(checked,load)
  console.log(JSON.stringify({key,attempts:attempts.length,added:union.added,
    improved:union.improved,training:union.training,remaining:union.remaining.length}))
  return {key,folder,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values)
