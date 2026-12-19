import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {measure} from '../scripts/mistvale-evolution-race-view.mjs'

const M=runtime()
const portable=runInNewContext('('+measure.toString()+')')
const unit=(type,x,y,side=0,hp=26)=>({type,x,y,side,hp,mp:5,branch:0})
const scene=(tiles,...units)=>({phase:'playing',side:0,round:3,
  map:{tiles,w:tiles[0].length,h:tiles.length},gold:[15,0],units})
const visible=(s,t)=>!s.fog||s.fog[0][t.y*s.map.w+t.x]==='0'
const denied=()=>assert.fail('Unexpected private data, unobserved terrain or simulated actions')
const engine={...M,mapOf:s=>s.map,explored:visible,
  v4Visible:s=>({...s,units:s.units.filter(t=>!t.side||visible(s,t))}),
  moves:denied,act:denied,preview:denied,heroOffers:denied,terrainInfo:denied}
const rows=Array(5).fill('.....')
const keys=Object.keys(measure(engine,scene(rows)))
function check(m,s){
  const x=measure(m,s)
  assert.deepEqual(Object.keys(x),keys)
  assert.equal(keys.length,91)
  assert.ok(Object.values(x).every(Number.isFinite))
  assert.ok(Math.abs(x.score)<1)
  assert.deepEqual(structuredClone(portable(m,s)),x)
  return x
}

test('leader threat separates immediate fire, support on the right ray and movement risk',()=>{
  const lord=unit('leader',2,0,0,13),enemy=unit('archer',2,3,1)
  const straight=check(engine,scene(rows,lord,enemy,unit('infantry',2,1)))
  const aside=check(engine,scene(rows,lord,enemy,unit('infantry',1,0)))
  assert.equal(straight.lordGuards,aside.lordGuards)
  assert.equal(straight.lordShots,1)
  assert.equal(straight.screenLines,1)
  assert.equal(aside.screenLines,0)
  assert.ok(straight.lordDamage<aside.lordDamage)
  assert.equal(straight.lordLethal,0)
  assert.equal(aside.lordLethal,1)
  assert.ok(straight.score>aside.score)
  const blocked=check(engine,scene(['.....','..m..',...rows.slice(2)],lord,enemy))
  assert.equal(blocked.lordDamage,0)
  assert.equal(blocked.lordShots,0)
  assert.ok(blocked.lordReachRisk>0)
  const weak=check(engine,scene(rows,{...lord,hp:8},enemy,unit('infantry',2,1)))
  assert.ok(weak.lordHealth<straight.lordHealth&&weak.lordReachRisk>straight.lordReachRisk)
  assert.equal(weak.lordLethal,1)
  assert.ok(weak.score<straight.score)
})

test('unseen forces, private stores, hidden cells, seeds and identities are not inputs',()=>{
  const enemy=unit('archer',2,3,1),unknown=unit('leader',0,1,2)
  const s=scene([...rows],unit('leader',2,0),enemy,unknown)
  s.gold=[8,0,0]
  s.fog=['0000010100'+'0'.repeat(15)]
  for(const key of ['rng','seed','config','seat','nextId'])Object.defineProperty(s,key,{get:denied})
  for(const k of [1,2])Object.defineProperty(s.gold,k,{get:denied})
  for(const u of s.units)Object.defineProperty(u,'id',{get:denied})
  Object.defineProperty(unknown,'hp',{get:denied})
  const mask=[...s.map.tiles[1]]
  for(const col of [0,2])Object.defineProperty(mask,col,{get:denied})
  s.map.tiles[1]=mask
  const x=check(engine,s)
  assert.equal(x.exploredShare,23/25)
  assert.equal(x.foes,1)
  assert.equal(x.visibleSides,1)
  assert.equal(x.visibleLords,0)
  assert.equal(x.lordShots,0)
  s.map.tiles[1]='w....'
  assert.deepEqual(check(engine,s),x)
  s.fog=['0000010000'+'0'.repeat(15)]
  assert.equal(check(engine,s).lordShots,1)
})

test('river crossing and visible FFA strength respond to different evidence',()=>{
  const tiles=['wwwwwww','...b...','wwwwwww']
  const us=unit('infantry',2,1),them=unit('archer',5,1,1)
  const lane=check(engine,scene(tiles,us,them))
  assert.ok(lane.bridgeLead>0)
  assert.equal(lane.landContact,1/4)
  const shut=check(engine,scene(['wwwwwww','...m...','wwwwwww'],us,them))
  assert.equal(shut.landContact,0)
  const another=unit('archer',4,1,2)
  const s=scene(tiles,us,them,another)
  s.gold.push(0)
  const split=check(engine,s)
  another.side=1
  const combined=check(engine,s)
  assert.equal(split.foePower,combined.foePower)
  assert.ok(split.strongestPower<combined.strongestPower)
  assert.ok(split.powerLead>combined.powerLead)
  assert.equal(split.visibleSides,2)
  assert.equal(combined.visibleSides,1)
  const empty=check(engine,scene(rows))
  assert.equal(empty.lordHp,0)
  assert.equal(empty.lordLethal,0)
})

test('real fogged, partial and open FFA starts are unchanged by portable measurement',t=>{
  t.after(installKnownForts(M))
  for(const [players,fog] of [[2,'all'],[3,'partial'],[4,'off']]){
    const g=open({seed:135,size:3,races:[0,1,2,3].slice(0,players),fog,mode:'city',
      project:'trade',buildings:4,townLimits:{actions:1}})
    try{
      const s=g.view(),snapshot=g.snapshot(),copy=structuredClone(s)
      const x=check(M,s)
      assert.deepEqual(copy,s)
      assert.deepEqual(snapshot,g.snapshot())
      assert.equal(x.players,players)
      assert.equal(x.income,M.income(M.v4Visible(s),0))
      assert.equal(x.own,6)
      assert.equal(x.actionsLeft,1)
      assert.equal(x.lordHealth,1)
      assert.equal(x.buildingGap,4)
      assert.equal(x.projectGap,3)
      assert.equal(x.recruitCells,M.recruitCells(s).filter(p=>M.explored(s,p)).length)
      if(fog==='all'){
        assert.equal(x.foes,0)
        assert.equal(x.powerLead,0)
        const wrapped=Object.create(M),token=new Proxy({},{get:denied}),v=M.v4Visible(s)
        wrapped.v4Visible=live=>{assert.equal(live,token);return v}
        assert.deepEqual(check(wrapped,token),x)
      }
      if(fog==='off')assert.equal(x.visibleSides,players-1)
    }finally{g.dispose()}
  }
})

function replay(t,i,offset){
  const file=join(root,'training/mistvale/evolution/river/stage-000007/search/'+i+'.json.gz')
  if(!existsSync(file))return t.skip('Missing River training archive')
  const {row}=packed(file)
  const g=open(row.config)
  t.after(installKnownForts(M))
  t.after(()=>g.dispose())
  for(let j=0;j<offset;j++){
    const [actor,r,a]=row.trace[j]
    assert.equal(g.side,actor)
    assert.equal(g.s.round,r)
    g.act(a)
  }
  assert.equal(g.side,row.seat)
  return {g,a:row.trace[offset][2]}
}

test('training 7-4 nearby firing positions trade one target for less exposure',t=>{
  const point=replay(t,4,568)
  if(!point)return
  const {g,a}=point,snapshot=g.snapshot()
  function move(y){
    g.restore(snapshot)
    g.act({...a,y})
    return check(M,g.view())
  }
  const road=move(18),grass=move(20)
  assert.equal(grass.shots,road.shots-1)
  assert.ok(grass.exposed<road.exposed)
  assert.ok(grass.hostileDamage<road.hostileDamage)
  assert.ok(grass.ownCover>road.ownCover&&grass.ownGround>road.ownGround)
  assert.ok(grass.score>road.score)
  const s=g.view()
  for(let j=0;j<15;j++)measure(M,s)
  const start=performance.now()
  for(let j=0;j<100;j++)measure(M,s)
  t.diagnostic('100 warmed observations, '+s.units.length+' units, '+((performance.now()-start)/100).toFixed(3)+' ms/observation')
})

test('training 7-18 equal gold receipts leave different building options',t=>{
  const point=replay(t,18,347)
  if(!point)return
  const {g}=point,snapshot=g.snapshot()
  function sell(type){
    g.restore(snapshot)
    g.act({kind:'economy',op:'sell',type,amount:1})
    const s=g.view(),x=check(M,s)
    assert.equal(x.marketReady,+!!M.economy.quote(s,{kind:'economy',op:'upgrade',type:'market',index:8,branch:2}))
    return x
  }
  const gem=sell('gem'),crystal=sell('crystal')
  assert.equal(gem.gold,crystal.gold)
  assert.equal(gem.income,crystal.income)
  assert.equal(gem.marketReady,0)
  assert.equal(crystal.marketReady,1)
  assert.ok(crystal.upgrades>gem.upgrades)
})
