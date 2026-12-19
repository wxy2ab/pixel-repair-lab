// Synthetic fixtures only. Never invoke run(), first(), a controller game
// or an archive reader. The loop's pure rotation and receipt checks can be
// exercised without a simulation or a live training directory.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {programs,waypoint,steer,relocate} from '../scripts/mistvale-evolution-inlet-lance-starling-relocate.mjs'
import {activate,contact,crown,options} from '../scripts/mistvale-evolution-inlet-lance-starling-contact.mjs'
import {create,play,queue,learn,replay} from '../scripts/mistvale-evolution-inlet-lance-starling-command.mjs'
import {rotate,evidence} from '../scripts/mistvale-evolution-inlet-lance-starling-loop.mjs'

const eq=assert.deepEqual
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const pt=(x,y)=>({x,y,z:0})
const unit=(id,type,side,x,y)=>({id,type,side,...pt(x,y),hp:30,mp:0,acted:false})
const identity=(M,ctx,base)=>base
function board(){
  const lord={...unit(1,'leader',0,1,1),mp:4}
  const menu=[],hidden=new Set()
  const v={phase:'playing',seat:2,side:0,round:4,fog:true,
    config:{sides:3,victory:'leaders',mode:'city',townLimits:{actions:2}},
    units:[lord],bag:{tailwind:2,elixir:1},commands:[{points:3,used:false}]}
  const map={w:16,h:10,spawns:[{...lord}],tiles:Array(10).fill('.'.repeat(16))}
  const M={
    distance:(u,t)=>Math.abs(u.x-t.x)+Math.abs(u.y-t.y),v4Visible:s=>s,
    formation:u=>u.type==='wall'?'armor':'back',
    stats:u=>({hp:40,mp:3,reach:2,attacks:[{reach:2,damage:3},{reach:2,damage:9}]}),
    mapOf:()=>map,explored:(s,p)=>!p.hidden&&!hidden.has(p.x+'/'+p.y),evasion:()=>10,
    routes:()=>[],moves:()=>menu
  }
  return {M,v,lord,menu,map,hidden}
}

test('opposite perimeter routes use the rectangular board and independent role variants',()=>{
  eq(waypoint(pt(1,1),16,10,1),pt(15,0))
  eq(waypoint(pt(1,1),16,10,-1),pt(0,9))
  eq(waypoint(pt(14,8),16,10,1),pt(0,9))
  eq(waypoint(pt(14,8),16,10,-1),pt(15,0))
  assert.throws(()=>waypoint(pt(0,0),16,10,0),/direction/)
  eq(new Set(programs.map(p=>p.name)).size,12)
  for(const turn of [1,-1])for(const rank of [0,1])for(const role of ['bow','fast'])
    eq(programs.filter(p=>p.turn===turn&&p.role===role&&p.rank===rank&&p.start===4).length,1)
})

test('steer rejects unsafe paths, special landings, depleted movement and visible attack range',()=>{
  const {M,v,lord,menu,map,hidden}=board()
  const east={...pt(4,1),path:[pt(2,1),pt(3,1),pt(4,1)],cost:3}
  const south={...pt(1,4),path:[pt(1,2),pt(1,3),pt(1,4)],cost:3}
  menu.push(east,south)
  eq(steer(M,v,programs[0]),{kind:'move',id:1,...pt(4,1)})
  eq(steer(M,v,programs[1]),{kind:'move',id:1,...pt(1,4)})
  menu.pop()
  hidden.add('2/1')
  eq(steer(M,v,programs[0]),undefined)
  hidden.clear()
  map.loot=[pt(4,1)]
  eq(steer(M,v,programs[0]),undefined)
  map.loot=[]
  lord.mp=2
  eq(steer(M,v,programs[0]),undefined)
  lord.mp=4
  v.units.push(unit(2,'bow',1,5,1))
  eq(steer(M,v,programs[0]),undefined)
  v.units[1].hidden=true
  assert.ok(steer(M,v,programs[0]))
})

test('relocation only inside the fog window and handoff uses the changed position exactly once',()=>{
  for(const change of [v=>v.round=3,v=>v.round=11,v=>v.side=1,v=>v.fog=false,
    v=>v.config.victory='eliminate',v=>v.config.sides=2,v=>v.units[0].acted=true]){
    const {v,M,menu}=board()
    menu.push({...pt(2,1),path:[pt(2,1)],cost:1})
    change(v)
    eq(steer(M,v,programs[0]),undefined)
  }
  const {v,M,menu}=board(),orders=[],starts=[]
  menu.push({...pt(3,1),path:[pt(2,1),pt(3,1)],cost:2})
  const start=relocate(programs[0])(M,{notify:e=>orders.push(e)},s=>{
    starts.push(s.units[0].x)
    return {next:()=>({kind:'end'})}
  })
  const turn=start(v),a=turn.next()
  eq(starts,[])
  eq(orders,[{stage:'perimeter',arm:'perimeter0',round:4,action:a}])
  const updated={...v,units:[{...v.units[0],x:a.x}]}
  eq(turn.next(updated),{kind:'end'})
  eq(starts,[3])
  eq(v.units[0].x,1)
})

test('contact distinguishes a visible third army from two units of one army and ignores hidden data',()=>{
  const {v,M}=board()
  const wall=unit(2,'wall',0,3,1),foe=unit(3,'leader',1,8,1),other=unit(4,'bow',2,6,1)
  const dark=unit(5,'leader',2,7,1)
  dark.hidden=true
  Object.defineProperty(dark,'x',{get(){throw Error('unexplored coordinate')}})
  Object.defineProperty(v.config,'seed',{get(){throw Error('private seed')}})
  v.units.push(wall,foe,other,dark,{...other,id:6,side:2,hp:0})
  eq(contact(M,v),{n:3,leaders:1,round:4,first:0,limit:1,city:1,visible:2,fronts:2,
    pressure:2,near:1,third:1,armor:1,guards:1,crew:1,lord:.75,ready:1,wind:3})
  other.side=1
  const t=contact(M,v)
  eq([t.fronts,t.pressure,t.third],[1,2,0])
  other.x=15;foe.x=14
  eq(contact(M,v),null)
  foe.x=8
  v.round=3
  eq(contact(M,v),null)
})

test('freeze only at the first eligible public contact, preserving opening state and validated route',()=>{
  const {M,v}=board(),seen=[],snapshots=[]
  v.units.push(unit(3,'bow',1,5,1))
  let builds=0
  const build=()=>{
    builds++
    let turns=0
    return s=>({next:()=>({kind:'end',turn:++turns})})
  }
  const policy={revision:7}
  const start=activate(build,{policy},(p,f)=>{
    eq(p,policy);seen.push(f.round);return 'base'
  })(M,{},null,t=>snapshots.push(t))
  for(const [j,round] of [1,4,5,6].entries()){
    v.round=round
    v.units[1].hidden=round===4
    eq(start(v).next().turn,j+1)
  }
  eq(builds,1)
  eq(seen,[5])
  eq(snapshots.map(t=>[t.stage,t.pick,t.f.round]),[['contact','base',5]])
  assert.throws(()=>activate(identity,{arm:'unknown'})(M,{},()=>{},()=>{})(v),/route/)
})

test('crown only boosts an eligible shooter and reprices each attack on the latest view',()=>{
  for(const boost of [true,false]){
    const {M,v}=board(),notes=[],orders=[]
    const bow=unit(2,'bow',0,3,1),chief=unit(3,'leader',1,5,1)
    v.fog=false
    v.units.push(bow,chief)
    Object.assign(M,{
      v7Context:s=>({chief:s.units[0],line:s.units.slice(0,2),range:new Map(s.units.map(u=>[u,M.stats(u)]))}),
      inReach:(s,u,t,r)=>M.distance(u,t)<=r,
      preview:(s,id,target,k)=>!s.invalid&&M.stats().attacks[k],
      forecast:(s,a,b,w)=>w,exchangeOdds:(u,t,w)=>({kill:0,dealt:w.damage,loss:0,taken:0}),
      commandTypes:{charge:{cost:3}},recipients:()=>boost?[bow]:[]
    })
    const start=crown(identity)(M,{notify:e=>orders.push(e)},()=>({next:()=>({kind:'end'})}),e=>notes.push(e))
    const turn=start(v)
    if(boost){
      eq(turn.next(v),{kind:'order',order:'charge',id:2})
      v.commands[0].used=true
    }
    eq(turn.next(v),{kind:'attack',id:2,target:3,attack:1})
    v.invalid=true
    eq(turn.next(v),{kind:'end'})
    eq(orders,notes)
    eq(orders.map(t=>t.why),boost?['boost','chief']:['chief'])
    assert.ok(orders.every(t=>t.stage==='starling'&&t.arm==='crown'))
  }
})

const frame={leaders:1,n:3,near:1,fronts:1,third:0,ready:1,guards:2,crew:10}
const result=(win,actions=10,rounds=20,losses=4,timeout=false)=>({win,actions,rounds,losses,timeout})
const complete=(a,b,c)=>({isolate:a,shield:b,crown:c})

test('a failed or missing contact cannot change either learner and incomplete counterfactuals fail closed',()=>{
  const state=create(),b=result(false)
  eq(play(state,null),'base')
  eq(queue(state,null,b),[])
  learn(state,null,b,{},undefined)
  eq(state,create())
  assert.throws(()=>learn(state,frame,b,{isolate:b,shield:b},'isolate'),/Incomplete/)
  assert.throws(()=>learn(state,frame,b,complete(b,b,b),'base'),/Incomplete/)
  eq(state,create())
})

test('learn distinguishes play swings from search improvements and keeps win status and rules separate',()=>{
  const model=create(),before=result(true),win=result(true,6,18,4),loss=result(false,99,40,3,true)
  const other={...frame,leaders:0}
  learn(model,frame,before,complete(before,loss,win),'crown')
  eq(play(model,frame),'base')
  eq(queue(model,frame,before)[0],'crown')
  eq(queue(model,frame,result(false)),options)
  eq(model.leaders.search['1/all'].shield.bill,6)
  eq(model.leaders.play.all.shield.lost,1)
  eq(model.leaders.play.all.shield.time,1)
  eq(model.leaders.search['1/all'].crown.hit,1)
  eq(model.leaders.play.all.crown.gain,0)
  const missed=result(false)
  learn(model,frame,missed,complete(missed,missed,win),'crown')
  eq(play(model,frame),'crown')
  eq(play(model,other),'base')
  eq(model.eliminate,create().eliminate)
  eq(model.leaders.maps,2)
})

test('three dry first choices trigger deterministic exploration, restored exactly from JSON',()=>{
  const state=create(),b=result(false)
  const trials=complete(b,b,result(true))
  for(let j=0;j<3;j++)learn(state,frame,b,trials,'shield')
  eq(state.leaders.dry,3)
  eq(queue(state,frame,b)[0],'isolate')
  const restored=JSON.parse(JSON.stringify(state))
  for(const model of [state,restored]){
    for(const expected of options){
      const order=queue(model,frame,b)
      eq(order[0],expected)
      eq(new Set(order),new Set(options))
      learn(model,frame,b,trials,order[0])
    }
    eq(model.leaders.dry,0)
    eq(model.leaders.explore,3)
    eq(queue(model,frame,b)[0],'crown')
  }
  eq(state,restored)
})

test('partial jobs consume the remaining budget without leaking outcomes, exact completion can improve twice',()=>{
  const b=result(false),first=result(true,8,15,2),better=result(true,12,13,2)
  eq(replay(b,complete(first,better,b),options),{cap:20,spent:20,
    path:[{a:'isolate',bill:8,done:true},{a:'shield',bill:12,done:true}],hits:['isolate','shield']})
  const partial={actions:13,get win(){throw Error('unpaid reward')}}
  eq(replay(b,complete(first,partial,b),options),{cap:20,spent:20,
    path:[{a:'isolate',bill:8,done:true},{a:'shield',bill:12,done:false}],hits:['isolate']})
  const tradeoff=result(true,12,12,3)
  eq(replay(b,complete(first,tradeoff,b),options).hits,['isolate'])
})

test('rotate physical seats independently by size, victory condition and quota regime',()=>{
  const counts={}
  const select=(players=3,victory='leaders',actions=1)=>rotate({players,config:{victory,townLimits:{actions}}},counts)
  eq(select(2),null);eq(counts,{})
  eq([select(),select(4),select(3,'eliminate'),select(3,'leaders',0)],[0,0,0,0])
  eq([select(3,'leaders',4),select(),select(),select(4)],[1,2,0,1])
  eq(counts,{'3/leaders/1':4,'4/leaders/1':2,'3/eliminate/1':1,'3/leaders/0':1})
})

function receipt(arm='shield',count=1){
  const prefix=[[0,1,{kind:'end'}],[1,1,{kind:'end'}],[0,4,{kind:'end'}]]
  const view={f:{round:4},off:prefix.length,prefix:digest(prefix)}
  const log=Array.from({length:count},(_,j)=>({stage:'command/starling',arm,round:4,
    action:{kind:'attack',id:10+j,attack:0,target:3},offset:view.off+j}))
  const trace=[...prefix,...log.map(e=>[1,e.round,e.action])]
  const y={...result(true),hash:'branch'},t={seat:1,off:prefix.length,b:result(false),y,link:'sealed'}
  const one={data:{hash:y.hash,trace},orders:[[],log,[]]}
  const read=()=>evidence({seats:[0,1,2]},one,t,view,arm)
  return {read,one,t,view,log}
}

test('contact evidence binds prefix, selected arm, physical seat, trace and first divergence',()=>{
  const sample=receipt()
  eq(sample.read(),{off:3,y:sample.t.y,link:'sealed',events:sample.log})
  for(const change of [
    t=>t.one.data.trace[1][1]++,t=>t.one.data.hash='bad',t=>t.t.seat=3,
    t=>t.log[0].arm='isolate',t=>t.log[0].action={kind:'end'},
    t=>t.t.off=1,t=>t.log[0].offset=2,t=>t.view.f.round=5,t=>t.log.pop()
  ]){
    const t=receipt()
    change(t)
    assert.throws(t.read)
  }
  const same=receipt('shield',0)
  same.t.off=null
  assert.throws(same.read)
  same.t.b=structuredClone(same.t.y)
  eq(same.read().events,[])
})

test('receipt event budgets apply per arm per turn, not to the whole game',()=>{
  for(const [arm,cap] of [['isolate',4],['shield',3],['crown',6]]){
    eq(receipt(arm,cap).read().events.length,cap)
    const t=receipt(arm,cap+1)
    assert.throws(t.read)
    t.log.at(-1).round=5
    t.one.data.trace.at(-1)[1]=5
    eq(t.read().events.length,cap+1)
  }
})
