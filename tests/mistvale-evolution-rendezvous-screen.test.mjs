import test from 'node:test'
import assert from 'node:assert/strict'
import {watch,screened} from '../scripts/mistvale-evolution-rendezvous-screen.mjs'
import {accept} from '../scripts/mistvale-evolution-rendezvous-squad.mjs'
import {inspect,summarize} from '../scripts/mistvale-evolution-rendezvous-impact.mjs'

const v=(round,hp=30)=>({round,units:[{side:0,id:1,hp:40},{side:2,id:3,
  get hp(){throw Error('Read other team health')}},...(hp===null?[]:[{side:0,id:2,hp}])]})
test('watch only reads our own units and compares to last handoff',()=>{
  const w=watch(),state=v(1)
  assert.equal(w.start(state),null)
  state.units[2].hp=20
  w.end(state)
  state.units[2].hp=8
  assert.equal(w.start(v(2,22)),null)
  w.end(v(2,22))
  assert.deepEqual(w.start(v(3,19)),{id:2,round:3,before:22,after:19})
  assert.deepEqual(w.start(v(4,30)),{id:2,round:3,before:22,after:19})
  const z=watch()
  z.end(v(1))
  assert.deepEqual(z.start(v(2,null)),{id:2,round:2,before:30,after:0})
})
test('first detected loss cancels future interventions but leaves the regular driver running',()=>{
  const log=[],alerts=[]
  const driver=name=>s=>{log.push([name,s.round]);return {next:()=>({kind:'end'})}}
  const decide=screened(driver('base'),driver('pair'),x=>alerts.push(x))
  for(const turn of [v(1),v(2,30),v(3,27),v(4,35)])assert.equal(decide(turn).next(turn).kind,'end')
  assert.deepEqual(log,[['pair',1],['pair',2],['base',3],['base',4]])
  assert.deepEqual(alerts,[{round:3,id:2,before:30,after:27}])
})
test('a forecast cannot override bad payoff, excessive threat, a timing gap or a location mismatch',()=>{
  const x={chance:.8,score:17,eta:3,step:3,match:.2,error:4,threat:6,offense:0}
  assert.ok(accept(x))
  for(const p of [{chance:.4},{score:0},{eta:5},{match:.17},{error:5},{threat:8}])
    assert.equal(accept({...x,...p}),false)
})
test('an incoming first hit is a prior clash even if our side never attacked',()=>{
  const own={id:1,x:3,y:4},foe={id:9,x:4,y:4}
  const plan={a:1,b:2,target:9,forecast:foe,lead:{goal:own}}
  const prediction={zones:[{own,foe,side:1,score:.3}]}
  const event={offset:2,round:4,actor:1,defender:0,from:foe,to:own,kind:'attack'}
  const run=offset=>inspect([event],{players:2,seat:0},{offset,round:4,plan,prediction,x:{match:.3,error:0}})
  const gate=run(3),squad=run(1)
  assert.equal(gate.prior,true)
  assert.equal(gate.first,null)
  assert.equal(squad.first.top,true)
  assert.equal(squad.first.selected,true)
  assert.equal(squad.first.initiated,false)
  const s=summarize([{gate,squad:gate,won:false,original:true}])
  assert.deepEqual(s.after,{n:1,gain:0,loss:1})
  assert.equal(s.gate.first.count,0)
})
