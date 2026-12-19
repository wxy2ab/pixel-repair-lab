import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir,fitStreams,testStreams,harness} from './mistvale-evolution-polish-run.mjs'
import {improve} from './mistvale-evolution-polish-improve.mjs'
import {dominates,follows} from './mistvale-evolution-polish-policy.mjs'
import {summarize} from './mistvale-evolution-reactive-stats.mjs'

const folder=join(dir,'evaluation')
const compact=({events,...data})=>data
export async function evaluate({threads=9,verify=false}={}){
  // One committed cutoff, determined before opening the test streams.
  const until=6
  const frozen=await improve({until,verify:true})
  const {study:reader,policies,bank,key}=frozen
  const study=harness({threads,verify})
  const {job,tasks,load}=study
  assert.equal(study.key,reader.key)
  const config={source:version(['polish-evaluate','reactive-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')),
    until,key,policies,testStreams}
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(folder,'config',config,verify)
    const unique=new Map()
    function schedule(i,s,p){
      const j=job(i,s,p)
      unique.set(digest(j),j)
    }
    for(const [i,policy] of policies.entries()){
      for(const s of fitStreams)schedule(i,s,policy)
      for(const s of testStreams){
        assert.ok(!fitStreams.includes(s))
        schedule(i,s,policy)
        schedule(i,s)
      }
    }
    // Run final policies from initial state, including every previously
    // protected stream. All historical successes must still be reproducible.
    const jobs=[...unique.values()]
    await study.run(jobs)
    const games=[],training=[]
    for(const [i,task] of tasks.entries()){
      for(const [j,stream] of fitStreams.entries()){
        const g=load(job(i,stream,policies[i])),before=load(job(i,stream))
        const accepted=bank[i][j]
        assert.equal(g.hash,accepted.hash)
        assert.equal(g.win,accepted.win)
        assert.equal(g.rounds,accepted.rounds)
        assert.equal(g.losses,accepted.losses)
        assert.equal(g.ownActions,accepted.ownActions)
        assert.ok(g.hash===before.hash||dominates(g,before))
        training.push({id:label(task),stream,before:compact(before),after:compact(g)})
      }
      for(const stream of testStreams){
        const a=load(job(i,stream)),b=load(job(i,stream,policies[i]))
        assert.equal(a.combat,b.combat)
        if(follows(policies[i],a.events))assert.equal(a.hash,b.hash)
        games.push({stage:task.stage,i:task.i,players:study.proofs[i].row.config.sides,stream,
          before:compact(a),after:compact(b)})
      }
    }

    const report=summarize(games.map(t=>({...t,baseline:t.before.win,recipe:t.before.win,
      learned:t.after.win,changed:t.before.hash!==t.after.hash})))
    const group=rows=>({episodes:rows.length,before:rows.filter(g=>g.before.win).length,
      after:rows.filter(g=>g.after.win).length,
      faster:rows.filter(g=>g.before.win&&g.after.win&&g.before.rounds>g.after.rounds).length,
      slower:rows.filter(g=>g.before.win&&g.after.win&&g.before.rounds<g.after.rounds).length,
      timeoutBefore:rows.filter(g=>g.before.timeout).length,timeoutAfter:rows.filter(g=>g.after.timeout).length})
    const summary={key:digest(config),training:group(training),test:{...group(games),
      changed:report.changed,...report.learnedVsBaseline},method:report.method}
    write(folder,'summary',{...summary,trainingGames:training,games},verify)
    return summary
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(JSON.stringify(await evaluate(v)))
}
