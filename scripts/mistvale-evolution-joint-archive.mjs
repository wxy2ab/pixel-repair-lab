// Immutable union. Compare the new supply branch and reopened paths to the
// incumbent for the same assignment, preserving superseded trajectories.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {widen} from './mistvale-evolution-joint-widen.mjs'
import {trials} from './mistvale-evolution-joint-reach-games.mjs'
import {single} from './mistvale-evolution-joint-single.mjs'

export async function archive({verify=false,passes=2}={}){
  const {old,receipts,wins}=await widen({passes,verify:true})
  const baseline=read(join(home,'recovery',old.body.previous,'summary.json'))
  const extra=[]
  for(const w of wins){
    const {record,pick,data,link,result,turn,key}=w
    const {window,round,script}=pick
    extra.push(witness(record,'widen-'+turn,data,result,{turn,key,link,window,round,script},verify))
  }
  const reach=trials.readTrial('hard','reach')
  assert.deepEqual(reach.jobs.map(t=>t.id),old.body.ids)
  for(const job of reach.jobs){
    const {data,row}=trials.unpack(job)
    assert.deepEqual(row,reach.rows[job.j])
    if(row.results.trial.win)extra.push(witness(job,'reach',data,row.results.trial,{source:row.link},verify))
  }
  const one=await single({verify:true})
  for(const [i,job] of one.jobs.entries())for(const [j,t] of job.choices.entries()){
    const {result,link}=one.rows[i].choices[j]
    if(result.win){
      const {data}=packed(t.file)
      extra.push(witness(job.record,'single',data,result,{source:link,round:t.round,script:[t.mode]},verify))
    }
  }
  const union=combine(old.body,extra)
  const net=combine(baseline,[...old.body.extra,...extra])
  assert.equal(net.training.after,union.training.after)
  assert.deepEqual(net.best,union.best)
  for(const s of union.best){
    const copy=packed(join(root,s.file))
    assert.equal(copy.link,s.link)
    assert.equal(copy.data.hash,s.result.hash)
    assert.equal(traceHash(copy.data.trace),s.result.hash)
    assert.equal(copy.data.result.winner,s.seat)
  }
  const revision=version([import.meta.url,...['joint-widen','joint-recover','joint-reach','joint-reach-games']
    .map(t=>'mistvale-evolution-'+t+'.mjs')])
  const body={revision,previous:old.key,ids:old.body.ids,passes,
    receipts:{reach:reach.summary,widen:receipts,single:one.summary},extra,...union,
    cumulative:{previous:baseline.key,added:net.added,improved:net.improved,training:net.training}}
  const key=digest(body),folder=join(home,'recovery',key)
  write(folder,'summary',{key,...body},verify)
  console.log(JSON.stringify({key,...body.cumulative,remaining:union.remaining.length,best:union.best
    .filter(t=>net.added.includes(t.id)).map(t=>[t.id,t.mode,t.result.rounds,t.result.losses])}))
  return {key,folder,body}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{verify:{type:'boolean'},passes:{type:'string'}}})
  await archive({...o,passes:Number(o.passes??2)})
}
