import test from 'node:test'
import assert from 'node:assert/strict'
import {contact,counter} from '../scripts/mistvale-evolution-inlet-lance-sentry-counter.mjs'

function mock(arm='focus'){
  const unit=(id,type,side,x,hp=40)=>({id,type,side,x,y:3,z:0,hp,mp:0,acted:false})
  const lord=unit(1,'leader',0,2),bow=unit(2,'archer',0,4)
  const one=unit(3,'enemy',1,6,20),two=unit(4,'enemy',2,7,21)
  const v={phase:'playing',side:0,round:4,seat:1,config:{sides:3,victory:'leaders'},
    units:[lord,bow,one,two]}
  const events=[],records=[],calls=[],options=[]
  const M={mapOf:()=>({tiles:Array(9).fill('.'.repeat(14)),w:14,h:9}),v4Visible:s=>s,
    distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),sight:()=>true,explored:(s,p)=>!p.hidden,
    stats:u=>({mp:3,reach:2,attacks:[{damage:2,strikes:1,reach:2},{damage:11,strikes:1,reach:2}]}),
    moves:(live,id)=>options.filter(t=>t.id===id),inReach:(v,u,t,r)=>M.distance(u,t)<=r,
    forecast:(s,u,t,w)=>w.damage,preview:(s,id,t,k)=>M.stats().attacks[k].damage,
    exchangeOdds:(u,t,h)=>({kill:+(h>=t.hp),dealt:h,loss:0,taken:0}),canScreen:()=>false,
    skillPreview:()=>null}
  const build=(M,ctx,base,record)=>s=>{
    calls.push(s)
    return {next(){
      const action={kind:'end'}
      ctx.notify({stage:'old',round:s.round,action})
      return action
    }}
  }
  const start=counter(build,arm)(M,{notify:e=>events.push(e)},null,t=>records.push(t))
  return {v,M,unit,lord,bow,one,two,start,events,records,calls,options}
}

test('R4 contact requires distinct visible armed threats in one natural movement budget',()=>{
  const {v,M,one,two}=mock()
  assert.equal(contact(M,v).danger.length,2)
  v.round=3
  assert.equal(contact(M,v),undefined)
  v.round=4;two.x=8
  assert.equal(contact(M,v),undefined)
  two.x=7;v.fog=true;one.hidden=true
  assert.equal(contact(M,v),undefined)
  one.hidden=false;one.acted=true;one.mp=0
  assert.equal(contact(M,v).danger.length,2)
  v.config.victory='eliminate'
  assert.equal(contact(M,v),undefined)
  assert.throws(()=>counter(()=>{},'bad'))
})
test('immediately lethal enemy chief receives the selected weapon before a routine target',()=>{
  const {v,bow,two,start,calls,events,records}=mock()
  two.type='leader';two.hp=8;two.y=4;two.x=5
  const turn=start(v),a=turn.next(v)
  assert.deepEqual(a,{kind:'attack',id:bow.id,target:two.id,attack:1})
  assert.equal(calls.length,0)
  assert.equal(events[0].why,'chief')
  assert.deepEqual(events[0].action,a)
  assert.equal(records[0].stage,'sentry-counter')
  two.hp=0;bow.acted=true
  assert.equal(turn.next(v).kind,'end')
  assert.deepEqual(events.map(t=>t.stage),['sentry-counter','old'])
  assert.equal(calls.length,1)
})
test('matching never counts two archers using the same firing hex twice',()=>{
  const {v,unit,bow,options,start,events}=mock()
  const second=unit(5,'archer',0,2)
  second.y=5;bow.x=3;bow.y=4;second.mp=bow.mp=4
  v.units.push(second)
  for(const id of [2,5])options.push({id,x:4,y:3,z:0,cost:id===2?2:4,path:[{x:4,y:3}]})
  const turn=start(v),a=turn.next(v)
  assert.equal(a.kind,'move')
  assert.equal(events[0].team,1)
  assert.equal(events[0].weapon,1)
  v.units.find(t=>t.id===a.id).x=4
  v.units.find(t=>t.id===a.id).y=3
  assert.deepEqual(turn.next(v),{kind:'attack',id:a.id,target:3,attack:1})
})
test('a move never authorizes stale fire, fogged paths are skipped and shots are requoted',()=>{
  for(const fail of ['path','hidden','invalid']){
    const {v,M,one,bow,options,start,calls}=mock()
    v.fog=true;bow.x=3;bow.y=4;bow.mp=2
    options.push({id:2,x:4,y:3,z:0,cost:2,path:[{x:4,y:4,hidden:fail==='path'},{x:4,y:3}]})
    const turn=start(v)
    if(fail!=='path'){
      assert.equal(turn.next(v).kind,'move')
      bow.x=4;bow.y=3
      if(fail==='invalid')M.preview=()=>null
      else one.hidden=true
    }
    assert.equal(turn.next(v).kind,'end')
    assert.equal(calls.length,1)
  }
})
test('trap can cast one checked ward using a unit without direct fire',()=>{
  const {v,M,bow,start,events,lord}=mock('trap')
  bow.x=3
  M.skillPreview=(s,id,skill,t)=>id===bow.id&&t===lord.id&&skill==='ward'?{}:null
  const turn=start(v)
  assert.deepEqual(turn.next(v),{kind:'skill',id:bow.id,skill:'ward',target:lord.id})
  assert.equal(turn.next(v).kind,'end')
  assert.equal(events.length,2)
})
test('no preliminary order from incumbent and at most four replacements before handoff',()=>{
  const {v,unit,one,start,events,calls}=mock()
  one.hp=80
  for(const [id,x,y] of [[6,5,3],[7,6,4],[8,6,2],[9,5,4]])
    v.units.push({...unit(id,'archer',0,x),y})
  const turn=start(v)
  for(let i=0;i<4;i++){
    const a=turn.next(v)
    assert.equal(a.kind,'attack')
    const u=v.units.find(t=>t.id===a.id)
    assert.equal(u.acted,false)
    u.acted=true
  }
  assert.equal(calls.length,0)
  assert.equal(turn.next(v).kind,'end')
  assert.equal(calls.length,1)
  assert.equal(events.length,5)
})
test('an eligible chief shot that would need the friendly leader hands off untouched',()=>{
  const {v,two,start,events,records,calls}=mock('trap')
  two.type='leader';two.x=1
  const a=start(v).next()
  assert.deepEqual(a,{kind:'end'})
  assert.deepEqual(events.map(t=>t.stage),['old'])
  assert.equal(records.length,0)
  assert.equal(calls.length,1)
})
test('shield plans preserve direct fire and release the turn when the threat count drops',()=>{
  const {v,one,two,M,start,events}=mock('trap')
  M.skillPreview=()=>({})
  const turn=start(v)
  const a=turn.next()
  assert.equal(a.kind,'attack')
  assert.equal(a.target,one.id)
  two.x=12
  assert.equal(turn.next(v).kind,'end')
  assert.deepEqual(events.map(t=>t.stage),['sentry-counter','old'])
})
