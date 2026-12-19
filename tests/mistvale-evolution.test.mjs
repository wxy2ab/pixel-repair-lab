import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execute,options} from '../scripts/train-mistvale-evolution.mjs'
import {read,stagePath} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {diagnose,mutations,plannerGate,learnProgram,failureAnalysis} from '../scripts/mistvale-evolution-strategy.mjs'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {match} from '../scripts/mistvale-evolution-jobs.mjs'

const outcome=(win=false,timeout=false)=>({win,timeout,turns:20,attacks:40,
  score:win?.8:timeout?0:-.85,hash:String(win),rounds:20,hp:[200,100]})
const wind={wind:2,horn:1,armor:1,force:6,commit:85}
test('Program fitting rejects losses and preserves a public-rule branch on unseen training folds',()=>{
  const group={program:wind,pairs:Array.from({length:128},(_,i)=>({
    context:{sides:i%2+2},seed:i+1,seat:0,base:outcome(i%2===1),candidate:outcome(i%2===0)
  }))}
  const good=learnProgram([group])
  assert.equal(good.accept,true)
  assert.deepEqual(good.program,{split:'sides',cut:2,left:wind,right:null})
  assert.equal(good.foldResult.gained,64)
  for(const p of group.pairs)p.candidate=outcome(false)
  assert.equal(learnProgram([group]).accept,false)
  group.pairs[0].seed=2
  assert.throws(()=>learnProgram([group]))
})
test('A searcher must improve within both action and branch budgets',()=>{
  const root=outcome(),arm=actions=>({root,terrain:'a',cost:{branches:1,actions},
    trials:[{cost:{actions},after:outcome(true),accepted:true}]})
  const rows=Array.from({length:18},(_,i)=>({config:{seed:i+1},seat:0,rootCost:{actions:100},
    ...arm(100),probe:arm(75)}))
  const test=plannerGate(rows,1)
  assert.equal(test.promote,true)
  assert.equal(test.work.candidateUsed,test.work.ceiling)
  for(const r of rows)r.probe=arm(76)
  assert.equal(plannerGate(rows,1).promote,false)
  rows[0].probe.cost.branches=2
  assert.throws(()=>plannerGate(rows,1))
})
test('Stagnation changes selection, search and program allocation without resetting on a planner-only win',()=>{
  const failure=failureAnalysis([{i:0,base:outcome(true),candidate:outcome(false,true),seat:0}])
  assert.equal(failure.cases['ahead-at-timeout'].count,1)
  const history=[]
  for(let stage=1;stage<=6;stage++){
    const d=diagnose(history,3),proposals=mutations(history,d,1313)
    for(const program of proposals)assert.ok(!history.some(t=>t.strategy.trials.some(r=>
      JSON.stringify(r.program)===JSON.stringify(program))))
    const trials=proposals.map(program=>({program,gate:{delta:0,scoreDelta:0,candidate:{timeouts:0},base:{timeouts:0},games:128}}))
    history.push({stage,failure,strategy:{trials},planner:{test:{promote:false}},promote:false,delta:-.1})
    if(stage===3)assert.deepEqual(diagnose(history,3),{reason:'timeout',stale:3,cycle:1,plannerStale:3,
      trend:'regressing',profile:'strict',search:'focused',variants:2})
  }
  history[5].planner.test.promote=true
  const d=diagnose(history,3)
  assert.equal(d.stale,6);assert.equal(d.plannerStale,0)
  assert.equal(d.variants,2)
})
test('The initiative program is dormant outside limited leader games',()=>{
  const job={i:0,config:{sides:2,seed:2301,races:[4,1],mode:'war',victory:'eliminate',
    townLimits:{actions:1},limit:5},seat:1,rival:'v1312'}
  const base=match(job,{},empty()),trial=match(job,{},{...empty(),program:wind})
  assert.deepEqual(trial,base)
  assert.ok(M.evolutionProgram(wind,base.context))
})
test('A real checkpoint survives pause, adapts after a stall, verifies and detects tampering',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mistvale-evolution-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const run=(...args)=>execute({...options(['--name','test','--no-export','--threads','1',...args]),dir})
  for(const name of ['../bad','pilot','WARMUP'])assert.throws(()=>options(['--name',name]))
  const initial=['--cold','--maps','1','--eval-maps','1','--budget','1','--patience','1','--seed','370']
  const first=await run(...initial,'--stages','1')
  assert.equal(first[0].gate.promote,false)
  const file=join(stagePath(dir,1),'model.json'),before=readFileSync(file)
  await run('--pause')
  await run('--stages','1')
  assert.equal(read(join(dir,'status.json')).history.length,1)
  const full=await run('--resume','--stages','1')
  assert.equal(full.length,2)
  assert.equal(full[1].strategy.trials.length,1)
  assert.equal(full[1].experiment.family,'scout')
  assert.equal(full[1].experiment.gate.maps,1)
  assert.equal(full[1].experiment.selected,false)
  assert.equal(full[1].strategy.trials.length+Number(!!full[1].experiment),full[1].diagnosis.variants)
  assert.equal(full[1].diagnosis.search,'focused')
  assert.deepEqual(readFileSync(file),before)
  assert.deepEqual(JSON.parse(JSON.stringify(await run('--verify'))),JSON.parse(JSON.stringify(full)))
  await assert.rejects(run('--maps','2'),/new --name/)
  writeFileSync(file,'{}')
  await assert.rejects(run('--verify'),/model.json/)
})
