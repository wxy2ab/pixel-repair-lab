// Extend the immutable training index. A lower-loss solution to a previously
// solved assignment changes its preferred replay, never the coverage count.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {checkedBook,verifyWin,indexAttempt,merge} from './mistvale-evolution-entry-archive.mjs'
import {trials as incumbent} from './mistvale-evolution-vigil-games.mjs'
import {trials as sector} from './mistvale-evolution-vigil-sector-games.mjs'
import {trials as angle} from './mistvale-evolution-vigil-angle-games.mjs'

export const previous='7b5499f53d297c260e145999e8773942ee651d3aa3c9586df8fd6f7760061b7e'
const arms=[['vigil-sector',sector],['vigil-angle',angle]]
const revision=version([import.meta.url,...['entry-archive','duty-trial','duty-rescue','march-recover',
  'march-archive','joint-recover','vigil-games','vigil-sector-games','vigil-angle-games',
  'rendezvous-play','rescue'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const folderFor=key=>join(home,'recovery',key)
const load=key=>checkedBook(key,read(join(folderFor(key),'summary.json')))
const totals=(previous,{added,improved,training})=>({previous,added,improved,training})

// Replay old decisions from the cumulative root, oldest first, including
// dominated wins so ties keep the first proof on every incremental merge.
export function history(prior,lookup){
  const baseKey=prior.cumulative.previous,chain=[],seen=new Set()
  let cursor=prior
  for(;;){
    const key=cursor.previous
    assert.ok(key&&!seen.has(key),'Broken recovery chain')
    seen.add(key)
    const older=lookup(key)
    assert.deepEqual(older.ids,prior.ids)
    const folded=combine(older,cursor.extra)
    for(const field of Object.keys(folded))assert.deepEqual(cursor[field],folded[field])
    chain.unshift(cursor.extra)
    if(key===baseKey){
      const extra=chain.flat(),all=combine(older,extra)
      assert.deepEqual(all.best,prior.best)
      assert.deepEqual(totals(key,all),prior.cumulative)
      return {baseline:older,extra}
    }
    cursor=older
  }
}

export function sameAssignment(old,attempt){
  for(const field of ['j','id','base','combat','terrain','players','seat'])
    assert.equal(attempt[field],old[field],field+' changed in '+attempt.mode)
}

export function archive({verify=false}={}){
  const prior=load(previous),past=history(prior,load)
  const ref=incumbent.readTrial('hard','vigil')
  assert.deepEqual(ref.summary,prior.receipts.vigil)
  assert.deepEqual(ref.jobs.map(job=>job.id),prior.ids)
  const reference=prior.attempts.filter(t=>t.mode==='vigil')
  assert.deepEqual(reference.map(t=>t.id),prior.ids)
  const jobs=new Map(ref.jobs.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)

  const receipts={},attempts=[],wins=[]
  for(const [mode,trials] of arms){
    const db=trials.readTrial('hard',mode)
    assert.equal(db.plan.mode,mode)
    for(const k of ['group','source','tasks','model','policy','base'])assert.deepEqual(db.plan[k],ref.plan[k])
    receipts[mode]=db.summary
    for(const [j,job] of db.jobs.entries()){
      const value=trials.unpack(job)
      const t=indexAttempt(mode,job,ref.rows[j].results.control,db.rows[j],value)
      sameAssignment(reference[j],t)
      attempts.push(t)
      if(t.result.win)wins.push({job,t,data:value.data})
    }
  }
  const extra=wins.map(({job,t,data})=>witness(job,t.mode,data,t.result,
    {mode:t.mode,source:t.link},verify))
  for(const w of extra)audit(w)
  const union=merge(prior,attempts,extra,arms.map(([mode])=>mode))
  const all=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(all.best,union.best)
  assert.deepEqual(all.remaining,union.remaining)
  assert.equal(all.training.after,union.training.after)
  const cumulative=totals(prior.cumulative.previous,all)
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),folder=folderFor(key)
  write(folder,'summary',{key,...body},verify)
  checkedBook(key,read(join(folder,'summary.json')))
  console.log(JSON.stringify({key,attempts:attempts.length,wins:extra.length,added:union.added,
    improved:union.improved,training:union.training,remaining:union.remaining.length}))
  return {key,folder,body}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  archive(values)
}
