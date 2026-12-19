import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {route} from '../scripts/mistvale-evolution-horizon-policy.mjs'
import {candidates,trainPolicy,rank,fitRank,shuffleChance,walk} from '../scripts/mistvale-evolution-horizon-learn.mjs'
import {aggregate,chooseVersion,evaluateSeat,loadFrozen,predictSeat,dir} from '../scripts/mistvale-evolution-horizon-fit.mjs'
import {oldTrials} from '../scripts/mistvale-evolution-horizon-compare.mjs'
import {block,setup,home} from '../scripts/mistvale-evolution-horizon-games.mjs'
import {sequence,prioritize,validateWindow} from '../scripts/mistvale-evolution-horizon-windows.mjs'
import {parents} from '../scripts/mistvale-evolution-horizon-rescue.mjs'

const examples=Array.from({length:24},(_,i)=>({
  id:'map'+i,first:{x:{city:i%2,foes:3}},players:2,original:{win:false,actions:80,timeout:false},
  results:Object.fromEntries(candidates.map(arm=>[arm,{win:arm===(i%2?'hire':'support'),
    timeout:false,actions:80,changes:[{}]}]))}))

test('Policy tree predicts opposite treatments and will not purchase a gain by losing more original wins',()=>{
  const options={depth:2,min:4,risk:.5,charge:.75}
  const gate=trainPolicy(examples,options)
  assert.equal(gate.tree.feature,'city')
  for(const t of examples)assert.equal(t.results[route(gate.tree,t.first.x)].win,true)
  const losses=examples.map(t=>({...t,original:{...t.original,win:true}}))
  assert.equal(trainPolicy(losses,options).tree.arm,'keep')
  assert.equal(trainPolicy([],options).tree.arm,'keep')
  assert.throws(()=>route(gate.tree,{hidden:1}))
  assert.throws(()=>route({arm:'unknown'},{}))
})

test('Training folds have unit mass per terrain. Planning cannot read unplayed outcomes',()=>{
  const rows=examples.flatMap(t=>[0,1].map(()=>t))
  const expanded=rows.flatMap(t=>[0,1].map(()=>({...t,players:4})))
  assert.deepEqual(trainPolicy(rows),trainPolicy(expanded))
  const {tree}=trainPolicy(rows)
  const frozen={gates:{test:{version:4,tree}},selection:{policy:'test',order:'joint'},evidence:[]}
  const poison={get win(){throw Error('Future outcome')},get actions(){throw Error('Future cost')},changes:[{}]}
  const r={...rows[0],results:Object.fromEntries(candidates.map(a=>[a,poison]))}
  const prediction=predictSeat(frozen,r,[Object.create(poison,{arm:{value:'duo'}})])
  assert.equal(prediction.policy,'support')
  assert.equal(prediction.plans.active[0].arm,'support')
  assert.equal(prediction.plans.active.length,candidates.length+1)
})

test('Later choices are conditioned on failures of already tried programs',()=>{
  const samples=Array.from({length:90},(_,i)=>{
    const option=win=>({win,actions:80})
    return {row:examples[i%examples.length],options:{
      line:option(i<60),escort:option(i<50),hire:option(i>=60)}}
  })
  const query={context:[],available:['line','escort','hire'],policy:'keep'}
  const order=rank(fitRank(samples),query)
  assert.equal(order[0].arm,'line')
  assert.equal(order[1].arm,'hire')
  assert.ok(order[1].conditional>order[1].marginal)
  assert.deepEqual(rank([], {...query,available:[]}),[])
})

test('A branch ending exactly on the last command is valid. A partial branch earns no win and stops',()=>{
  const plan=[{arm:'a'},{arm:'b'},{arm:'c'}]
  const options={a:{actions:2,win:false},b:{actions:3,win:true},c:{actions:1,win:true}}
  assert.deepEqual(walk(plan,options,5),{won:true,spent:5,completed:2,cut:false})
  const hidden={...options,b:{actions:3,get win(){throw Error('Read incomplete result')}}}
  assert.deepEqual(walk(plan,hidden,4),{won:false,spent:4,completed:1,cut:true})
  assert.equal(shuffleChance({},5),0)
  assert.ok(Math.abs(shuffleChance(options,4)-5/6)<1e-12)
  assert.equal(shuffleChance(options,5),1)
})

test('Never repeat a searched window, never prefer a defeat over a win, reject changed prefixes',()=>{
  const offers=[{arm:'line',from:4,offset:6},{arm:'line',from:6,offset:12}]
  const tried=new Set([sequence([{arm:'line',from:4}])])
  const q=prioritize({offers,losses:[]},[],tried,[],3)
  assert.equal(q.length,1)
  assert.equal(q[0].from,6)
  const h=[{result:{win:false}},{result:{win:true,rounds:12}},{result:{win:false}}]
  assert.equal(parents(h,2)[0],1)
  assert.equal(parents([h[0],h[2]],3)[0],0)
  const edit={at:0,arm:'line',round:6,offset:1,original:{x:0},action:{x:1}}
  const pick={...edit,from:6,steps:[{from:6,arm:'line'}]}
  const base={trace:[[0,5,{}],[0,6,edit.original]]}
  assert.throws(()=>validateWindow(base,0,pick,{edits:[edit],trace:[[0,5,{x:1}],[0,6,edit.action]]}),
    {name:'AssertionError'})
})

test('Program and search snapshots score only later complete maps before incorporating them',()=>{
  assert.equal(chooseVersion([]).policy,'stable')
  const sample={players:2,original:{win:false,timeout:false},
    outcomes:{stable:{win:false,timeout:false},flat:{win:true,timeout:false},split:{win:false,timeout:false}}}
  assert.equal(chooseVersion([sample]).policy,'flat')
})

test('Archived plans, all costs and shadow players are reproducible from their own earlier prefix',t=>{
  if(!existsSync(join(dir,'through-2.json'))||!existsSync(join(home,'block-2.json')))
    return t.skip('Training records not installed')
  const env=setup(true),seen=new Set(),history=[]
  for(let n=0;n<3;n++){
    const before=loadFrozen(n),after=read(join(dir,'through-'+n+'.json'))
    assert.equal(after.frozen,digest(before.summary))
    assert.equal(before.summary.terrains.length,3*n)
    assert.deepEqual(before.search.selection,chooseVersion(history))
    const trial=block(n,env)
    assert.equal(trial.hash,after.batch)
    const next=trial.rows.map(row=>{
      assert.ok(!seen.has(row.terrain)&&!before.summary.terrains.includes(row.terrain))
      return evaluateSeat(before.search,row,oldTrials(row,n)).trial
    })
    for(const row of trial.rows)seen.add(row.terrain)
    history.push(...next)
    assert.deepEqual(after.trials,next)
    assert.deepEqual(aggregate(history),after.total)
  }
})
