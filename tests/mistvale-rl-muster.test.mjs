import assert from 'node:assert/strict'
import test from 'node:test'
import {musterSample,musterBias} from '../scripts/mistvale-rl-muster.mjs'
import {newTurn,random,record} from '../scripts/mistvale-rl-menu.mjs'
import {infer} from '../scripts/mistvale-rl-actor.mjs'

const end={kind:'end'}
const move=(id,x)=>({kind:'move',id,x,y:0,z:0})
const recruit=(type,x)=>({kind:'recruit',type,x,y:0,z:0})
const troop=(id,type,x,side=0)=>({id,type,x,y:0,z:0,hp:24,side})
const board=()=>({
  round:1,config:{mode:'war'},villages:{},
  units:[troop(1,'leader',5),troop(2,'infantry',4),troop(3,'infantry',6),
         troop(4,'infantry',7),troop(5,'leader',15,1)]
})
const tiles='.....k..........'
const M={
  mapOf:()=>({w:tiles.length,h:1,tiles:[tiles],spawns:[troop(1,'leader',5)]}),
  distance:(a,b)=>Math.abs(a.x-b.x),
  stats:u=>({hp:24,mp:2,attacks:[{reach:u.type==='archer'?3:1,damage:7,strikes:2}]}),
  explored:(v,p)=>p.x<10,twilightUnit:(v,u)=>u,
  ecoCount:()=>1,projectLevel:()=>1
}

test('slates cover different recruit types without replacing the fight or end commands',()=>{
  const options=[end,...Array.from({length:150},(_,i)=>move(2,i)),
    ...['rider','archer','priest','mage'].flatMap(t=>[recruit(t,1),recruit(t,2)]),
    {kind:'attack',id:3,target:5,attack:0}]
  const snapshot=structuredClone(options)
  const draw=musterSample(options,random(7),24)
  assert.deepEqual(draw,musterSample(options,random(7),24))
  assert.equal(draw[0],end)
  assert.ok(draw.includes(options.at(-1)))
  assert.equal(new Set(draw.filter(a=>a.kind==='recruit').map(a=>a.type)).size,4)
  assert.equal(new Set(draw).size,24)
  assert.ok(draw.every(a=>options.includes(a)))
  assert.deepEqual(snapshot,options)
  assert.throws(()=>musterSample(options,random(8),1))
})

test('a lord standing on the keep can muster, avoid unnecessary exits and retreat under fire',()=>{
  const v=board(),turn=newTurn(v)
  const offers=[end,move(1,9),recruit('infantry',4),recruit('archer',4),{kind:'learn',id:1}]
  const prior=musterBias(M,v,turn,offers)
  assert.ok(prior.every(Number.isFinite))
  assert.ok(prior[3]>prior[2]&&prior[2]>prior[4]&&prior[2]>prior[0])
  assert.ok(prior[1]<prior[0])
  const quiet=musterBias(M,v,turn,[end,move(1,2)])
  assert.ok(quiet[0]>quiet[1])
  v.units.at(-1).x=6
  const escape=musterBias(M,v,turn,[end,move(1,2)])
  assert.ok(escape[1]>escape[0])
  v.units.at(-1).x=15
  v.units[0].x=8
  const back=musterBias(M,v,turn,[end,move(1,5),move(1,11)])
  assert.ok(back[1]>back[2])
})

test('opening movement tapers, while reachable attacks and a new turn restore activity',()=>{
  const v=board(),turn=newTurn(v)
  const slate=[end,move(2,9),move(3,9)]
  const initial=musterBias(M,v,turn,slate)
  assert.ok(initial[2]>initial[0])
  record(turn,move(2,8))
  const spent=musterBias(M,v,turn,slate)
  assert.ok(spent[0]>spent[2]&&spent[2]>spent[1])
  assert.deepEqual(musterBias(M,v,newTurn(v),slate),initial)
  v.units.at(-1).x=10
  const close=musterBias(M,v,turn,slate)
  assert.ok(close[2]>close[0])
  v.units.at(-1).x=7
  const fight=musterBias(M,v,turn,[...slate,{kind:'attack',id:3,target:5,attack:0}])
  assert.ok(fight.at(-1)>Math.max(...fight.slice(0,-1)))
})

test('city work and military priorities remain stochastic with exact log probabilities',()=>{
  const v=board()
  v.config={mode:'city',project:'trade',buildings:3}
  const offers=[end,...['sell','upgrade','project'].map(op=>({kind:'economy',op,type:'trade'})),
    recruit('archer',4),{kind:'hireHero',hero:'sira'}]
  const bias=musterBias(M,v,newTurn(v),offers)
  assert.ok(bias[3]>bias[2]&&bias[2]>bias[1])
  const net={H:1,D:1,W:[0],R:[0],K:[0,0],F:[0],V:[0,0]}
  const input={state:[1],features:offers.map(()=>[0]),bias}
  const z=bias.reduce((s,b)=>s+Math.exp(b),0)
  let cdf=0
  for(const [index,b] of bias.entries()){
    const p=Math.exp(b)/z
    const y=infer(net,input,null,()=>cdf+p/2)
    assert.equal(y.chosen,index)
    assert.ok(Math.abs(y.logp-Math.log(p))<1e-10)
    cdf+=p
  }
  assert.ok(Math.abs(cdf-1)<1e-12)
})

test('fog hides distant enemies and terrain from both the movement and safety estimates',()=>{
  const v=board(),turn=newTurn(v)
  v.fog=true
  Object.defineProperty(v.config,'seed',{get(){throw Error('Seed')}})
  Object.defineProperty(v,'rng',{get(){throw Error('RNG')}})
  const opaque={...M,mapOf:()=>({w:tiles.length,h:1,tiles:[new Proxy({},{
    get(_,x){if(+x>=10)throw Error('Unseen terrain');return tiles[x]}
  })]}),stats:u=>{
    assert.equal(u.side,0)
    return M.stats(u)
  }}
  const options=[end,move(1,10),move(2,12),recruit('archer',4)]
  const bias=musterBias(opaque,v,turn,options)
  v.units.pop()
  assert.deepEqual(musterBias(opaque,v,turn,options),bias)
})
