import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {space} from '../scripts/mistvale-evolution-observe-space.mjs'

const unit=(type,x,y,side=0)=>({type,x,y,side,hp:25,mp:4,branch:0})
const denied=()=>assert.fail('Read private or unobserved data')
const visible=(s,u)=>!s.fog||s.fog[0][u.y*s.map.w+u.x]==='0'
const engine={...M,mapOf:s=>s.map,explored:visible,
  v4Visible:s=>({map:s.map,units:s.units.filter(u=>!u.side||visible(s,u)),fog:s.fog}),
  moves:denied,act:denied,preview:denied,terrainInfo:denied}
const scene=(tiles,...units)=>({map:{tiles,w:tiles[0].length,h:tiles.length},units})

test('The visible land graph scores the side nearer a pass, even before a bridge is occupied',()=>{
  const rows=['wwwwwww','..b.h..','wwwwwww']
  const left=unit('infantry',1,1),right=unit('infantry',5,1,1)
  const a=space(engine,scene(rows,left,right))
  const b=space(engine,scene(rows,{...left,side:1},{...right,side:0}))
  assert.ok(a.passDensity>0&&a.bridgeLead>0&&a.ridgeLead<0)
  assert.equal(a.landContact,1/5)
  assert.equal(a.bridgeLead,-b.bridgeLead)
  assert.equal(a.ridgeLead,-b.ridgeLead)
  assert.equal(a.bridgeAccess,.5)
  const early=space(engine,scene(rows,left))
  assert.equal(early.bridgeAccess,a.bridgeAccess)
  assert.equal(early.bridgeLead,0)
  assert.equal(early.directContact,0)
  const blocked=space(engine,scene(['wwwwwww','..bwh..','wwwwwww'],left,right))
  assert.equal(blocked.directContact,a.directContact)
  assert.equal(blocked.landContact,0)
  assert.equal(blocked.bridgeLead,0)
  assert.equal(blocked.ridgeAccess,0)
  const hold=space(engine,scene(rows,unit('infantry',2,1),right))
  assert.equal(hold.ownPassGuard,1)
  assert.equal(hold.bridgeAccess,1)
})

test('No hidden terrain, layers, invisible troops, identities, seats or random streams are read',()=>{
  const archer=unit('archer',1,0),enemy=unit('archer',1,3,1)
  const hidden=unit('priest',0,1,2)
  Object.defineProperty(hidden,'hp',{get:denied})
  const s=scene(['.h.','...','...','...'],archer,enemy,hidden)
  for(const o of [archer,enemy,hidden])Object.defineProperty(o,'id',{get:denied})
  for(const k of ['seat','seed','rng','config'])Object.defineProperty(s,k,{get:denied})
  s.fog=['000110000000']
  const layer=s.map
  const row=['.','.','.']
  for(const x of [0,1])Object.defineProperty(row,x,{get:denied})
  layer.tiles[1]=row
  const layers=[layer]
  Object.defineProperty(layers,1,{get:denied})
  s.map={w:layer.w,layers,realms:[0]}
  const a=space(engine,s)
  assert.equal(a.exploredShare,10/12)
  assert.equal(a.shotOptions,0)
  assert.equal(a.readyFire,0)
  layer.tiles[1]='w..'
  assert.deepEqual(space(engine,s),a)
  s.fog=['000100000000']
  const clear=space(engine,s)
  assert.equal(clear.shotOptions,1)
  assert.ok(clear.readyFire>0)
  archer.acted=true
  assert.equal(space(engine,s).readyFire,0)
})

test('Screening depends on the firing ray, and empty or separated forces always give finite values',()=>{
  const rows=Array(5).fill('.....')
  const lord=unit('leader',2,0),enemy=unit('archer',2,3,1)
  const held=space(engine,scene(rows,lord,enemy,unit('infantry',2,1)))
  const aside=space(engine,scene(rows,lord,enemy,unit('infantry',1,0)))
  assert.equal(held.lordGuards,1)
  assert.equal(aside.lordGuards,1)
  assert.equal(held.screenLines,1)
  assert.equal(aside.screenLines,0)
  for(const units of [[],[lord],[enemy],[lord,enemy]]){
    const x=space(engine,scene(rows,...units))
    assert.equal(Object.keys(x).length,40)
    assert.ok(Object.values(x).every(Number.isFinite))
  }
})

test('Portable source gives identical values on an unmodified real fogged board',t=>{
  const g=open({seed:135,size:3,races:[0,2],fog:'all',mode:'war'})
  t.after(()=>g.dispose())
  const v=g.view(),copy=structuredClone(v),snapshot=g.snapshot()
  const run=runInNewContext('('+space.toString()+')')
  const a=space(M,v)
  assert.deepEqual(structuredClone(run(M,v)),a)
  assert.deepEqual(copy,v)
  assert.deepEqual(g.snapshot(),snapshot)
  assert.ok(a.exploredShare>0&&a.exploredShare<1)
  assert.ok(Object.values(a).every(Number.isFinite))
})

test('The archived falcon can trade coverage of a second target for favorable terrain and less exposure',t=>{
  const path=join(root,'training/mistvale/evolution/river/stage-000007/search/4.json.gz')
  if(!existsSync(path))return t.skip('No training archive')
  const {row}=packed(path)
  assert.equal(row.root.hash,'04332128ced9e3e49881fb7e0d1da365eea603b47e41d84c552c8dffe4d979dc')
  const g=open(row.config)
  t.after(()=>g.dispose())
  for(const [,,a] of row.trace.slice(0,568))g.act(a)
  const before=g.snapshot(),[seat,turn,a]=row.trace[568],attack=row.trace[569][2]
  assert.equal(g.side,seat)
  assert.equal(g.s.round,turn)
  assert.deepEqual(a,{kind:'move',id:60,x:13,y:18,z:0})
  function inspect(y){
    g.restore(before)
    const v=g.view(),cell=M.moves(v,a.id,true).find(p=>p.x===a.x&&p.y===y)
    assert.ok(cell.path.every(p=>M.explored(v,p)))
    g.act({...a,y})
    const live=g.view(),x=space(M,live),odds=M.v1311Exchange(M.v4Visible(live),attack)
    return {x,odds}
  }
  const road=inspect(18),grass=inspect(20)
  assert.ok(grass.odds.dealt>road.odds.dealt)
  for(const k of ['ownGround','readyFire','firingGround'])assert.ok(grass.x[k]>road.x[k],k)
  for(const k of ['shotOptions','exposedShare','approachRisk'])assert.ok(grass.x[k]<road.x[k],k)
})
