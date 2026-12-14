import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {M,dir} from '../scripts/mistvale-v5-runtime.mjs'
import {challenge} from '../scripts/mistvale-v5-drills.mjs'

// Only generated boards. Each challenge occupies the same scratch chapter.
const model=M.v5Model
const fit=JSON.parse(readFileSync(new URL('fit.json',dir)))
const lesson=i=>gunzipSync(readFileSync(new URL('lesson-'+i+'.json.gz',dir)))
const digest=()=>createHash('sha256').update(JSON.stringify(model)).digest('hex')

test('V5 published weights, feature order and six response indices match the trainer',()=>{
  assert.deepEqual(M.v5Names,['formation','withdraw','garrison','reinforce','relief','intercept'])
  assert.deepEqual(model.names,M.v5Names)
  assert.equal(digest(),fit.modelSHA256)
  assert.equal(model.nets.length,fit.report.members.length)
  assert.ok(model.nets.length)
  for(const {dims,w} of model.nets){
    assert.ok(dims.every(n=>Number.isInteger(n)&&n>0))
    assert.equal(dims.at(-1),M.v5Names.length)
    assert.equal(w.length,dims.slice(1).reduce((n,out,i)=>n+out*(dims[i]+1),0))
    assert.ok(w.every(Number.isFinite))
  }
  for(const index of [0,1,2,3,4,5,6,7,1000]){
    const {s,meta}=challenge(index),row=JSON.parse(lesson(index))
    assert.ok(M.valid(s))
    assert.deepEqual(meta,row.meta)
    const x=M.v5State(s)
    assert.ok(x.every(Number.isFinite))
    assert.deepEqual(x,row.trials[0].path[0].x)
    assert.ok(model.nets.every(net=>net.dims[0]===x.length))
    const {values}=M.companyChoice(x,model)
    assert.equal(values.length,6)
    assert.ok(values.every(q=>Number.isFinite(q)&&Math.abs(q)<=1))
    assert.equal(M.v5Turn(s,model,false).index,values.indexOf(Math.max(...values)))
  }
})

test('V5 retries retain shared prefixes and stay inside their generated split',()=>{
  const hash=createHash('sha256'),seeds=new Set()
  for(const [start,part] of [[0,fit.train],[1000,fit.dev]]){
    const counts={attempts:0,turns:0,commands:0,decisive:0}
    assert.deepEqual(part.options.map(p=>p.name),M.v5Names)
    for(let i=start;i<start+part.maps;i++){
      const buf=lesson(i),row=JSON.parse(buf)
      hash.update(buf)
      assert.equal(row.index,i)
      assert.equal(row.meta.seed,571000000+i)
      assert.ok(!seeds.has(row.meta.seed))
      seeds.add(row.meta.seed)
      const paths=new Set(),states=new Map()
      assert.ok(row.trials.length>=M.v5Names.length)
      assert.equal(row.trials[row.best].score,Math.max(...row.trials.map(t=>t.score)))
      counts.decisive+=Number(row.trials[row.best].decisive)
      for(const [k,t] of row.trials.entries()){
        counts.attempts++
        counts.turns+=t.moves.length
        counts.commands+=t.commands
        assert.equal(t.moves.length,t.path.length)
        assert.ok(t.moves.length&&t.moves.length<=row.limit)
        assert.equal(t.decisive,t.won&&t.moves.length*5<=row.limit*2&&t.casualties<=1&&t.lordHP>=.75)
        let prefix=''
        for(const [j,{x,a}] of t.path.entries()){
          assert.ok(Number.isInteger(a)&&M.v5Names[a])
          assert.equal(t.moves[j],a)
          if(k<M.v5Names.length)assert.equal(a,k)
          assert.ok(x.length===model.nets[0].dims[0]&&x.every(Number.isFinite))
          if(states.has(prefix))assert.deepEqual(x,states.get(prefix))
          else states.set(prefix,x)
          prefix+='/'+a
        }
        assert.ok(!paths.has(prefix))
        paths.add(prefix)
      }
    }
    assert.deepEqual(counts,{attempts:part.attempts,turns:part.turns,commands:part.commands,decisive:part.bestDecisive})
  }
  assert.equal(hash.digest('hex'),fit.dataSHA256)
  for(let i=2000;i<2032;i++)assert.ok(!seeds.has(challenge(i).meta.seed))
})

function playTurn(start,next){
  let board=start,count=0
  while(board.phase==='playing'&&!board.side&&board.round===start.round){
    const snapshot=structuredClone(board)
    const action=next(board)
    assert.deepEqual(board,snapshot)
    assert.ok(action&&++count<=6*board.units.length+150)
    // Browser state is replaced after each committed command.
    board=snapshot
    assert.ok(M.act(board,action),JSON.stringify(action))
    assert.ok(M.valid(board))
  }
  assert.ok(count>0)
  assert.equal(next(board),null)
}

test('all six V5 drivers follow live replacements, legal limits and turn boundaries',()=>{
  for(const i of [1,4,8]){
    const {s}=challenge(i)
    for(const a of M.v5Names.keys()){
      const next=M.v5Driver(s,a)
      assert.equal(next({...s,round:s.round+1}),null)
      assert.equal(next({...s,side:1}),null)
      assert.equal(next({...s,phase:'lost'}),null)
      playTurn(s,next)
    }
    for(const a of [-1,.5,6])assert.throws(()=>M.v5Driver(s,a))
  }
})

function decision(s,turn=M.v5Turn(s)){
  const {index,variant,samples,commands}=turn
  // On calm boards variant 10+ preserves the chosen V4 formation.
  const names=variant>=10?M.v4Names:M.v5Names
  assert.equal(turn.plan.name,names[index])
  return {index,variant,samples,commands,action:turn.next(s)}
}

test('V5 public inference avoids live dice and hand-authored policy lookups',t=>{
  const {s}=challenge(0),copy=structuredClone(s)
  const expected=decision(s),x=M.v5State(s)
  assert.deepEqual(s,copy)
  for(const [obj,key] of [[copy,'seed'],[copy,'rng'],[copy.eco,'rng']])
    Object.defineProperty(obj,key,{get(){throw Error('Private stream '+key)}})
  // V5 can use its frozen V4 networks. Per-chapter policy tables, older
  // controllers and previous open-world networks must be unnecessary.
  for(const key of ['campaignPolicy','fieldModels','budgetWeights','searchModel','duelModel',
    'superPlan','companyModel','frontPolicy','qModel','qFullModel','strategyModel','ehpModel']){
    const old=Object.getOwnPropertyDescriptor(M,key)
    t.after(()=>{if(old)Object.defineProperty(M,key,old);else delete M[key]})
    Object.defineProperty(M,key,{configurable:true,get(){throw Error('Preset '+key)}})
  }
  assert.deepEqual(M.v5State(copy),x)
  assert.deepEqual(decision(copy),expected)
  assert.equal(digest(),fit.modelSHA256)
  for(const extra of [{side:1},{phase:'lost'},{config:{}}])assert.equal(M.v5Turn({...s,...extra}),null)
})

test('unexplored enemy stats cannot influence V5 observation, orders or search',()=>{
  for(const i of [3,4,8]){
    const {s}=challenge(i),other=structuredClone(s)
    const hidden=other.units.filter(u=>u.side&&!M.explored(other,u))
    assert.ok(hidden.length&&other.units.some(u=>u.side&&M.explored(other,u)))
    for(const u of hidden){
      u.hp=1
      u.branch=u.branch===1?2:1
      u.mp=M.stats(u).mp
    }
    assert.ok(M.valid(other))
    assert.deepEqual(M.v5State(s),M.v5State(other))
    for(const a of M.v5Names.keys())assert.deepEqual(M.v5Driver(s,a)(s),M.v5Driver(other,a)(other))
    const original=decision(s)
    assert.equal(original.variant>=10,i===4)
    assert.deepEqual(original,decision(other))
  }
})

test('V5 cooperative search can cancel before committing and resume deterministically',async()=>{
  const {s}=challenge(0),copy=structuredClone(s)
  assert.equal(await M.v5Turn(s,model,true,()=>false),null)
  let checks=0
  assert.equal(await M.v5Turn(s,model,true,()=>++checks<3),null)
  assert.ok(checks>=3)
  assert.deepEqual(s,copy)
  const live=await M.v5Turn(s,model,true,()=>true)
  assert.deepEqual(decision(s,live),decision(s))
  assert.deepEqual(s,copy)
  playTurn(s,M.v5Turn(s).next)
})
