import {test} from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v136-forks.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {plane,channels,adjacency} from '../scripts/mistvale-evolution-inlet-hex-plane.mjs'

const at=(p,i,key)=>p.values[i*p.c+channels.indexOf(key)]
const leader={id:1,type:'leader',branch:0,side:0,x:0,y:0,hp:48,mp:5}
const unit=(id,type,x,y)=>({...leader,id,type,x,y,side:1,hp:25,mp:2})
function frame(rows,units=[leader]){
  const map={w:rows[0].length,h:rows.length,tiles:rows.map(row=>new Proxy([...row],{
    get(a,key){
      if(a[key]==='?')throw Error('hidden tile')
      return a[key]
    }
  })),get spawns(){throw Error('initial spawns')}}
  const api={mapOf:()=>map,neighbors:M.neighbors,villageKey:M.villageKey,
    explored:(_,p)=>rows[p.y][p.x]!=='?',stats:M.stats,formation:M.formation,
    skillEffects:M.skillEffects,favoredTime:()=>false,
    terrainInfo(_,x,y,u){
      assert.equal(u,undefined)
      const code=map.tiles[y][x]
      return {cost:code==='m'?Infinity:'fh'.includes(code)?2:1,defense:code==='f'?50:30}
    },
    evasion(s,u){
      if(map.tiles[u.y][u.x]==='w')for(const p of M.neighbors(u.x,u.y))void map.tiles[p.y]?.[p.x]
      return 20
    }}
  const v={side:0,round:3,units,fog:true,
    get seed(){throw Error('seed')},get config(){throw Error('config')},
    get rng(){throw Error('rng')},get bag(){throw Error('bag')},get gold(){throw Error('gold')}}
  return {run:()=>plane(api,v),map,v,api}
}
test('clockwise hex adjacency agrees with every engine offset, including degenerate edges',()=>{
  for(const [w,h] of [[1,1],[1,5],[4,1],[7,5]]){
    const a=adjacency(w,h)
    assert.ok(a instanceof Int32Array)
    assert.equal(a.length,w*h*6)
    for(let i=0;i<w*h;i++){
      const expected=M.neighbors(i%w,Math.floor(i/w)).map(({x,y})=>x<0||x>=w||y<0||y>=h?-1:y*w+x)
      assert.deepEqual([...a.subarray(i*6,i*6+6)],expected)
      expected.forEach((q,k)=>{if(q>=0)assert.equal(a[q*6+(k+3)%6],i)})
    }
  }
  assert.throws(()=>adjacency(0,1),RangeError)
})
test('unknown terrain, fogged auras, ownership and deposits stay unread, even next to a water unit',()=>{
  const hidden={x:2,y:0,get hp(){throw Error('unseen unit')},get side(){throw Error('hidden aura')}}
  const {run,map,v}=frame(['.w?'],[leader,unit(2,'rider',1,0),hidden])
  map.economy={plots:[hidden],sources:[hidden]}
  map.loot=[hidden]
  v.eco={forts:{get '0:2,0'(){throw Error('hidden fort')}},
    get sites(){throw Error('hidden site')},get owners(){throw Error('hidden source')}}
  const p=run()
  assert.equal(at(p,1,'water'),.25)
  assert.equal(at(p,1,'evade'),0)
  assert.ok(p.values.subarray(2*p.c).every(x=>x===0))
  v.units.pop()
  assert.deepEqual(p,run())
})
test('land, water depth, supplies and ownership coexist on one ground plane',()=>{
  const {run,v,map}=frame(['.wwwwrbfm','.wwwwhvkc','.wwww....'])
  v.villages={'6,1':1}
  v.eco={forts:{'0:7,1':{side:0,level:3}},owners:[1],sites:[{side:0}]}
  map.economy={plots:[{x:5,y:2}],sources:[{x:6,y:2}]}
  map.loot=[{x:7,y:2}]
  map.treasure={x:8,y:2}
  const p=run()
  assert.equal(p.anchor,0)
  assert.deepEqual([at(p,1,'water'),at(p,11,'water'),at(p,11,'pass')],[.5,1,0])
  for(const [i,k] of [[5,'road'],[6,'bridge'],[7,'forest'],[14,'hill'],[15,'village'],[16,'keep'],[17,'castle']]){
    assert.equal(at(p,i,k),1)
  }
  assert.deepEqual([at(p,5,'pass'),at(p,7,'pass'),at(p,8,'pass')],[1,.5,0])
  assert.deepEqual([at(p,15,'owner'),at(p,16,'fort'),at(p,23,'owner'),at(p,24,'owner')],[-1,1,1,-1])
  assert.deepEqual([23,24,25,26].map(i=>at(p,i,'supply')),[.25,.5,.75,1])
  v.taken=[0];v.opened=true
  const next=run()
  assert.deepEqual([25,26].map(i=>at(next,i,'supply')),[0,0])
})
test('roles and effective statuses respond to projection and expiry without cancelling the two channels',()=>{
  const a=unit(2,'mage',1,0),b=unit(3,'infantry',2,0),d=unit(4,'priest',3,0)
  const {run,v}=frame(['.....'],[leader,a,b,d])
  const from=run()
  assert.ok(at(from,1,'magic')>0&&at(from,1,'ranged')===1&&at(from,2,'front')===1&&at(from,3,'heal')>0)
  a.effects=[{skill:'rally',until:5},{skill:'weaken',until:4}]
  const both=run()
  assert.ok(at(both,1,'buff')>at(from,1,'buff')&&at(both,1,'debuff')>at(from,1,'debuff'))
  assert.equal(at(both,1,'magic'),at(from,1,'magic'))
  v.round=5
  assert.ok(at(run(),1,'magic')>at(from,1,'magic'))
  v.round=6
  assert.deepEqual(run(),from)
  Object.assign(a,{hp:4,acted:true,x:4})
  const to=run()
  assert.ok(at(to,4,'health')<at(from,1,'health')&&at(to,4,'ready')===0)
  assert.deepEqual([at(to,1,'side'),at(to,4,'side')],[0,-1])
  v.units=[{...leader,hp:0},a,b,d]
  assert.equal(run(),null)
  v.units=[{...leader,z:1},a,b,d]
  assert.equal(run(),null)
})
test('real protected FFA views produce bounded HWC arrays, preserving caller state',()=>{
  assert.equal(channels.length,32)
  assert.equal(new Set(channels).size,channels.length)
  for(const fog of ['off','all']){
    const g=open({seed:32109,sides:2,races:[0,1],fog}),mask=protectedView(M)
    try{
      const v=g.view()
      v.config.seed=0
      const saved=structuredClone(v)
      const run=mask.wrap(s=>({next:()=>plane(M,s)}))
      const p=run(v).next(v)
      assert.equal(p.c,channels.length)
      assert.ok(p.values instanceof Float32Array)
      assert.equal(p.values.length,p.w*p.h*p.c)
      assert.ok(p.values.every(x=>Number.isFinite(x)&&Math.abs(x)<=1))
      assert.equal(at(p,p.anchor,'lord'),1)
      assert.equal(at(p,p.anchor,'side'),1)
      let unknown=0
      for(let i=0;i<p.w*p.h;i++)if(!at(p,i,'known')){
        unknown++
        assert.ok(p.values.subarray(i*p.c,(i+1)*p.c).every(x=>x===0))
      }
      assert.equal(unknown>0,fog==='all')
      assert.deepEqual(p,run(v).next(v))
      assert.deepEqual(saved,v)
    }finally{mask.close();g.dispose()}
  }
})
