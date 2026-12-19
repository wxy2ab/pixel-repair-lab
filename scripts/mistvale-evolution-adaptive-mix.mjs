// Offline replay of two independently advancing search streams. A cache
// hit must be known *before* the continuation: same complete list of edits,
// same menus and command prefixes. A coincident end result is insufficient.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {lineage} from './mistvale-evolution-adaptive-tree.mjs'
import {replaySchedule,tally,selectSchedule} from './mistvale-evolution-portfolio.mjs'

function stream(dir,key,task,arm,ref,budget){
  const records=[],trials=[]
  let link=digest([key,task,arm]),spent=0
  for(let k=0;k<=ref[arm].attempts;k++){
    const item=packed(join(dir,'games',task.stage+'-'+task.i,arm+'-'+k+'.json.gz'))
    assert.equal(link,item.prev)
    link=digest([link,item.data,item.cost])
    assert.equal(link,item.hash)
    records.push(item.data)
    if(!k){
      assert.equal(item.data.length,ref.root)
      continue
    }
    const {cost,outcome}=item.data
    assert.equal(ref[arm].moves[k-1].hash,outcome.hash)
    assert.equal(ref[arm].moves[k-1].actions,cost.actions)
    spent+=cost.actions
    trials.push({edits:lineage(records,k),after:outcome,cost,
      eligible:spent<=Math.ceil(.75*budget*ref.root)})
  }
  assert.equal(link,ref[arm].link)
  assert.equal(ref[arm].spent,spent)
  return {trials}
}

export function refit(pairs,budget){
  assert.ok(pairs.length>=5&&new Set(pairs.map(t=>t.i)).size===pairs.length)
  const folds=[],runs=[]
  for(let k=0;k<5;k++){
    const train=pairs.filter((_,i)=>i%5!==k),test=pairs.filter((_,i)=>i%5===k)
    const fit=selectSchedule(train,budget)
    const score=tally(test,fit.plan)
    folds.push({train:train.map(t=>t.i),test:test.map(t=>t.i),fit,score})
    runs.push(...test.map(t=>replaySchedule(t,fit.plan)))
  }
  const sum=k=>runs.reduce((s,t)=>s+t[k],0)
  const won=runs.filter(t=>t.win).map(t=>t.i)
  return {wins:won.length,won,spent:sum('spent'),hits:sum('hits'),trials:runs.reduce((s,t)=>s+t.trace.length,0),
    over:runs.filter(t=>t.over).length,folds,runs}
}

export function mix(verify=false){
  const dir=join(root,'training/mistvale/evolution/adaptive/river-6-vs-hard-6-budget-4')
  const book=read(join(dir,'until-4.json')),cfg=read(join(dir,'config.json'))
  assert.equal(digest(cfg),book.key)
  assert.equal(digest(book),read(join(dir,'paired.json')).panel)
  const pairs=book.games.map((game,i)=>{
    const task=cfg.tasks[i]
    assert.equal(task.stage,game.stage)
    assert.equal(task.i,game.i)
    return {i:game.i,work:{root:game.root},beam:stream(dir,book.key,task,'plain',game,4),
      greedy:stream(dir,book.key,task,'guided',game,4)}
  })
  // The legacy scheduler uses B and G as stream labels. Here they stand for
  // base and guided. Reproduce both original curves at the full cap.
  for(const [arm,plan] of [['plain','BBBB'],['guided','GGGG']]){
    const replay=tally(pairs,plan),expected=book.arms[arm]
    for(const k of ['wins','spent','over'])assert.equal(replay[k],expected[k])
    assert.deepEqual(replay.won.map(i=>'6-'+i),expected.solved)
  }
  const best=selectSchedule(pairs,4),alternating=tally(pairs,'BGBG'),heldOut=refit(pairs,4)
  const report={source:version([import.meta.url,'mistvale-evolution-portfolio.mjs',
    'mistvale-evolution-adaptive-tree.mjs']),panel:digest(book),best,alternating,heldOut}
  const file=join(dir,'mix.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(report))
  else save(file,report)
  return report
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const {best,alternating,heldOut:{runs,folds,...heldOut}}=mix(values.verify)
  console.log({best,alternating,heldOut,plans:folds.map(t=>t.fit.plan)})
}
