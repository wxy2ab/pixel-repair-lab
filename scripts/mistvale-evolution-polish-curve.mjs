// Compare the original, half-budget and full-budget policies on the same
// previously unopened combat streams. Never feed these results into improve.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {summarize} from './mistvale-evolution-reactive-stats.mjs'
import {dir,fitStreams,testStreams,harness} from './mistvale-evolution-polish-run.mjs'
import {improve} from './mistvale-evolution-polish-improve.mjs'
import {dominates,follows} from './mistvale-evolution-polish-policy.mjs'

export function panel(until){
  assert.ok(Number.isSafeInteger(until)&&until>=12&&until%6===0&&until*2<=0xffffffff)
  const streams=Array.from({length:4},(_,j)=>2*until-3+j)
  assert.ok(streams.every(s=>!fitStreams.includes(s)&&!testStreams.includes(s)))
  return {rounds:[0,until/2,until],streams}
}

export function compare(rows,from,to){
  let gained=0,lost=0,changed=0,faster=0,slower=0,roundsSaved=0
  for(const {games} of rows){
    const a=games[from],b=games[to]
    assert.equal(a.combat,b.combat)
    if(a.hash!==b.hash)changed++
    else assert.deepEqual([a.win,a.rounds,a.losses,a.timeout],[b.win,b.rounds,b.losses,b.timeout])
    if(b.win&&!a.win)gained++
    if(a.win&&!b.win)lost++
    if(a.win&&b.win){
      if(b.rounds<a.rounds)faster++
      if(b.rounds>a.rounds)slower++
      roundsSaved+=a.rounds-b.rounds
    }
  }
  return {gained,lost,changed,faster,slower,roundsSaved}
}

function describe(rows){
  const byRound=f=>[0,1,2].map(j=>rows.filter(r=>f(r.games[j])).length)
  return {games:rows.length,wins:byRound(g=>g.win),timeouts:byRound(g=>g.timeout),
    first:compare(rows,0,1),second:compare(rows,1,2),total:compare(rows,0,2)}
}

export async function curve({until=12,threads=8,verify=false}={}){
  const {rounds,streams}=panel(until)
  const folder=join(dir,'curve','round-'+until)
  const unlock=verify?()=>{}:lock(dir)
  try{
    const study=harness({threads,verify})
    const {tasks,proofs,seeds,job,load}=study
    const mid=await improve({until:rounds[1],verify:true})
    const end=await improve({until,verify:true})
    for(const x of [mid,end])assert.equal(x.study.key,study.key)
    const policies=[seeds,mid.policies,end.policies]
    const config={rounds,streams,source:version([import.meta.url,'mistvale-evolution-reactive-stats.mjs']),
      keys:[study.key,mid.key,end.key],policies}
    write(folder,'config',config,verify)
    const jobs=new Map(),train=[],test=[]
    for(const [i,task] of tasks.entries()){
      for(const stream of [...fitStreams,...streams]){
        const row={stage:task.stage,i:task.i,players:proofs[i].row.config.sides,stream}
        const ids=policies.map(p=>{
          const j=job(i,stream,p[i]),id=digest(j)
          jobs.set(id,j)
          return id
        })
        const set=fitStreams.includes(stream)?train:test
        set.push({i,row,ids})
      }
    }
    await study.run([...jobs.values()])
    function unpack({i,row,ids}){
      const games=ids.map(id=>load(jobs.get(id)))
      const j=fitStreams.indexOf(row.stream)
      for(const k of [1,2]){
        const a=games[k-1],b=games[k]
        if(follows(policies[k][i],a.events))assert.equal(a.hash,b.hash)
        if(j>=0){
          const expected=(k===1?mid:end).bank[i][j]
          assert.deepEqual([b.hash,b.win,b.rounds,b.losses,b.ownActions],
            [expected.hash,expected.win,expected.rounds,expected.losses,expected.ownActions])
          assert.ok(a.hash===b.hash||dominates(b,a))
        }
      }
      return {...row,games:games.map(({events,...rest})=>rest)}
    }
    const training=train.map(unpack),heldOut=test.map(unpack)
    const stats=summarize(heldOut.map(({games,...row})=>({...row,baseline:games[0].win,
      recipe:games[1].win,learned:games[2].win,changed:games[1].hash!==games[2].hash})))
    const summary={key:digest(config),rounds,streams,training:describe(training),test:describe(heldOut),
      first:stats.recipeVsBaseline,second:stats.learnedVsRecipe,total:stats.learnedVsBaseline,method:stats.method}
    write(folder,'summary',{...summary,trainingGames:training,heldOut},verify)
    return summary
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['until','threads'])if(v[k])v[k]=Number(v[k])
  console.log(JSON.stringify(await curve(v)))
}
