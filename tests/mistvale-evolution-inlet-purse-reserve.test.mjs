import test from 'node:test'
import assert from 'node:assert/strict'
import {fitExtra,schedule,strategies,context} from '../scripts/mistvale-evolution-inlet-purse-pool.mjs'
import {choose} from '../scripts/mistvale-evolution-inlet-purse-reserve.mjs'
import {routes} from '../scripts/mistvale-evolution-inlet-purse-policy.mjs'

const head=fitExtra([],200)
const tasks=Array.from({length:3},(_,seat)=>({i:1,seat,rule:'leaders',race:0,players:3,tight:true,
  active:['foundry','base','guild'][seat]}))
const base=(i,seats)=>seats.map(s=>({hash:'common',win:s===0,winner:0,timeout:false,rounds:40,losses:7+s,actions:10}))
const game=(i,s,a)=>({hash:s+a,win:false,winner:s===0?1:0,timeout:false,rounds:20,losses:15,actions:10})
test('one game pays for all seat-specific baseline labels, two alternatives per seat remain protected',()=>{
  for(const style of Object.keys(strategies)){
    let shared=0
    const seen=new Set()
    const plan=schedule(tasks,head,style,(...args)=>{shared++;return base(...args)},(i,s,a)=>{
      assert.notEqual(a,'base')
      assert.ok(!seen.has(s+a))
      seen.add(s+a)
      return game(i,s,a)
    })
    assert.equal(shared,1)
    assert.equal(seen.size,8)
    assert.deepEqual(plan.checkpoints.map(x=>x.games),[7,8,9])
    for(const [j,row] of plan.rows.entries()){
      const a=tasks[j].active
      const fixed=[a,...routes.filter(k=>k!==a).slice(0,2)]
      assert.deepEqual(row.arms.slice(0,3).sort(),fixed.sort())
    }
    assert.equal(plan.calls.length,3*tasks.length)
    assert.equal(plan.capped.games,8)
    assert.equal(plan.capped.commands,80)
    assert.equal(plan.limit,84)
  }
})
test('rejects mismatched all-default traces and orphan seats',()=>{
  for(const k of ['winner','hash','actions','rounds','timeout','win']){
    assert.throws(()=>schedule(tasks,head,'balanced',(...args)=>{
      const ys=base(...args)
      ys.at(-1)[k]=42
      return ys
    },game))
  }
  assert.throws(()=>schedule(tasks.slice(1),head,'balanced',base,game))
})
test('command cap excludes the entire unfinished game even when the next would fit',()=>{
  let n=0
  const p=schedule(tasks,head,'balanced',base,(...args)=>{
    const y=game(...args)
    if(++n===7)return {...y,win:true,winner:args[1],actions:16}
    return y
  })
  assert.equal(p.capped.games,7)
  assert.equal(p.capped.solved,1)
  assert.equal(p.checkpoints.at(-1).solved,2)
  assert.equal(p.checkpoints.at(-1).rescued,1)
})
test('no lookahead and a repeated trace still costs a game',()=>{
  const t={...tasks[0],a:{mixed:'guild'},invest:{players:3,actions:1},
    get results(){throw Error('future result')},get enlist(){throw Error('future turn')}}
  assert.equal(context(t).active,'guild')
  assert.throws(()=>fitExtra([{index:200}],200),/Future/)
  assert.throws(()=>choose([{index:200}],200))
  let n=0
  const r=schedule(tasks,head,'rotate',base,(i,s)=>{n++;return base(i,[s])[0]})
  assert.equal(n,8)
  assert.equal(r.checkpoints.at(-1).repeat,8)
  assert.equal(r.checkpoints.at(-1).upgraded,0)
})
test('matching the best victory cannot gain credit by beating a weaker incumbent',()=>{
  const group=[...tasks,{...tasks[0],seat:3}].map(s=>({...s,players:4}))
  for(const [losses,hash,credit,turn=30] of [[5,'foundry',0],[5,'different',0],
    [4,'different',1],[6,'trade',0,29]]){
    const r=schedule(group,head,'rotate',base,(i,s,a)=>{
      if(s!==0)return game(i,s,a)
      const best=a==='foundry'
      return {...game(i,s,a),win:true,winner:0,rounds:best?30:a==='guild'?35:turn,
        losses:best?5:a==='guild'?6:losses,hash:best?'foundry':a==='guild'?'guild':hash}
    })
    assert.equal(r.checkpoints.at(-1).upgraded,credit)
  }
})
test('learns from old panels and falls back only after a complete trailing window',()=>{
  const prior=tasks.map(t=>({...t,index:199,a:{mixed:t.active},invest:{actions:1,players:t.players},
    results:Object.fromEntries(routes.map(a=>[a,a==='base'?base(t.i,[t.seat])[0]:
      {...game(t.i,t.seat,a),win:a==='caravan',losses:1}]))}))
  const m=fitExtra(prior,200)
  assert.ok(m.models.rescue['arm/caravan']>0)
  const outcome=n=>({final:{rescued:n,upgraded:0,repeat:0}})
  const history=[196,197,198,199].map(index=>({index,stats:{balanced:outcome(0),rotate:outcome(1)}}))
  assert.equal(choose(history.slice(1),200).choice,'balanced')
  assert.equal(choose(history,200).choice,'rotate')
  history.at(-1).stats.balanced=outcome(5)
  assert.equal(choose(history,200).choice,'balanced')
})
