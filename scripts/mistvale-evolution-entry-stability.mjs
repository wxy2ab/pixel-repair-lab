// Independent development diagnostic. Keep everything before the
// decision unchanged, then compare on two fresh future combat streams.
// Never used as training labels or to adjust gate parameters.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {trials as immediate} from './mistvale-evolution-joint-student-games.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {sample} from './mistvale-evolution-entry-repeats.mjs'
import {entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {trials,fresh} from './mistvale-evolution-entry-live.mjs'
import {counterfactual} from './mistvale-evolution-entry-suffix.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-entry-live.mjs','mistvale-evolution-entry-repeats.mjs',
  'mistvale-evolution-entry-suffix.mjs'])
const tag='entry-stability/'+revision
if(workerData===tag){
  const M=runtime(),{model}=loadModel(),{brain}=trained()
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag,null,job=>{
    const value=counterfactual(M,job,model,brain)
    const link=digest([job.key,value])
    assert.ok(!existsSync(job.file))
    compress(job.file,{value,link})
    return link
  })
}
export async function run({verify=false,threads=4}={}){
  const {dir,gate,key}=frozen()
  const sets=[],jobs=[]
  for(const index of [20,21]){
    const group='dev-'+index
    fresh(group)
    const a=immediate.readTrial(group,'student'),b=trials.readTrial(group,'entry')
    const picks=sample(a.rows)
    sets.push({index,picks,source:[a.summary.hash,b.summary.hash]})
    for(const {j} of picks){
      const record=a.jobs[j],{row,data}=immediate.unpack(record)
      assert.deepEqual(row,a.rows[j])
      const opening=data.events[0]
      jobs.push({index,j,record,opening,policy:a.policy,now:{hash:data.hash},
        expected:b.rows[j].results.trial.hash,streams:[0,2,3]})
    }
  }
  const plan={revision,key,sets},id=digest(plan),folder=join(dir,'stability',id)
  assert.equal(new Set(jobs.map(t=>t.record.base.terrain)).size,jobs.length)
  for(const t of jobs){
    t.file=join(folder,'games',t.index+'-'+t.j+'.json.gz')
    t.key=digest([id,t.index,t.j,t.record.base.hash,t.expected])
  }
  const locked=verify||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>!existsSync(t.file))
    if(locked)assert.equal(todo.length,0)
    if(todo.length)await batch(url,tag,todo,null,threads)
    const rows=jobs.map(t=>{
      const {link,value}=packed(t.file)
      assert.equal(link,digest([t.key,value]))
      const choice=entryChoice(value.input,gate),{seat,i}=t.record.proof.row
      assert.deepEqual(value.evidence.map(e=>e.stream),t.streams)
      const games=value.evidence.map(({stream,rng,games,results})=>{
        assert.equal(rng,offsetCombat(value.initial,stream))
        for(const [j,g] of games.entries()){
          assert.deepEqual(results[j],terminal(g,seat))
          assert.equal(traceHash(g.trace.slice(0,value.offset)),traceHash(t.record.base.trace.slice(0,value.offset)))
        }
        if(!stream){
          assert.equal(results[0].hash,t.record.base.hash)
          assert.equal(results[1].hash,t.now.hash)
          assert.equal(results[choice].hash,t.expected)
        }
        return {stream,wins:[0,1,2,choice].map(a=>+results[a].win)}
      })
      return {i,seat,choice,link,games}
    })
    const wins=games=>[0,1,2,3].map(j=>games.reduce((n,r)=>n+r.wins[j],0))
    const summary={id,hash:digest(rows),maps:rows.length,order:['keep','now','defer','entry'],
      choices:[0,1,2].map(k=>rows.filter(t=>t.choice===k).length),
      original:wins(rows.map(t=>t.games[0])),shifted:wins(rows.flatMap(t=>t.games.slice(1))),
      streams:[1,2].map(k=>wins(rows.map(t=>t.games[k])))}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:o}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({threads:Number(o.threads??4),verify:o.verify})
}
