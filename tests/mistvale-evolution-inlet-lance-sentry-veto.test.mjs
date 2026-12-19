import test from 'node:test'
import assert from 'node:assert/strict'
import {veto} from '../scripts/mistvale-evolution-inlet-lance-sentry-veto.mjs'

function setup(arm='anchor'){
  const lord={id:1,type:'leader',hp:45,x:3,y:3,mp:4,side:0}
  const guard={...lord,type:'wall',id:2,x:4,mp:6}
  const enemy={...lord,id:3,side:1,type:'bow',x:10}
  const v={side:0,round:4,seat:1,phase:'playing',config:{sides:2,victory:'leaders'},
    units:[lord,guard,enemy]}
  const events=[],notes=[],plans=[],options=[]
  const M={distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    formation:u=>u.type==='wall'?'armor':'back',
    stats:u=>({hp:45,mp:5,reach:u.type==='bow'?2:1,attacks:[{reach:2}]}),
    inReach:(v,u,t,r)=>M.distance(u,t)<=r,
    canScreen:(t,l,u)=>M.distance(t,u)===M.distance(t,l)-1,
    moves:()=>options,explored:(s,t)=>!t.hidden,
    mapOf:()=>({spawns:[{type:'leader',x:12,y:3,side:1}]})}
  const attack={kind:'attack',id:2,target:3,attack:1}
  const a={kind:'move',id:2,x:7,y:3,z:0}
  function build(M,ctx,base,record){
    return s=>{
      const action={...a}
      ctx.notify({stage:'plan',round:s.round,action})
      return {next(){
        record({stage:'proposal',action})
        return action
      }}
    }
  }
  const base=s=>({next(live){
    assert.equal(s.config,live.config)
    plans.push(live)
    return attack
  }})
  const start=veto(build,arm)(M,{notify:t=>events.push(t)},base,t=>notes.push(t))
  return {M,start,v,events,notes,plans,options,a,attack,lord,guard,enemy}
}

test('reserve only motion on replan, suppress stale proposal, restore incumbent next round',()=>{
  const {start,v,events,notes,plans,guard,attack,a}=setup()
  const turn=start(v)
  assert.deepEqual(events,[])
  assert.deepEqual(turn.next(v),attack)
  assert.deepEqual(events.map(t=>[t.stage,t.action]),[['sentry-veto',attack]])
  assert.deepEqual(notes.map(t=>t.stage),['sentry-veto'])
  assert.deepEqual(plans[0].units[1],{...guard,mp:0})
  assert.equal(plans[0].config,v.config)
  assert.equal(guard.mp,6)
  v.round++;v.units.pop()
  assert.deepEqual(start(v).next(),a)
  assert.equal(events[1].stage,'plan')
})
for(const [name,a] of Object.entries({
  elixir:{kind:'use',item:'elixir',id:2},tailwind:{kind:'use',item:'tailwind',id:2},
  march:{kind:'order',order:'march',id:2}
})){
  test('a reserved defender does not manufacture a '+name+' refill',()=>{
    const {M,v,attack}=setup()
    const legal=t=>t.units[1].mp<6
    M.usable=t=>legal(t)
    M.recipients=t=>legal(t)?[t.units[1]]:[]
    const notify=[],build=()=>()=>({next:()=>({kind:'move',id:2,x:7,y:3,z:0})})
    const base=s=>({next:()=>legal(s)?a:attack})
    const driver=veto(build,'anchor')(M,{notify:e=>notify.push(e.action)},base)
    const turn=driver(v)
    assert.deepEqual(turn.next(v),attack)
    assert.deepEqual(turn.next(v),attack)
    assert.deepEqual(notify,[attack])
    assert.equal(v.units[1].mp,6)
    v.units[1].mp=2
    assert.deepEqual(driver(v).next(v),a)
  })
}
test('a refill queued after another order is checked on the newest view',()=>{
  const {M,v,attack}=setup()
  M.usable=s=>s.units[1].mp<6
  const build=()=>()=>({next:()=>({kind:'move',id:2,x:7,y:3,z:0})})
  const base=s=>{
    let first=true
    return {next(){
      if(s===v)return {kind:'end'}
      if(first){first=false;return attack}
      return {kind:'use',item:'elixir',id:2}
    }}
  }
  const turn=veto(build,'anchor')(M,{notify:()=>{}},base)(v)
  assert.deepEqual(turn.next(v),attack)
  assert.deepEqual(turn.next(v),{kind:'end'})
})
test('earliest R4, excludes elimination, preserves original weapon and new firing positions',()=>{
  for(const change of [t=>t.v.round=3,t=>t.v.config.victory='eliminate',
    t=>Object.assign(t.a,t.attack),t=>t.enemy.x=8,t=>t.enemy.x=25]){
    const t=setup()
    change(t)
    assert.deepEqual(t.start(t.v).next(),t.a)
    assert.deepEqual(t.events.map(e=>e.stage),['plan'])
    assert.equal(t.plans.length,0)
  }
  assert.throws(()=>veto(()=>{},'bogus'))
})
test('fog opening protects last guard only on duel second seat without reading hidden units',()=>{
  for(const [sides,seat,n] of [[2,1,1],[2,0,0],[3,1,0],[4,3,0]]){
    const t=setup()
    Object.assign(t.v,{seat,fog:true});t.v.config.sides=sides
    t.enemy.hidden=true
    Object.defineProperty(t.enemy,'x',{get(){throw Error('private coordinate')}})
    t.start(t.v).next()
    assert.equal(t.plans.length,n)
  }
})
test('reserve can steer a rear guard into a legal forward slot and never through fog',()=>{
  const t=setup('reserve')
  t.guard.x=2;t.v.fog=true
  t.options.push({x:4,y:3,z:0,cost:3,path:[{hidden:true}]})
  t.start(t.v).next()
  assert.equal(t.events[0].adjusted,false)
  t.options[0].path=[{x:4,y:3}]
  t.v.round++
  assert.deepEqual(t.start(t.v).next(),{kind:'move',id:2,x:4,y:3,z:0})
  assert.equal(t.events[1].adjusted,true)
})
test('multiple opponents and a closing contact use last public bearing, not stale contacts',()=>{
  const t=setup()
  t.v.config.sides=4
  t.enemy.side=2;t.enemy.x=17
  t.start(t.v).next()
  t.enemy.x=14;t.v.round++
  t.start(t.v).next()
  t.v.round+=2
  t.start(t.v).next()
  assert.deepEqual(t.events.map(e=>e.stage),['plan','sentry-veto','plan'])
})
test('leader moving into multiple enemy attack bands can be held, an ordinary nearby move remains',()=>{
  const t=setup()
  t.enemy.x=12
  t.v.units.push({...t.enemy,id:8,x:13})
  Object.assign(t.a,{id:1,x:6})
  t.start(t.v).next()
  assert.equal(t.events[0].why,'exposed-chief')
  assert.equal(t.plans[0].units[0].mp,0)
  t.v.round++;t.a.x=4
  t.start(t.v).next()
  assert.equal(t.events[1].stage,'plan')
})
