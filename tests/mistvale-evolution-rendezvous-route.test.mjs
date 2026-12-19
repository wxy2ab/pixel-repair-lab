import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {meetingPlan} from '../scripts/mistvale-evolution-rendezvous-route.mjs'

const original={kind:'move',id:3,x:5,y:12,z:0}
const get=(s,id)=>s.units.find(u=>u.id===id)
const same=(p,q)=>M.distance(p,q)===0
function fixture(t){
  t.after(installKnownForts(M))
  const g=open({seed:135,size:3,races:[0,1],fog:'off',victory:'leaders',mode:'war'})
  t.after(()=>g.dispose())
  // Real terrain and stats. Keep two leaders, an archer with two possible
  // partners and the opposing infantry. Treasure encounters are resolved.
  g.s.units=g.s.units.filter(u=>[1,2,3,6,7,8].includes(u.id))
  for(const w of g.s.wild??[])Object.assign(w,{phase:'fallen',hp:0})
  Object.assign(get(g.s,8),{x:18,y:12})
  return g
}
function issue(g,a){
  const u=get(g.s,a.id),mp=u.mp
  const menu=M.moves(g.view(),a.id,false)
  const p=menu.find(p=>same(p,a))
  assert.ok(p,'the order must be legal after the previous command')
  assert.ok(p.cost<=mp)
  g.act(a)
  assert.ok(same(u,a))
  assert.equal(u.mp,mp-p.cost)
  return p.cost
}
function checkLeg(s,id,leg){
  const u=get(s,id),r=M.stats(u)
  assert.ok(leg.cost<=u.mp)
  assert.equal(leg.hold,leg.cost===0)
  let from=leg.p,travel=leg.cost,turn=1,left=0
  for(const p of leg.route){
    assert.equal(M.distance(from,p),1)
    assert.ok(!s.fog||M.explored(s,p))
    const info=M.terrainInfo(s,p.x,p.y,u,p.z,r)
    assert.ok(!info.transit,'fixture uses ordinary land')
    if(info.cost>left){turn++;left=r.mp}
    assert.ok(info.cost<=left)
    left-=info.cost
    travel+=info.cost
    from=p
  }
  assert.ok(same(from,leg.goal))
  assert.equal(leg.turn,turn)
  assert.equal(leg.travel,travel)
}

test('the pair can execute both root moves and arrive on the projected contact turn',t=>{
  const g=fixture(t),s=g.view(),before=structuredClone(s)
  assert.ok(M.moves(s,original.id,false).some(p=>same(p,original)))
  const plan=meetingPlan(M,s,original)
  assert.deepEqual(s,before)
  assert.deepEqual(meetingPlan(M,s,original),plan)
  const {a,b,target,lead,mate,eta,actions,forecast,x}=plan
  assert.deepEqual([a,b,target],[3,6,8])
  assert.equal(x.mobile,1)
  assert.notDeepEqual(actions[0],original)
  const aligned=meetingPlan(M,s,actions[0])
  // mobile describes the lead destination alone. There can still be a
  // real second order that must be compared with the natural continuation.
  assert.equal(aligned.x.mobile,0)
  assert.equal(aligned.x.orders,2)
  assert.deepEqual(aligned.actions,actions)
  assert.deepEqual(actions,[{kind:'move',id:a,...lead.p},{kind:'move',id:b,...mate.p}])
  assert.ok(Object.values(x).every(Number.isFinite))
  assert.ok(!same(lead.p,mate.p))
  assert.equal(M.distance(lead.goal,mate.goal),1)
  assert.deepEqual([lead.turn,mate.turn,eta,plan.delay],[2,3,3,1])
  checkLeg(s,a,lead)
  checkLeg(s,b,mate)
  assert.equal(issue(g,actions[0]),lead.cost)
  assert.equal(issue(g,actions[1]),mate.cost)
  const paths=[lead.route.slice(),mate.route.slice()]
  for(let turn=2;turn<=eta;turn++){
    g.act({kind:'end'})
    if(turn===2)issue(g,{kind:'move',id:target,...forecast})
    g.act({kind:'end'})
    for(const [i,id] of [a,b].entries()){
      const u=get(g.s,id)
      let end,left=u.mp
      while(paths[i].length){
        const p=paths[i][0],cost=M.terrainInfo(g.s,p.x,p.y,u,p.z).cost
        if(cost>left)break
        left-=cost
        end=paths[i].shift()
      }
      if(end)issue(g,{kind:'move',id,...end})
    }
  }
  assert.deepEqual(paths,[[],[]])
  assert.ok(same(get(g.s,a),lead.goal)&&same(get(g.s,b),mate.goal))
  assert.ok(same(get(g.s,target),forecast))
  assert.equal(plan.reply.focus,2)
  for(const id of [a,b])assert.ok(M.targets(g.s,id).includes(target))
})

test('partially spent first moves use remaining MP, and a shorter horizon can reject the route',t=>{
  const g=fixture(t)
  Object.assign(get(g.s,2),{acted:true,mp:0})
  get(g.s,3).mp=3
  get(g.s,6).mp=2
  const s=g.view(),repeat={a:3,b:6,target:8}
  const plan=meetingPlan(M,s,original,repeat,4)
  assert.deepEqual([plan.a,plan.b,plan.target],[3,6,8])
  assert.equal(plan.eta,4)
  assert.equal(meetingPlan(M,s,original,repeat,1),null)
  assert.equal(meetingPlan(M,s,original,{...repeat,b:2}),null)
  assert.equal(meetingPlan(M,s,original,{...repeat,target:99}),null)
  assert.equal(meetingPlan(M,s,original,{...repeat,a:6}),null)
  checkLeg(s,plan.a,plan.lead)
  checkLeg(s,plan.b,plan.mate)
  for(const [i,leg] of [plan.lead,plan.mate].entries())assert.equal(issue(g,plan.actions[i]),leg.cost)
})

test('a stationary partner adds no move and the original lead order is distinguished from a change',t=>{
  const g=fixture(t)
  g.s.units=g.s.units.filter(u=>u.id!==2)
  Object.assign(get(g.s,8),{x:11,y:12})
  Object.assign(get(g.s,6),{x:10,y:11})
  const s=g.view(),changed=meetingPlan(M,s,original)
  assert.equal(changed.x.mobile,1)
  const plan=meetingPlan(M,s,changed.actions[0])
  assert.equal(plan.x.mobile,0)
  assert.deepEqual(plan.actions,changed.actions)
  assert.equal(plan.actions.length,1)
  assert.ok(plan.mate.hold)
  assert.ok(same(plan.mate.p,get(s,6)))
  assert.deepEqual([plan.eta,plan.mate.travel,plan.mate.route],[1,0,[]])
  const before=structuredClone(get(g.s,6))
  issue(g,plan.actions[0])
  assert.deepEqual(get(g.s,6),before)
})

test('neither leader may take a teammate slot and inactive, illegal or retreat orders are rejected',t=>{
  const g=fixture(t),v=g.view()
  const without=(...ids)=>({...v,units:v.units.filter(u=>!ids.includes(u.id))})
  assert.equal(meetingPlan(M,without(1),original),null)
  assert.equal(meetingPlan(M,without(2,6),original),null)
  assert.equal(meetingPlan(M,v,{...original,id:1}),null)
  assert.equal(meetingPlan(M,v,{...original,id:8}),null)
  assert.equal(meetingPlan(M,v,{kind:'end'}),null)
  assert.equal(meetingPlan(M,v,{...original,x:17}),null)
  assert.equal(meetingPlan(M,v,{...original,x:3}),null)
  assert.equal(meetingPlan(M,{...v,side:1},original),null)
  get(v,3).acted=true
  assert.equal(meetingPlan(M,v,original),null)
})

test('a previously chosen foe cannot be tracked through fog and unexplored lead destinations fail closed',t=>{
  const g=fixture(t),map=M.mapOf(g.s)
  function hide(p){
    const i=p.y*map.w+p.x
    g.s.fog=['0'.repeat(i)+'1'+'0'.repeat(map.w*map.h-i-1)]
    return g.view()
  }
  const repeat={a:3,b:6,target:8}
  const hidden=hide(get(g.s,8))
  assert.ok(!get(hidden,8))
  assert.equal(meetingPlan(M,hidden,original,repeat),null)
  const unseen=hide(original)
  assert.ok(get(unseen,8))
  assert.equal(meetingPlan(M,unseen,original),null)
  const clear=hide({x:0,y:0}),plan=meetingPlan(M,clear,original)
  assert.ok(plan)
  for(const p of [...plan.actions,...plan.lead.route,...plan.mate.route,plan.forecast])
    assert.ok(M.explored(clear,p))
})
