import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v139-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'

// The moving unit starts outside the formation. Each case has a single
// positive proposal, so no learned weights or forced option are required.
const layouts={
  pincer:[[14,9,'infantry'],[16,11,'infantry'],'tidelance'],
  crossfire:[[14,7,'outrider'],[16,9,'rider'],'tidelance'],
  screen:[[14,7,'archer'],[16,8,'infantry'],'archer'],
  aura:[[14,7,'archer'],[17,7,'gryphon'],'tidelance'],
  volley:[[14,7,'archer'],[10,5,'archer'],'turtle']
}
const unit=(s,id)=>s.units.find(u=>u.id===id)
function board(t,kind){
  const g=createFFA({seed:135,size:3,races:[0,4],townLimits:{actions:1,trade:1}})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,type,side=0)=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,mp:0})
  const [one,two,foe]=layouts[kind]
  const a=add(...one),b=add(...two),v=add(14,10,foe,1)
  b.mp=kind==='volley'?4:M.stats(b).mp
  if(kind==='volley')s.commands[0].points=3
  return {g,s,a,b,v,add}
}
function duel(s,o){
  const a=unit(s,o.id),v=unit(s,o.target),f=M.preview(s,o.id,o.target,o.attack)
  assert.ok(f)
  const p=M.exchangeOdds(a,v,f)
  return {...p,f,net:p.dealt-p.taken}
}
const has=(attack,name)=>attack?.tactics.some(t=>t.label.en===name)
function play(g,kind,check){
  const live=g.view(),original=structuredClone(live)
  const c=M.v7Context(M.v4Visible(live))
  const before=structuredClone(c.s)
  const offer=M.v139Formations(live,c).find(p=>p.kind===kind)
  assert.deepEqual(c.s,before)
  assert.ok(offer?.gain>0&&offer.value>0)
  assert.equal(M.v139Proposals(live)[0]?.kind,kind)
  const trace=[]
  const driver=M.v139Turn(live,{...M.v139Model,greedy:true,track:e=>trace.push(e)},false)
  assert.equal(driver.plan.name,kind)
  assert.deepEqual(live,original)
  assert.equal(offer.actions[0].kind,'move')
  for(const planned of offer.actions){
    const state=g.view(),copy=structuredClone(state)
    const a=driver.next(state)
    assert.deepEqual(state,copy)
    assert.deepEqual(a,planned)
    if(a.kind==='move')assert.ok(M.moves(state,a.id).some(p=>!M.distance(p,a)))
    if(a.kind==='attack')assert.ok(M.preview(state,a.id,a.target,a.attack))
    check(state,a,offer)
    assert.ok(g.act(a))
  }
  assert.equal(trace.at(-1),kind+'/complete')
  return offer
}

test('The learned value transfers to an Outrider firing with a mounted partner',t=>{
  const {g,v}=board(t,'crossfire')
  const scores=[],choices=[]
  // This unit-specific move is rare in random self-play. Exercise the
  // deployed selector without the forced pick used by the mechanics tests.
  for(const type of ['tidelance','infantry','mage','turtle','archer','gryphon']){
    v.type=type
    v.hp=M.stats(v).hp
    const state=g.view(),offers=M.v139Proposals(state)
    const p=offers.find(r=>r.kind==='crossfire')
    assert.ok(p)
    scores.push(M.v139Q(p.x))
    const driver=M.v139Turn(state,{...M.v139Model,memory:{}})
    choices.push(driver.plan.name)
    if(driver.plan.name==='crossfire')assert.deepEqual(driver.next(state),p.actions[0])
  }
  assert.ok(scores.every(Number.isFinite))
  assert.ok(new Set(scores).size>1)
  assert.ok(choices.includes('crossfire'))
})

for(const kind of ['pincer','crossfire','screen','aura']){
  test(kind+' improves the actual exchange from the same firing hex',t=>{
    const {g}=board(t,kind)
    let checked=false
    play(g,kind,(s,o,plan)=>{
      if(o.kind!=='attack')return
      const [helper,attacker]=plan.actors
      assert.equal(o.id,attacker)
      assert.equal(o.target,plan.target)
      const without={...s,units:s.units.filter(u=>u.id!==helper)}
      const solo=duel(without,o),team=duel(s,o)
      assert.ok(team.net>solo.net)
      assert.equal(plan.damage,team.dealt)
      assert.equal(plan.saved,solo.taken-team.taken)
      if(kind==='pincer'){
        assert.ok(has(team.f.attacker,'Pincer')&&has(team.f.defender,'Flanked'))
        assert.ok(team.dealt>solo.dealt&&team.taken<solo.taken)
      }
      if(kind==='crossfire'){
        assert.ok(has(team.f.attacker,'Crossfire'))
        assert.ok(team.dealt>solo.dealt)
      }
      if(kind==='screen'){
        assert.ok(has(team.f.defender,'Screen'))
        assert.ok(team.taken<solo.taken)
      }
      if(kind==='aura'){
        assert.ok(M.skillEffects(s,unit(s,o.id)).damage>M.skillEffects(without,unit(s,o.id)).damage)
        assert.ok(team.dealt>solo.dealt)
      }
      checked=true
    })
    assert.ok(checked)
  })
}

test('Volley assembles before Surge and each charged attack improves its forecast',t=>{
  const {g,s,v}=board(t,'volley')
  let shots=0
  const p=play(g,'volley',(live,o,plan)=>{
    if(o.kind==='order'){
      assert.equal(o.order,'charge')
      const [u,a]=plan.actors.map(id=>unit(live,id))
      assert.equal(M.distance(u,a),1)
    }
    if(o.kind!=='attack')return
    assert.equal(o.target,v.id)
    assert.equal(unit(live,o.id).order,'charge')
    const without=structuredClone(live)
    for(const u of without.units)delete u.order
    assert.ok(duel(live,o).net>duel(without,o).net)
    shots++
  })
  assert.equal(shots,2)
  assert.ok(p.actors.every(id=>unit(s,id).acted))
  assert.equal(s.commands[0].points,0)
})

test('Another identical aura adds neither damage nor a redundant aura proposal',t=>{
  const {g,s,a,b,v,add}=board(t,'aura')
  Object.assign(b,{x:15,y:7,mp:0})
  const first=M.skillEffects(s,a).damage
  const hit={id:a.id,target:v.id,attack:0}
  const damage=duel(s,hit).dealt
  assert.ok(first>0&&M.v139Proposals(g.view()).some(p=>p.kind==='aura'))
  add(13,7,'gryphon')
  assert.equal(M.skillEffects(s,a).damage,first)
  assert.equal(duel(s,hit).dealt,damage)
  assert.ok(!M.v139Proposals(g.view()).some(p=>p.kind==='aura'))
})

test('A spent command pool or a spent second shooter prevents a volley',t=>{
  const {g,s,b}=board(t,'volley')
  const available=()=>M.v139Proposals(g.view()).some(p=>p.kind==='volley')
  s.commands[0].points=2
  assert.equal(available(),false)
  s.commands[0].points=3
  s.commands[0].used=true
  assert.equal(available(),false)
  s.commands[0].used=false
  b.acted=true
  assert.equal(available(),false)
})

for(const kind of ['aura','volley']){
  test(kind+' moves the rear archer first to avoid a blocked second move',t=>{
    const {g,a,b,v}=board(t,kind)
    if(kind==='aura'){
      Object.assign(a,{x:14,y:5,mp:3})
      Object.assign(b,{x:11,y:5,mp:3})
      v.type='archer'
      v.hp=M.stats(v).hp
    }else{
      Object.assign(a,{x:12,y:6,mp:2})
      Object.assign(b,{x:14,y:3,mp:5})
    }
    const [rear,front]=kind==='aura'?[a,b]:[b,a]
    const live=g.view(),route=M.moves(live,rear.id).find(p=>p.x===14&&p.y===8)
    assert.ok(route.path.some(p=>p.x===14&&p.y===7))
    const blocked=structuredClone(live)
    assert.ok(M.act(blocked,{kind:'move',id:front.id,x:14,y:7,z:0}))
    assert.ok(!M.moves(blocked,rear.id).some(p=>p.x===14&&p.y===8))
    const plan=play(g,kind,()=>{})
    const steps=plan.actions.filter(o=>o.kind==='move')
    assert.deepEqual(steps.map(o=>o.id),[rear.id,front.id])
    assert.deepEqual(steps.map(o=>[o.x,o.y]),[[14,8],[14,7]])
  })
}
