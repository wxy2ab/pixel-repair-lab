import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v131-runtime.mjs'
await import('../games/mistvale/v132-routes.js')

function fixtureMaps(t){
  // Movement calls the map accessor for each edge. Avoid retaining a mock
  // history with references to every projection of the second activation.
  const prior=M.scenarioMap
  M.scenarioMap=s=>s.board
  t.after(()=>{M.scenarioMap=prior})
}
function board(t,tiles,type='infantry'){
  fixtureMaps(t)
  return fixture(tiles,type)
}
function fixture(tiles,type='infantry'){
  const w=tiles[0].length,h=tiles.length,y=h>>1
  return {board:{w,h,tiles,layers:[{w,h,tiles}],rules:{victory:'leaders'}},units:[
    {id:1,side:0,type:'leader',hp:48,x:w-1,y,z:0},
    {id:2,side:1,type,hp:34,x:0,y,z:0,mp:0,acted:true}
  ],villages:{},round:2,side:0,phase:'playing'}
}
const steps=(s,opts)=>M.v132Routes(M.v4Visible(s),opts).routes[0].steps

test('A single bridge concentrates approaches, two exits disperse them and open land has no central choke',t=>{
  const wall='....m....',bridge='....b....'
  const s=board(t,[wall,wall,bridge,wall,wall])
  const one=steps(s,{maxSteps:4}).find(p=>p.x===4)
  assert.equal(one.y,2)
  assert.ok(one.choke>0)
  const forks=steps(fixture([wall,bridge,wall,bridge,wall]),{maxSteps:4}).filter(p=>p.x===4)
  assert.deepEqual(forks.map(p=>p.y).sort(),[1,3])
  assert.ok(forks.every(p=>p.choke>0&&p.choke<one.choke))
  assert.equal(forks[0].weight,forks[1].weight)
  const open=steps(fixture(Array(7).fill('.........')),{maxSteps:24})
  assert.equal(open.find(p=>p.x===4&&p.y===3)?.choke,0)
})

test('Crossings obey movement costs and rest restrictions, even with unused points at the first bank',t=>{
  const s=board(t,['....w....'])
  const route=steps(s,{maxSteps:15})
  assert.ok(route.every(p=>p.x!==4))
  const landing=route.find(p=>p.x===5)
  assert.equal(landing.turn,2)
  assert.equal(landing.cost,9)
  assert.equal(landing.prev.x,3)
  assert.ok(steps(s,{horizon:1}).every(p=>p.x<=3&&p.turn===1))
  const river=['.wwww....']
  assert.deepEqual(steps(fixture(river)).map(p=>p.x),[0])
  const flier=steps(fixture(river,'rider'))
  assert.ok(flier.some(p=>p.x>=5&&p.turn===1&&p.prev.x===0))
  assert.ok(flier.every(p=>p.x===0||p.x>=5))
  assert.ok(steps(fixture(river,'turtle')).some(p=>p.x===3&&p.turn===1))
})

test('Village captures, fort defenses, guards and visible blockers constrain the route',t=>{
  const s=board(t,['..v....h...'])
  assert.ok(steps(s,{horizon:1}).every(p=>p.x<=2))
  s.villages['2,0']=1
  assert.ok(steps(s,{horizon:1}).some(p=>p.x>2))
  s.villages['2,0']=0
  // Four points beyond the village. A defended hill costs two more,
  // so rounding its arrival up to the end of turn two must not admit it.
  s.eco={forts:{'0:7,0':{side:0,level:1}}}
  assert.ok(steps(s).every(p=>p.x<7))
  s.eco.forts={'0:1,0':{side:0,level:1}}
  s.units[1].hp=1
  assert.deepEqual(steps(s).map(p=>p.x),[0])
  const g=fixture(['...........'])
  g.units[1].guard={x:0,y:0,z:0}
  assert.ok(steps(g).every(p=>p.x<=3))
  g.units.push({...g.units[1],id:3,x:2})
  assert.ok(steps(g,{foes:[g.units[1]]}).every(p=>p.x<=1))
})

test('Uncharted sight lines, hidden contacts, terrain, cash and future rolls cannot affect a projection',t=>{
  const s=board(t,['....'],'archer')
  assert.deepEqual(steps(s).map(p=>p.x),[0])
  s.fog=['0010']
  s.gold=[12,46]
  s.rng=72
  s.units.push({id:3,side:2,hp:66,type:'hidden',x:2,y:0,z:0})
  const before=structuredClone(s)
  const original=M.v132Routes(M.v4Visible(s))
  assert.equal(original.routes.length,1)
  assert.equal(original.routes[0].steps[0].x,1)
  assert.deepEqual(s,before)
  const changed=fixture(['..m.'],'archer')
  changed.fog=s.fog
  changed.gold=[12,30000]
  changed.rng=90
  assert.deepEqual(M.v132Routes(M.v4Visible(changed)),original)
  assert.deepEqual(M.v132Routes(s),original)
})

test('Predicted locations are legal in the claimed turn under the real movement engine',t=>{
  fixtureMaps(t)
  let seed=127011
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const codes='..fww.v.hhmm..'
  let later=0
  for(let i=0;i<15;i++){
    const tiles=Array.from({length:9},()=>Array.from({length:15},()=>codes[Math.floor(random()*codes.length)]).join(''))
    tiles[4]='.'+tiles[4].slice(1,-1)+'.'
    const s=fixture(tiles,['infantry','rider','turtle','mage','archer'][i%5])
    const [goal,foe]=s.units,r=M.stats(foe)
    const legal=from=>M.moves({...s,side:1,units:[goal,{...foe,...from,mp:r.mp,acted:false}]},foe.id,true)
    const first=legal(foe),second=new Map()
    const moves=steps(s)
    assert.ok(moves.length>0&&moves.length<=6)
    assert.ok(Math.abs(moves.reduce((n,p)=>n+p.weight,0)-1)<1e-10)
    for(const p of moves){
      assert.ok(p.weight>0&&p.choke>=0&&p.choke<=1+1e-12)
      assert.ok(p.turn===1||p.turn===2)
      if(!p.cost){assert.equal(M.distance(foe,p),0);continue}
      assert.ok(M.canStand(s,p.prev,foe))
      if(first.some(q=>M.distance(q,p)===0))continue
      assert.equal(p.turn,2)
      assert.ok(first.some(q=>{
        if(!second.has(q))second.set(q,legal(q))
        return second.get(q).some(v=>M.distance(v,p)===0)
      }))
      later++
    }
  }
  assert.ok(later>0)
})
