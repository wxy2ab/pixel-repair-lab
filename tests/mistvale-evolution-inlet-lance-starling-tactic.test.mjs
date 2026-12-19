import test from 'node:test'
import assert from 'node:assert/strict'
import {tactic} from '../scripts/mistvale-evolution-inlet-lance-starling-tactic.mjs'

function board(arm='isolate'){
  const unit=(id,type,side,x,y=3,reach=2)=>({id,type,side,x,y,z:0,reach,hp:40,mp:0,acted:false})
  const lord=unit(1,'leader',0,2),bow=unit(2,'archer',0,4)
  const enemy=unit(3,'archer',1,6),third=unit(4,'archer',2,12)
  const v={side:0,round:4,seat:1,phase:'playing',config:{sides:3,victory:'leaders'},
    units:[lord,bow,enemy,third]}
  const calls=[],notes=[],orders=[],menu=[]
  const M={
    mapOf:()=>({w:14,h:9,tiles:Array(9).fill('.'.repeat(14))}),
    distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    v4Visible:v=>v,sight:()=>true,explored:(s,p)=>!p.hidden,
    moves:(v,id)=>menu.filter(p=>p.id===id),
    formation:u=>u.type==='wall'?'armor':'bow',
    stats:u=>({hp:40,mp:3,reach:u.reach,attacks:[2,12].map(damage=>({damage,reach:u.reach,magic:u.magic}))}),
    preview:(s,id,target,k)=>{
      const u=s.units.find(t=>t.id===id),t=s.units.find(e=>e.id===target)
      if(!u||!t||u.acted||M.distance(u,t)>u.reach||t.invalid)return
      return M.stats(u).attacks[k]
    },
    exchangeOdds:(u,t,w)=>({dealt:w.damage,taken:t.taken??0,loss:t.risk??0,revive:0,kill:+(w.damage>=t.hp)}),
    skillPreview:()=>null,evasion:()=>20,
    canScreen:(a,t,u)=>M.formation(u)==='armor'&&M.distance(t,u)===1&&
      M.distance(a,u)===M.distance(a,t)-1
  }
  const build=(M,ctx,base,record)=>s=>{
    calls.push(s)
    return {next(v=s){
      const action={kind:'end'}
      ctx.notify({stage:'ordinary',action,round:v.round})
      return action
    }}
  }
  const start=tactic(build,arm)(M,{notify:t=>orders.push(t)},null,t=>notes.push(t))
  return {M,v,unit,lord,bow,enemy,third,start,calls,notes,orders,menu}
}

test('opening and duel pass through, no special knowledge of invisible enemies',()=>{
  for(const change of [b=>b.v.round=3,b=>b.v.config.sides=2,b=>b.lord.hp=0,b=>b.v.phase='lost',
    b=>{b.v.fog=true;b.enemy.hidden=true;Object.defineProperty(b.enemy,'x',{get(){throw Error('private')}})}]){
    const b=board()
    change(b)
    assert.equal(b.start(b.v).next().kind,'end')
    assert.equal(b.calls.length,1)
    assert.deepEqual(b.orders.map(t=>t.stage),['ordinary'])
    assert.equal(b.notes.length,0)
  }
  assert.throws(()=>tactic(()=>{},'bad'))
})
test('re-rank opponents using current backing and changing visible lines, not a fixed seat',()=>{
  const {unit,v,enemy,third,bow,start,orders}=board()
  v.config.sides=4
  Object.assign(third,{x:4,y:5})
  const support=unit(5,'wall',1,7)
  v.units.push(support)
  const action=start(v).next()
  assert.deepEqual(action,{kind:'attack',id:bow.id,target:third.id,attack:1})
  assert.equal(orders[0].side,2)
  Object.assign(support,{side:2,x:4,y:6})
  v.round++
  assert.equal(start(v).next().target,enemy.id)
  assert.equal(orders[1].side,1)
})
test('an immediate leader finish is preferred by both methods',()=>{
  for(const arm of ['isolate','shield']){
    const b=board(arm)
    Object.assign(b.third,{x:4,y:5,hp:6,type:'leader'})
    const turn=b.start(b.v),a=turn.next()
    assert.equal(a.target,b.third.id)
    assert.equal(b.calls.length,0)
    assert.equal(b.orders[0].why,'chief')
    assert.deepEqual(b.orders[0].action,a)
    assert.equal(b.notes[0].stage,'starling')
    b.bow.acted=true
    assert.equal(turn.next(b.v).kind,'end')
    assert.equal(b.calls.length,1)
  }
})

function approach(arm){
  const b=board(arm)
  b.bow.mp=1;b.enemy.x=7
  b.menu.push({x:5,y:3,z:0,id:b.bow.id,cost:1,path:[{x:5,y:3,z:0}]})
  return b
}
test('isolate commits just one landing, then revalidates the same weapon on the actual view',()=>{
  for(const stale of [false,true]){
    const b=approach('isolate')
    const turn=b.start(b.v)
    assert.deepEqual(turn.next(),{kind:'move',id:2,x:5,y:3,z:0})
    assert.equal(b.bow.x,4)
    b.bow.x=5;b.bow.mp=0;b.enemy.invalid=stale
    const a=turn.next(b.v)
    if(stale)assert.deepEqual(a,{kind:'end'})
    else assert.deepEqual(a,{kind:'attack',id:2,target:3,attack:1})
    assert.deepEqual(b.orders[1].action,a)
  }
})
test('shield never chases, isolate avoids unknown paths and third-party crossfire',()=>{
  const cautious=approach('shield')
  assert.equal(cautious.start(cautious.v).next().kind,'end')
  for(const change of [b=>{b.v.fog=true;b.menu[0].path[0].hidden=true},
    b=>Object.assign(b.third,{x:5,y:5}),b=>b.enemy.risk=.4]){
    const b=approach('isolate')
    change(b)
    assert.equal(b.start(b.v).next().kind,'end')
  }
})

test('third army in range prevents breaking the inner guard ring for a chief kill',()=>{
  const b=approach('isolate')
  Object.assign(b.enemy,{type:'leader',hp:1})
  Object.assign(b.third,{x:0,y:3})
  assert.equal(b.start(b.v).next().kind,'end')
  b.third.x=12;b.v.round++
  assert.equal(b.start(b.v).next().kind,'move')
})
test('shield can bolster before an uncertain attack when another army approaches',()=>{
  const b=board('shield')
  b.enemy.type='leader'
  Object.assign(b.third,{x:0,y:5})
  b.v.units.push(b.unit(5,'priest',0,2,2,1))
  b.M.skillPreview=(s,id,k,target)=>id===5&&k==='ward'&&target===1?{}:null
  const turn=b.start(b.v)
  assert.deepEqual(turn.next(),{kind:'skill',id:5,target:1,skill:'ward'})
  assert.equal(b.orders[0].why,'protect')
  assert.equal(turn.next(b.v).kind,'attack')
})
test('shield heals a wounded ally in reach without spending its only shooter',()=>{
  const b=board('shield')
  b.bow.hp=15
  b.v.units.push(b.unit(5,'priest',0,3,3,1))
  b.M.skillPreview=(s,id,k,target)=>id===5&&k==='heal'&&target===2?{amount:8}:null
  const turn=b.start(b.v)
  assert.deepEqual(turn.next(),{kind:'skill',id:5,target:2,skill:'heal'})
  b.v.units.at(-1).acted=true
  assert.equal(turn.next(b.v).id,b.bow.id)
})
test('an available screen must face an uncovered physical ray, not magic',()=>{
  for(const magic of [false,true]){
    const b=board('shield')
    Object.assign(b.enemy,{x:5,reach:3,magic})
    Object.assign(b.bow,{x:2,y:5,mp:3,type:'wall',reach:1})
    b.menu.push({x:3,y:3,z:0,id:2,cost:3,path:[{x:3,y:4},{x:3,y:3}]})
    const a=b.start(b.v).next()
    assert.equal(a.kind,magic?'end':'move')
    if(!magic)assert.equal(b.orders[0].why,'screen')
  }
})
test('elimination does not get a leader kill bonus and high-cost shots are rejected',()=>{
  const b=board('shield')
  b.v.config.victory='eliminate'
  b.enemy.type='leader';b.enemy.risk=.09
  assert.equal(b.start(b.v).next().kind,'end')
  b.v.round++;b.enemy.risk=.01
  assert.equal(b.start(b.v).next().kind,'attack')
  assert.equal(b.orders.at(-1).why,'intercept')
})
test('a finite burst hands off once without issuing a discarded old proposal',()=>{
  for(const arm of ['isolate','shield']){
    const b=board(arm),limit=arm==='isolate'?4:3
    for(const [id,x,y] of [[5,5,3],[6,6,4],[7,6,2],[8,5,4]])
      b.v.units.push(b.unit(id,'archer',0,x,y))
    const turn=b.start(b.v)
    for(let j=0;j<limit;j++){
      const a=turn.next()
      assert.equal(a.kind,'attack')
      const u=b.v.units.find(t=>t.id===a.id)
      assert.equal(u.acted,false)
      u.acted=true
    }
    assert.equal(b.calls.length,0)
    assert.equal(turn.next().kind,'end')
    assert.equal(b.calls.length,1)
    assert.equal(b.orders.filter(t=>t.stage==='starling').length,limit)
  }
})
