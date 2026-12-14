import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {M,dir} from '../scripts/mistvale-v4-runtime.mjs'
import {drill} from '../scripts/mistvale-v4-drills.mjs'
await import('../games/mistvale/v4-weights.js')

const metadata=name=>JSON.parse(readFileSync(new URL(name+'.json',dir)))
const lesson=i=>gunzipSync(readFileSync(new URL('lesson-'+i+'.json.gz',dir)))
const fit=metadata('fit'),model=M.v4Model

test('V4 model digest, tensor sizes and action order match the browser and generated lessons',()=>{
  assert.equal(createHash('sha256').update(JSON.stringify(model)).digest('hex'),fit.modelSHA256)
  assert.deepEqual(model.names,M.v4Names)
  assert.equal(new Set(model.names).size,model.names.length)
  assert.ok(model.nets.length>0)
  assert.equal(model.nets.length,fit.report.members.length)
  const n=M.v4State(drill(0).s).length
  for(const {dims,w} of model.nets){
    assert.equal(dims[0],n)
    assert.equal(dims.at(-1),model.names.length)
    assert.ok(dims.every(d=>Number.isInteger(d)&&d>0))
    assert.equal(w.length,dims.slice(1).reduce((sum,d,i)=>sum+d*(dims[i]+1),0))
    assert.ok(w.every(Number.isFinite))
  }
  // Finish each observation before the next drill replaces the scratch map.
  for(const index of [0,1,2,3,4,5,2000]){
    const {s,meta}=drill(index),row=JSON.parse(lesson(index))
    assert.deepEqual(meta,row.meta)
    const x=M.v4State(s)
    assert.deepEqual(x,row.trials[0].path[0].x)
    const values=M.companyChoice(x,model).values
    assert.equal(values.length,model.names.length)
    assert.ok(values.every(q=>Number.isFinite(q)&&Math.abs(q)<=1))
    assert.equal(M.v4Turn(s,model,false).index,values.indexOf(Math.max(...values)))
  }
})

test('V4 training, development and selector keep entire retry groups together on disjoint maps',()=>{
  const hash=createHash('sha256'),indices=new Set(),seeds=new Set()
  function reserve({index,meta}){
    assert.ok(!indices.has(index)&&!seeds.has(meta.seed),'Overlapping drill '+index)
    indices.add(index)
    seeds.add(meta.seed)
  }
  for(const [start,split] of [[0,fit.train],[2000,fit.dev]]){
    assert.deepEqual(split.options.map(v=>v.name),M.v4Names)
    let attempts=0,turns=0,commands=0
    for(let i=start;i<start+split.maps;i++){
      const bytes=lesson(i)
      hash.update(bytes)
      const row=JSON.parse(bytes)
      assert.equal(row.index,i)
      reserve(row)
      const prefixes=new Map(),sequences=new Set()
      assert.equal(row.trials[row.best].score,Math.max(...row.trials.map(t=>t.score)))
      assert.ok(row.trials.length>=model.names.length)
      for(const [k,t] of row.trials.entries()){
        attempts++
        turns+=t.path.length
        commands+=t.commands
        assert.ok(t.path.length>0&&t.path.length<=row.limit)
        assert.equal(t.moves.length,t.path.length)
        let prefix=''
        for(const [j,{x,a}] of t.path.entries()){
          assert.equal(a,t.moves[j])
          assert.ok(Number.isInteger(a)&&model.names[a])
          if(k<model.names.length)assert.equal(a,k)
          assert.ok(x.length===model.nets[0].dims[0]&&x.every(Number.isFinite))
          if(prefixes.has(prefix))assert.deepEqual(x,prefixes.get(prefix))
          else prefixes.set(prefix,x)
          prefix+='/'+a
        }
        assert.ok(!sequences.has(prefix),'Duplicate attempt '+i)
        sequences.add(prefix)
      }
    }
    assert.deepEqual([attempts,turns,commands],[split.attempts,split.turns,split.commands])
  }
  assert.equal(hash.digest('hex'),fit.dataSHA256)
  for(const row of metadata('selection').rows)reserve(row)
})

test('V4 searches deterministically without private random streams, previous policies or live mutations',t=>{
  const {s}=drill(7),initial=structuredClone(s)
  const decide=board=>{
    const {index,variant,plan,next}=M.v4Turn(board)
    return {x:M.v4State(board),index,variant,plan,action:next(board)}
  }
  const expected=decide(s)
  assert.deepEqual(s,initial)
  const locked=structuredClone(s)
  for(const [obj,key] of [[locked,'seed'],[locked,'rng'],[locked.eco,'rng']]){
    Object.defineProperty(obj,key,{get(){throw Error('Private stream '+key)}})
  }
  for(const key of ['campaignPolicy','fieldModels','budgetWeights','searchModel','duelModel','superPlan',
    'companyModel','frontPolicy','qModel','qFullModel','strategyModel','ehpModel']){
    const old=Object.getOwnPropertyDescriptor(M,key)
    t.after(()=>{if(old)Object.defineProperty(M,key,old);else delete M[key]})
    Object.defineProperty(M,key,{configurable:true,get(){throw Error('Old policy '+key)}})
  }
  assert.deepEqual(decide(locked),expected)
  assert.equal(M.v4Turn({...s,side:1}),null)
  assert.equal(M.v4Turn({...s,phase:'lost'}),null)
  assert.equal(M.v4Turn({...s,config:{}}),null)
})

function playRound(start,weights,search){
  let current=start,n=0
  const driver=M.v4Turn(start,weights,search)
  assert.equal(driver.plan.name,M.v4Names[driver.index])
  do{
    const cmd=current.side?M.ai(current):driver.next(current)
    assert.ok(cmd&&++n<=6*current.units.length+180)
    current=structuredClone(current)
    assert.ok(M.act(current,cmd),JSON.stringify(cmd))
  }while(current.phase==='playing'&&current.round===start.round)
  assert.equal(driver.next(current),null)
  assert.ok(M.valid(current))
  return {current,index:driver.index}
}

test('every V4 formation issues legal orders on fresh boards and retires at turn boundaries',()=>{
  const {s}=drill(3),n=M.v4State(s).length,m=model.names.length
  for(const index of model.names.keys()){
    // Output biases exercise each formation without changing the published weights.
    const w=Array((n+1)*m).fill(0)
    w[(index+1)*(n+1)-1]=1
    const weights={names:model.names,nets:[{dims:[n,m],w}]}
    assert.equal(playRound(structuredClone(s),weights,false).index,index)
  }
})

test('a generated relay game finishes using the deployed weights and legal live commands',()=>{
  let {s}=drill(5)
  const limit=M.mapOf(s).limit
  for(let i=0;s.phase==='playing';i++){
    assert.ok(i<limit)
    s=playRound(s,model,true).current
  }
  assert.ok(s.phase==='won'||s.phase==='lost')
})
test('asynchronous sampling can be interrupted before making a real move',async()=>{
  const {s}=drill(2),initial=structuredClone(s)
  let polls=0
  const cancelled=await M.v4Turn(s,model,true,()=>++polls<3)
  assert.equal(cancelled,null)
  const live=await M.v4Turn(s,model,true,()=>true)
  const fast=M.v4Turn(s)
  assert.deepEqual([live.index,live.variant,live.samples,live.next(s)],[fast.index,fast.variant,fast.samples,fast.next(s)])
  assert.deepEqual(s,initial)
})

test('fog retries are disjoint and unrevealed enemy ranks do not enter the policy',async()=>{
  await import('../games/mistvale/v4-fog-weights.js')
  const details=metadata('fog-fit'),hash=createHash('sha256')
  for(const [start,n] of [[6000,details.train.maps],[8000,details.dev.maps]]){
    for(let i=start;i<start+n;i++){
      const data=lesson(i)
      const {meta,index}=JSON.parse(data)
      assert.equal(meta.seed,561000000+i)
      assert.equal(index,i)
      assert.ok(meta.fog==='partial'||meta.fog==='all')
      hash.update(data)
    }
  }
  assert.equal(hash.digest('hex'),details.dataSHA256)
  assert.equal(createHash('sha256').update(JSON.stringify(M.v4Fog)).digest('hex'),details.modelSHA256)
  const {s}=drill(6016),other=structuredClone(s)
  const hidden=other.units.filter(u=>u.side&&!M.explored(other,u))
  assert.ok(hidden.length)
  for(const u of hidden){u.hp=1;u.branch=u.branch===1?2:1}
  assert.deepEqual(M.v4State(s),M.v4State(other))
  const a=M.v4Turn(s),b=M.v4Turn(other)
  assert.deepEqual([a.index,a.variant,a.next(s)],[b.index,b.variant,b.next(other)])
})

test('a public planning copy sees exactly the current testimony on all four rotations',()=>{
  const seen=new Set()
  for(let seed=0;seed<4;seed++){
    const s=M.startBook('dusk',8,1,117200+seed)
    const read=b=>[0,1,2,3].map(i=>M.bookOf(b).hint(b,i,zh=>zh))
    for(let page=0;page<2;page++){
      const original=read(s),v=M.v4Visible(s),fork=M.strategyFork(v,5)
      assert.deepEqual(read(v),original)
      assert.deepEqual(read(fork),original)
      assert.deepEqual(read(M.v4Visible(fork)),original)
      assert.equal(v.seed,0)
      assert.equal(fork.seed,5)
      assert.deepEqual(Object.keys(v.quest),['copies','errors'])
      if(page===0){
        seen.add(JSON.stringify(original))
        s.quest.copies.push(0)
      }
    }
  }
  assert.equal(seen.size,4)
})
