import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {M,arena,empty,schedule,score} from '../scripts/mistvale-v13-auto-search.mjs'
import {fit} from '../scripts/mistvale-v13-auto-fit.mjs'
import {evolve,explore} from '../scripts/mistvale-v13-auto-planner.mjs'
import {rng} from '../scripts/mistvale-v138-maps.mjs'
import {open,play} from '../scripts/mistvale-v138-ffa.mjs'
import {execute,options,lock} from '../scripts/train-mistvale-v13-auto.mjs'
import {read} from '../scripts/mistvale-v13-auto-jobs.mjs'

function scratch(t){
  const dir=mkdtempSync(join(tmpdir(),'mistvale-training-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}
test('Each split and stage has different maps, keeps both sizes and covers the six physical player races',()=>{
  const c={seed:1313,maps:128,evalMaps:64},seen=new Set()
  for(let stage=1;stage<=20;stage++)for(const phase of ['search','arena']){
    const jobs=schedule(c,stage,phase)
    assert.equal(jobs.length,phase==='search'?128:64)
    assert.equal(new Set(jobs.map(t=>t.config.races[t.seat])).size,6)
    assert.equal(new Set(jobs.map(t=>t.config.sides)).size,3)
    assert.equal(new Set(jobs.map(t=>t.config.size)).size,2)
    for(const {config,seat} of jobs){
      assert.ok(!seen.has(config.seed))
      seen.add(config.seed)
      assert.equal(new Set(config.races).size,config.sides)
      assert.ok(seat<config.sides)
    }
  }
})
test('The initial player matches V13.12 command for command and the no-difference shortcut is exact',()=>{
  const job=schedule({maps:1,seed:1313},1,'search')[0]
  const g=open(job.config),h=createHash('sha256')
  try{
    play(g,job.config.races.map(()=>{
      const memory={}
      return v=>M.v1312Turn(v,{...M.v1312Model,memory})
    }),null,(s,k,a)=>h.update(JSON.stringify([k,s.round,a])+'\n'))
  }finally{g.dispose()}
  const result=arena(job,{champion:empty(),candidate:empty(),previous:empty()},true)
  assert.equal(result.base.hash,h.digest('hex'))
  assert.equal(result.changed,false)
  assert.deepEqual(result.candidate,result.base)
})
test('Terminal scores prefer winning to holding a majority and cannot reward a fast loss',()=>{
  const r={winner:0,hp:[800,5],losses:[12,14],rounds:26,city:[{complete:true}],outAt:[null,null]}
  const win=score(r,0,45),loss=score({...r,winner:1},0,45)
  const limit=score({...r,winner:null,reason:'timeout'},0,45)
  assert.ok(win>limit&&limit>loss)
  assert.equal(loss,score({...r,winner:1,losses:[0,14],rounds:2},0,45))
  assert.ok(score({...r,rounds:24},0,45)>win)
})
test('Learned player reverses when the simulator rewards the opposite action, without map features',()=>{
  const a={choice_buff:1,parentValue:0},b={choice_direct:1,parentValue:1}
  const samples=gain=>Array.from({length:48},(_,seed)=>({seed,kind:'assist',gain,a,b}))
  const positive=fit(1,[samples(1)]).model,negative=fit(1,[samples(-1)]).model
  assert.equal(M.v13AutoPick('assist',[{x:b},{x:a}],positive),1)
  assert.equal(M.v13AutoPick('assist',[{x:b},{x:a}],negative),0)
  assert.doesNotMatch(JSON.stringify(positive),/seed|result|winner/)
  assert.deepEqual(positive,fit(1,[samples(1)]).model)
})
test('The searcher learns which decision to revisit and does not retry an already evaluated edit',()=>{
  const samples=Array.from({length:100},(_,seed)=>({seed,x:{remaining:seed%2?10:2},y:seed%2?1:-1}))
  const model=evolve(2,[samples])
  assert.ok(model.explore>=.12)
  model.explore=0
  const best={outcome:{rounds:15,score:0},nodes:[5,13].map(round=>({round,prefix:'p'+round,
    selected:0,kind:'assist',options:['direct','buff'].map(name=>({name,x:{parentValue:0}}))}))}
  const choose=tried=>explore(best,new Set(tried),rng('test'),model)
  assert.equal(choose([]).at,0)
  assert.equal(choose(['p5/assist/1']).at,1)
  assert.equal(choose(['p5/assist/1','p13/assist/1']),undefined)
})
test('Corrupt samples, conflicting processes, invalid arguments and run path traversal are rejected',t=>{
  const dir=scratch(t),unlock=lock(dir)
  assert.throws(()=>lock(dir),/already active/)
  unlock()
  for(const args of [['--name','../other'],['--threads','0'],['--maps','0'],['--budget','-1'],['--pause','--verify']])
    assert.throws(()=>options(args))
})
test('Stages commit even on rejection, resume from disk, stop on plateau and replay exactly',async t=>{
  const dir=scratch(t)
  const run=(...args)=>execute({...options(['--no-export',...args]),dir})
  const state=()=>read(join(dir,'status.json'))
  await run('--seed','37','--maps','1','--eval-maps','1','--budget','1','--threads','1','--patience','2','--stages','1')
  assert.equal(state().reason,'stage-limit')
  assert.equal(state().champion,0)
  const first=join(dir,'stage-000001','model.json'),bytes=readFileSync(first)
  await run('--pause')
  await run()
  assert.equal(state().phase,'paused')
  await run('--resume')
  assert.equal(state().history.length,2)
  assert.equal(state().reason,'plateau')
  assert.equal(state().phase,'stopped')
  assert.deepEqual(readFileSync(first),bytes)
  assert.equal(read(join(dir,'stage-000002','model.json')).stage,2)
  await run('--replay')
  await assert.rejects(run('--seed','33'),/fixed settings/)
  writeFileSync(first,'{}')
  await assert.rejects(run('--verify'))
})
