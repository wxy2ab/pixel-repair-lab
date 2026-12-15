import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v132-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {sha,src} from '../scripts/mistvale-parallel.mjs'
import {responseLabel} from '../scripts/train-mistvale-v133-response.mjs'
await import('../games/mistvale/v133-response-weights.js')
const path=name=>new URL('../training/mistvale/q-v133/response/'+name,import.meta.url)

test('Hostile intent takes priority over movement, and a hold differs from a detour',()=>{
  const foe={id:8,x:2,y:4,z:0},goal={id:2,x:6,y:4,z:0}
  assert.equal(responseLabel(foe,goal,[8,2,2,4,0]),'direct')
  assert.equal(responseLabel(foe,goal,[8,3,4,4,0]),'retarget')
  assert.equal(responseLabel(foe,goal,[8,0,4,4,0]),'advance')
  assert.equal(responseLabel(foe,goal,[8,0,1,4,0]),'reroute')
  assert.equal(responseLabel(foe,goal,[8,0,2,4,0]),'hold')
})

test('Replay a saved handover and the next opposing orders without the fast overlay',()=>{
  const line=src(path('train.jsonl')).split('\n').find(t=>t.includes('"fog":"off"'))
  const {config,players,turns}=JSON.parse(line),game=createFFA(config)
  const first=turns[0]
  assert.equal(first.round,1)
  assert.equal(first.seat,0)
  function run(seat){
    const driver=M[players[seat]+'Turn'](game.view()),actions=[]
    for(let i=0;i<512;i++){
      const a=driver.next(game.view())
      if(a.kind==='end')return actions
      actions.push(a)
      assert.ok(game.act(a))
    }
    throw Error('Runaway replay')
  }
  try{
    run(0)
    const s=game.view(),before=structuredClone(s)
    assert.deepEqual(s.units.map(u=>{
      const r=M.stats(u)
      return [u.id,u.side,u.x,u.y,u.z??0,u.type,u.hp,r.hp,r.mp,r.reach]
    }),first.units)
    const {foe,goal}=M.v132Routes(s,{maxFoes:1}).routes[0]
    const x=M.v133ResponseFeatures(s,foe,goal),p=M.v133Response(s,foe,goal)
    assert.equal(x.length,M.v133ResponseWeights.length)
    assert.equal(M.v133ResponseProbability(x),p)
    assert.ok(p>0&&p<1)
    assert.equal(M.v133Response(s,foe,goal,x.map(()=>0)),.5)
    assert.deepEqual(s,before)
    game.act({kind:'end'})
    const actions=run(1)
    for(const [id,target,x,y,z] of first.replies){
      const last=actions.findLast(a=>a.id===id&&a.kind==='move')??s.units.find(u=>u.id===id)
      assert.deepEqual([x,y,z],[last.x,last.y,last.z??0])
      assert.equal(actions.find(a=>a.id===id&&a.kind==='attack')?.target??0,target)
    }
  }finally{game.dispose()}
})

test('Hidden troops and private treasuries cannot alter visible response estimates',()=>{
  const game=createFFA({seed:855,fog:'all',sides:3})
  try{
    const {s}=game
    const foe=s.units.find(u=>u.side===1),goal=s.units.find(u=>!u.side)
    const index=foe.y*M.mapOf(s).w+foe.x
    s.fog[0]=s.fog[0].slice(0,index)+'0'+s.fog[0].slice(index+1)
    const view=M.v4Visible(s)
    assert.ok(view.units.includes(foe))
    const x=M.v133ResponseFeatures(view,foe,goal)
    const hidden=s.units.find(u=>u.side===2&&!view.units.includes(u))
    hidden.hp=1
    s.gold[2]+=5555
    s.rng=4821
    assert.deepEqual(M.v133ResponseFeatures(M.v4Visible(s),foe,goal),x)
  }finally{game.dispose()}
})

test('The archived held-out panel beats the fixed training rate across sides, fog and opponents',()=>{
  const report=JSON.parse(src(path('metrics.json')))
  for(const split of ['train','validation'])assert.equal(sha(src(path(split+'.jsonl'))),report[split].sha)
  assert.equal(sha(src(new URL('../games/mistvale/v133-response.js',import.meta.url))),report.features)
  assert.equal(sha(src(new URL('../games/mistvale/v133-response-weights.js',import.meta.url))),report.model)
  assert.deepEqual(report.weights,M.v133ResponseWeights)
  const {primary,withinTwoTurns,alternate}=report
  assert.equal(primary.all.n,report.validation.observations)
  for(const row of [primary.all,withinTwoTurns.all,alternate.all,...Object.values(primary.sides),
    ...Object.values(primary.fog),...Object.values(primary.player)]){
    assert.ok(row.model.brier<row.constant.brier)
    assert.ok(row.model.logLoss<row.constant.logLoss)
  }
})
