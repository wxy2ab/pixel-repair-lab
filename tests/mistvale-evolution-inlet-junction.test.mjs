import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {describe as describeState,group,handoffs,player,resolve} from '../scripts/mistvale-evolution-inlet-junction-policy.mjs'

const fire={kind:'attack',id:11,target:22,attack:0}
const items=[
  {arm:'base',action:{kind:'end'}},
  {arm:'focus',action:fire,intervened:true},
  {arm:'paired',action:{target:22,attack:0,id:11,kind:'attack'},intervened:true},
  {arm:'early',action:fire,intervened:true}
]
const never=()=>assert.fail('No decision at a shared command')
test('keep all arms emitting one command, split by exact later target, weapon or destination',()=>{
  const common=resolve(items.slice(1),never,never)
  assert.deepEqual(common.arms,['focus','paired','early'])
  assert.deepEqual(common.action,fire)
  const first=resolve(items,groups=>({options:groups.map(t=>t.arms)}),state=>{
    state.options[1].pop()
    return 'focus'
  })
  assert.deepEqual(first.arms,common.arms)
  assert.deepEqual(first.decision.options,[['base'],common.arms])
  for(const update of [{target:21},{attack:1},{id:12}]){
    const changed=items.slice(1).map(p=>p.arm==='paired'?{...p,action:{...fire,...update}}:p)
    assert.deepEqual(resolve(changed,()=>({}),()=>'paired').arms,['paired'])
    assert.deepEqual(resolve(changed,()=>({}),()=>'early').arms,['focus','early'])
  }
  const moves=[0,1].map((z,i)=>({arm:items[i].arm,action:{kind:'move',id:11,x:2,y:7,z}}))
  assert.equal(group(moves).length,2)
  assert.equal(group(moves.map(({arm},i)=>({arm,action:{kind:'move',to:{x:i}}}))).length,2)
})
test('absent candidates, stale selector choices and malformed setups fail closed',()=>{
  assert.throws(()=>resolve([],never,never),/No survivors/)
  assert.throws(()=>resolve(items,()=>({}),()=>'missing'),/available/)
  assert.throws(()=>resolve([{arm:'base'}],never,never),/Missing/)
  for(const routes of [[],['base','base'],['unknown']])assert.throws(()=>player(never,{routes}),/Invalid/)
})
test('unexplored troops and private state cannot influence the exposed decision features',()=>{
  const own={type:'leader',side:0,id:11,hp:43,x:1,y:2}
  const foe={type:'archer',side:1,id:22,hp:17,x:2,y:2}
  const P={v4Visible:v=>v,explored:(_s,u)=>u.x<5,townLimits:()=>({actions:1}),
    stats(u){assert.ok(u.x<5);return {hp:60,reach:2,mp:1,heal:0,attacks:[]}},
    distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)}
  function inspect(enemies){
    const v={side:0,round:15,fog:true,commands:[{used:true}],units:[own,...enemies],
      config:{sides:2,fog:'all',get seed(){assert.fail('Hidden seed')}},
      get rng(){assert.fail('Private combat state')}}
    return describeState(P,v,items,group(items))
  }
  const a=inspect([foe]),b=inspect([foe,{...foe,id:99,x:9,type:'leader',hp:8}])
  assert.deepEqual(a,b)
  assert.equal(a.x.visible,1)
  assert.equal(a.options[1].target,'archer')
  const hidden=inspect([{...foe,x:7}])
  assert.deepEqual(hidden,inspect([]))
  assert.equal(hidden.x.visible,0)
  assert.ok(!Object.hasOwn(hidden.options[1],'target'))
  assert.doesNotMatch(JSON.stringify(a),/"(id|seed|rng|config|units|seat|offset|hash|win)":/)
})
test('identical handoffs invoke V13.12 once, delayed handoffs isolate their memory across turns',()=>{
  let initializations=0,steps=0
  const M={v1312Turn(v,{memory}){
    initializations++
    memory.history=(memory.history??'')+v.point
    return {next(){steps++;return {kind:'end'}}}
  }}
  const previous={},lanes=[0,1,2].map(()=>({memory:previous}))
  const a=handoffs(M),drivers=lanes.slice(0,2).map(l=>a.attach(l,{point:'A'}))
  for(const d of drivers)d.next()
  assert.deepEqual([initializations,steps],[1,1])
  a.advance()
  drivers.push(a.attach(lanes[2],{point:'B'}))
  for(const d of drivers)d.next()
  assert.deepEqual([initializations,steps],[2,3])
  assert.deepEqual(previous,{})
  const next=handoffs(M)
  for(const lane of lanes)next.attach(lane,{point:'C'}).next()
  assert.deepEqual(lanes.map(l=>l.memory.history),['AC','AC','BC'])
  assert.deepEqual([initializations,steps],[4,5])
  const unshared=handoffs(M,false)
  for(const lane of lanes)unshared.attach(lane,{point:'D'}).next()
  assert.deepEqual([initializations,steps],[7,8])
  assert.notEqual(lanes[0].memory,lanes[1].memory)
})

const fixture=new URL('../training/mistvale/evolution/inlet/contact-series/4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7/map-91.json',import.meta.url)
test('sealed fogged SEARCH replays agree before, across and after actual command forks',
  {skip:!existsSync(fixture)},async()=>{
    const {run}=await import('../scripts/mistvale-evolution-inlet-junction-replay.mjs')
    const rows=run()
    assert.equal(rows.length,6)
    assert.deepEqual(rows.find(t=>t.i===7515).states,[])
    const sameTurn=rows.find(t=>t.i===7414)
    assert.deepEqual(sameTurn.cuts.map(t=>[t.offset,t.round]),[[386,17],[387,17]])
    assert.equal(sameTurn.states[1].x.order,0)
    const [focus,paired]=rows.filter(t=>t.i===7420)
    assert.deepEqual(focus.states,paired.states)
    assert.deepEqual(focus.cuts.map(t=>[t.offset,t.round]),[[353,13],[502,16]])
    assert.notEqual(focus.hash,paired.hash)
    const [live,unshared]=rows.filter(t=>t.i===7155)
    assert.ok(live.allSeats&&!unshared.share)
    assert.deepEqual(live.cuts[0].groups,[['base','focus'],['paired'],['early']])
    assert.deepEqual([live.hash,live.states],[unshared.hash,unshared.states])
    for(const row of rows)assert.doesNotMatch(JSON.stringify(row.states),
      /"(id|seed|rng|config|units|seat|offset|hash|win|losses|winner|rounds)":/)
  })
