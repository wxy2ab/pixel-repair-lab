import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {board,allocate,combine} from '../scripts/mistvale-evolution-vigil-cycle-model.mjs'
import {cycle,shelter,tonic} from '../scripts/mistvale-evolution-vigil-cycle.mjs'
import {windows} from '../scripts/mistvale-evolution-vigil-cycle-audit.mjs'

const actor=(side,level,...lines)=>({side,level,lines})
const shot=(power,legs=1,repeat=power)=>({power,legs,repeat})

test('budget chooses between covering distance and spending a second attack on the same hex',()=>{
  const a=actor(1,4,shot(15,1),shot(29,2))
  assert.equal(allocate([a],0,0).total,15)
  assert.equal(allocate([a],1,0).total,29)
  assert.equal(allocate([a],1,1).total,30)
  assert.equal(allocate([a],2,1).total,58)
  assert.equal(allocate([a],1,1,1).total,58)
  assert.equal(allocate([a],1,1,1).refills,1)
})
test('the same side shares additional action costs and rival sides can add independent replies',()=>{
  const a=actor(1,0,shot(10)),b=actor(1,0,shot(15))
  const together=combine([a,b])
  assert.equal(together.normal,25)
  assert.equal(together.peak,40)
  assert.equal(together.extra,1)
  const rivals=combine([a,{...b,side:2}])
  assert.equal(rivals.sides,2)
  assert.equal(rivals.extra,2)
  assert.equal(rivals.peak,50)
})
test('a one-use spell and a stationary attack do not invent SP or extra travel',()=>{
  const caster=actor(1,4,{...shot(15,0),magic:15,repeatMagic:15,limit:0})
  assert.equal(combine([caster]).peak,15)
  assert.equal(combine([caster]).magic,15)
  assert.equal(combine([caster]).refills,0)
  assert.equal(combine([actor(1,0,shot(22,3))]).peak,0)
})

function sample(){
  const M0=runtime(),p=(x,y)=>({x,y,z:0})
  const lord={...p(0,0),id:1,type:'leader',side:0,hp:50,mp:2}
  const foe={...p(0,4),id:3,type:'archer',side:1,hp:25,mp:0}
  const live={side:0,seat:2,round:8,phase:'playing',fog:false,units:[lord,foe],
    commands:[{points:3,used:false}],get rng(){throw Error('private randomness')},
    get bag(){throw Error('not needed for threats')}}
  const map={rules:{victory:'leaders'},layers:[{w:5,h:5,tiles:['.....','.....','.....','.....','.....']}]}
  const M={distance:M0.distance,neighbors:M0.neighbors,canScreen:M0.canScreen,recipients:M0.recipients,
    v4Visible:v=>({side:v.side,fog:v.fog,units:v.units.filter(t=>!v.fog||!t.side),commands:v.commands,round:v.round}),
    stats:u=>u.type==='leader'?{hp:50,mp:2}:{hp:25,mp:1,reach:2,attacks:[{reach:2,damage:16,strikes:2}]},
    abilities:()=>[],skillPoints:()=>0,evasion:()=>0,terrainInfo:()=>({cost:1}),sight:()=>true,
    mapOf:()=>map,explored:(s,p)=>p.y===0,formation:M0.formation,groundPower:()=>0,
    expected:a=>a?.damage??0,forecast:()=>({attacker:{damage:65}}),
    moves:()=>[{...p(1,0),cost:1,path:[p(1,0)]}]}
  return {M,lord,foe,live,map}
}
test('a spent enemy starts with refreshed MP, needs another refill, and a blocked route removes the threat',()=>{
  const {M,lord,live}=sample()
  let x=board(M,live).estimate(lord)
  assert.equal(x.normal,0)
  assert.equal(x.peak,65)
  assert.equal(x.refills,1)
  M.terrainInfo=(s,x,y)=>({cost:y===3?9:1})
  x=board(M,live).estimate(lord)
  assert.equal(x.peak,0)
})
test('a concealed enemy cannot change an observation or expose unseen terrain',()=>{
  const {M,lord,foe,live,map}=sample()
  live.fog=true
  Object.defineProperty(map.layers[0].tiles,4,{get(){throw Error('unseen')}})
  const first=board(M,live)
  foe.y=3
  const second=board(M,live)
  assert.equal(first.foes.length,0)
  assert.deepEqual(first.estimate(lord),second.estimate(lord))
  assert.equal(first.conceal(lord),second.conceal(lord))
})
test('a shift is legal only with available movement, explored route and enough reduction',()=>{
  const {M,lord,live}=sample(),f=board(M,live)
  const x=f.estimate(lord)
  f.estimate=()=>({risk:0,peak:0})
  assert.equal(shelter(M,live,f,x).action.x,1)
  lord.acted=true
  assert.equal(shelter(M,live,f,x),undefined)
  lord.acted=false
  M.defensePreview=()=>true
  assert.equal(shelter(M,live,f,x),undefined)
})
test('spell and physical scenarios prefer different tonics, without stacking them',()=>{
  const f={lord:{id:1},s:{bag:{}}},M={usable:()=>true}
  assert.equal(tonic(M,f,{magic:15,peak:25}).action.item,'veilmist')
  assert.equal(tonic(M,f,{magic:8,peak:25}).action.item,'oakbalm')
  f.lord.tonic='veilmist'
  assert.equal(tonic(M,f,{magic:10,peak:10}),undefined)
})
test('orders are refreshed before the ordinary driver and differences precede the new reply',()=>{
  const {M,live,lord}=sample(),log=[]
  const standard=()=>v=>{
    assert.equal(v.commands[0].used,true)
    return {next:()=>({kind:'end'})}
  }
  const driver=cycle(M,{notify:e=>log.push(e)},6,standard)(live)
  assert.equal(driver.next(live).order,'ward')
  live.commands[0].used=true
  lord.order='ward'
  assert.ok(['end','move'].includes(driver.next(live).kind))
  assert.equal(log[0].opening,true)
  assert.equal(log[0].x.refills,1)
  live.round++
  assert.equal(driver.next(live),null)
})
test('replay groups distinct rivals and multiple commands until the next own opportunity',()=>{
  const h={clock:9,actor:1,lord:true,hp:50,hpAfter:22,channel:'physicalRanged'}
  const data={events:[{stage:'cycleShift',round:9,predicted:{risk:30},x:{risk:60}}]}
  const c=windows(data,{hits:[h,{...h,hp:22,hpAfter:0,actor:2,channel:'magic'}]})[0]
  assert.equal(c.parties,2)
  assert.equal(c.attacks,2)
  assert.equal(c.magic,1)
  assert.equal(c.lost,50)
  assert.equal(c.fatal,true)
  assert.equal(c.after.risk,30)
})
