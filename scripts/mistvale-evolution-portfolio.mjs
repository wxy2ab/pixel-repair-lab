// A scheduler consumes two deterministic streams of interventions. Each
// stream sees only its own history and local allowance. A single outer
// counter charges the actual total across both. Never skip a costly loss.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'

export function replaySchedule(pair,plan){
  assert.match(plan,/^[BG]+$/)
  const cap=Math.ceil(pair.work.root*.75*plan.length)
  const cursors={B:0,G:0},arms={B:pair.beam,G:pair.greedy}
  const cache=new Map(),trace=[]
  let spent=0,win=false,hits=0
  for(const requested of plan){
    if(spent>=cap||win)break
    let trial,arm
    for(const which of [requested,requested==='B'?'G':'B']){
      const stream=arms[which].trials
      while(cursors[which]<stream.length){
        const t=stream[cursors[which]++]
        // The list of edits is known when proposing the next branch.
        // Check a cache hit against the archived result for consistency.
        const key=JSON.stringify(t.edits)
        if(cache.has(key)){
          assert.equal(cache.get(key),t.after.hash)
          hits++
          continue
        }
        trial=t
        arm=which
        cache.set(key,t.after.hash)
        break
      }
      if(trial)break
    }
    if(!trial)break
    spent+=trial.cost.actions
    trace.push({arm,index:cursors[arm]-1,spent})
    win=trial.eligible&&trial.after.win&&spent<=cap
  }
  return {i:pair.i,win,spent,over:spent>cap,hits,trace}
}
export function tally(records,plan){
  const runs=records.map(r=>replaySchedule(r,plan))
  const sum=fn=>runs.reduce((a,b)=>a+fn(b),0)
  return {plan,wins:sum(t=>+t.win),spent:sum(t=>t.spent),over:sum(t=>+t.over),
    hits:sum(t=>t.hits),trials:sum(t=>t.trace.length),won:runs.filter(t=>t.win).map(t=>t.i)}
}
export function selectSchedule(records,budget=4){
  assert.ok(Number.isInteger(budget)&&budget>0&&budget<=8&&records.length)
  const plans=Array.from({length:2**budget},(_,i)=>i.toString(2).padStart(budget,'0')
    .replaceAll('0','B').replaceAll('1','G'))
  return plans.map(p=>tally(records,p)).sort((a,b)=>b.wins-a.wins||a.spent-b.spent)[0]
}
const dir=join(root,'training/mistvale/evolution')
function readPanel(path){
  const config=read(join(path,'config.json')),summary=read(join(path,'summary.json'))
  assert.equal(summary.key,digest(config))
  const hashes=[]
  const pairs=config.jobs.map(({i,origin})=>{
    const d=packed(join(path,'games',i+'.json.gz'))
    assert.equal(d.key,summary.key)
    assert.equal(d.origin,origin)
    assert.equal(d.hash,digest(d.result))
    hashes.push(d.hash)
    return d.result.pair??d.result
  })
  assert.equal(digest(hashes),summary.games)
  return {pairs,summary}
}
export function portfolio(verify=false){
  const source=version([import.meta.url])
  const train=readPanel(join(dir,'ceiling/river-4-12'))
  const fit=selectSchedule(train.pairs)
  const record=(name,value)=>{
    const path=join(dir,'portfolio',name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(value))
    else save(path,value)
  }
  const choice={source,train:digest(train.summary),fit}
  record('selection',choice)
  const path=join(dir,'validation/river-5-4')
  if(!existsSync(join(path,'summary.json'))&&!verify)return choice
  const test=readPanel(path)
  const seen=new Set(train.pairs.map(t=>t.seed))
  assert.ok(test.pairs.every(t=>!seen.has(t.seed)))
  const selected=tally(test.pairs,fit.plan)
  const alternating=tally(test.pairs,'BGBG')
  const report={choice:digest(choice),test:digest(test.summary),selected,alternating,
    greedy:test.summary.greedy.wins,beam:test.summary.beam.wins}
  record('validation',report)
  return report
}
if(import.meta.main)console.log(portfolio(process.argv.includes('--verify')))
