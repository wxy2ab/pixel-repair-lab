import test from 'node:test'
import assert from 'node:assert/strict'
import {fields,formation} from '../scripts/mistvale-rl-zone.mjs'
import {resolve,scan,spec} from '../scripts/mistvale-rl-zone-data.mjs'
import {source,control,has} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {M as native} from '../scripts/mistvale-free-for-all.mjs'

const eq=assert.deepEqual
const pos=y=>({x:0,y})
const point=(id,y,side,type,attrs={})=>({id,...pos(y),side,type,hp:24,mp:2,...attrs})
const decode=row=>Object.fromEntries(fields.map((key,i)=>[key,row[i]]))
const part=(row,keys)=>keys.split(' ').map(key=>row[key])

function board(){
  const actor=point(10,0,0,'archer',{hero:{},gear:'cloak',order:'ward',hp:12,reach:3,damage:12})
  const hide=point(40,8,3,'archer',{reach:8,damage:500})
  const units=[actor,point(11,1,0,'leader'),point(12,2,0,'priest',{heal:7,acted:true}),
    point(13,4,0,'infantry'),point(21,5,1,'leader',{hp:10,reach:3,speed:1,damage:9}),
    point(22,6,1,'archer',{hp:18,reach:4,speed:0,damage:10}),
    point(31,7,2,'rider',{reach:1,speed:3,damage:12}),hide,
    point(41,9,3,'archer',{reach:1,speed:1}),point(50,10,1,'leader',{hp:0})]
  const v={units,fog:true,round:7,config:{sides:4,mode:'city',victory:'leaders'}}
  for(const key of ['seed','rng','winner','result'])Object.defineProperty(v.config,key,{
    get(){assert.fail('Nonpublic input '+key)}
  })
  const tiles=Array(11).fill('.')
  tiles[3]='v'
  tiles[10]='w'
  Object.defineProperty(tiles,8,{get(){assert.fail('Read unseen terrain')}})
  const M={
    distance:native.distance,canScreen:native.canScreen,formation:native.formation,
    explored:(_s,t)=>t.y!==8,
    mapOf:()=>({w:1,h:11,tiles}),
    terrainInfo(_s,x,y){
      assert.ok(y!==8&&y!==10,'Unexplored or depth-dependent tile')
      return {defense:y===3?50:30}
    },
    stats(t){
      assert.notEqual(t.id,hide.id)
      return {hp:24,mp:t.speed??4,reach:t.reach??1,heal:t.heal,
        attacks:[{damage:2,strikes:2},{damage:t.damage??5,strikes:1}]}
    },
    skillEffects:()=>({evade:8,list:[{power:6},{power:-3},{power:5},{power:-1}]}),
    combatProfile:(_s,_u,effects)=>({guard:4,physicalDefense:effects.evade+1,magicDefense:12})
  }
  return {M,v,actor,hide}
}

test('formation excludes invisible enemies and never probes unknown ground or water depth',()=>{
  const {M,v,actor,hide}=board()
  const project=formation(M,v,actor.id)
  const publicOnly=formation(M,{...v,units:v.units.filter(t=>t!==hide)},actor.id)
  for(const y of [3,8,10])eq(project(pos(y)),publicOnly(pos(y)))
  eq(part(decode(project(pos(8))),'unknown terrain village'),[1,0,0])
  eq(part(decode(project(pos(10))),'unknown terrain village'),[0,10,0])
  for(const p of [pos(-1),pos(11),{x:1,y:1},{x:0,y:3,z:1}])eq(project(p),null)
  for(const change of [{hp:0},{side:2},{acted:true},{guard:true},{z:1},{transport:{}},{gear:'phoenix'}]){
    eq(formation(M,{...v,units:[{...actor,...change}]},actor.id),null)
  }
  eq(formation(M,v,9999),null)
})

test('buffs, threat bands and attack axes use distinct nearby rival factions',()=>{
  const {M,v,actor}=board()
  eq(new Set(fields).size,fields.length)
  const x=decode(formation(M,v,actor.id)(pos(3)))
  eq(part(x,'hp ratio reach speed strength points hero gear'),[12,.5,3,4,12,2,1,1])
  eq(part(x,'boon bane guard evade physical magic ward charge'),[11,4,4,8,9,12,1,0])
  eq(part(x,'own visible players round fog city leaders'),[3,4,4,7,1,1,1])
  eq(part(x,'length terrain village lordGap adjacent screens support ready medic'),[3,50,1,2,2,1,3,2,7])
  // Two units on side 1 have a direct line. A third foe on side 2
  // needs movement. The visible side 3 unit cannot reach this cell.
  eq(part(x,'inside close minRange incoming hostile axes advance outranged'),[0,2,2,2,3,2,3,1])
  eq(part(x,'inPower wavePower shot commander cheap counter weak'),[19,31,2,1,1,2,.1])
  eq(part(x,'dangerRatio maybeRatio gap forward lordInRange front'),[1.5833,2.5833,-2,3,1,0])
  eq(part(x,'blocked cover alone'),[2,0,0])
  const wall={...actor,type:'infantry',order:'charge'}
  const shield=decode(formation(M,{...v,units:[wall,...v.units.slice(1)]},actor.id)(pos(3)))
  eq(part(shield,'line ward charge cover'),[1,0,1,2])
  // The same infantry beside the shooter but behind the prospective
  // landing cannot screen incoming attacks from greater y.
  const behind={...v,units:v.units.filter(t=>![12,13].includes(t.id)).concat(point(13,2,0,'infantry'))}
  eq(part(decode(formation(M,behind,actor.id)(pos(3))),'screens blocked'),[1,0])
})

const pending=until=>({until,y:[0,0,0,0,0,0]})
const strike=(id,target,damage,hp)=>({kind:'strike',id,target,damage,hp})
const attack={kind:'attack',id:1,target:2}
test('only ordinary duels settle direct and counter strikes, including misses and lethal counters',()=>{
  eq(spec.labels,['fire','kill','target','fall','dealt','taken'])
  const a=pending(18),b=pending(19),other=pending(20)
  const rows=new Map([[1,a],[2,b],[3,other]])
  const events=[strike(1,2,0,12),strike(2,1,3,4),strike(1,2,5,7),strike(2,1,4,0),
    strike(3,1,30,0),strike(1,3,18,0),{...strike(1,2,9,0),kind:'skill'}]
  resolve(rows,16,{...attack,kind:'skill',skill:'rally'},events)
  resolve(rows,16,{...attack,kind:'move'},events)
  eq([a,b,other],[pending(18),pending(19),pending(20)])
  resolve(rows,16,attack,events)
  eq(a.y,[1,0,0,1,5,7])
  eq(b.y,[0,1,1,0,7,5])
  eq(other,pending(20))
})

test('four-seat windows cross the round boundary and expire separately before the owner acts',()=>{
  // Seat 2 moved on round 3 (tick 14), seat 3 on tick 15.
  const a=pending(18),b=pending(19),rows=new Map([[1,a],[2,b]])
  resolve(rows,17,attack,[strike(1,2,0,20)])
  eq(a.y,[1,0,0,0,0,0])
  eq(b.y,[0,0,1,0,0,0])
  resolve(rows,18,attack,[strike(1,2,20,0)])
  eq(a.y,[1,0,0,0,0,0])
  eq(b.y,[0,0,1,1,0,20])
  resolve(rows,19,attack,[strike(2,1,15,0)])
  eq(b.y,[0,0,1,1,0,20])
})

test('SEARCH 54 assigns real multi-strike outcomes to the last move only',
  {skip:!has(54)&&'Local SEARCH control unavailable'},()=>{
    const src=source(54),{data}=control(src)
    eq(data.hash,'ce7d8c3b7402eb9ab0b001a59e33fae9147328705a3c66225498ad79dc2adb4b')
    const rt=runtime()
    try{
      const {n,repeat,rows}=scan(rt,src.m,data)
      eq([n,repeat,rows.length],[44,4,40])
      const last=new Map()
      for(const [i,[k,r,a]] of data.trace.entries())if(a.kind==='move')last.set([k,r,a.id].join('/'),i)
      eq(rows.map(t=>t.i),[...last.values()].sort((a,b)=>a-b))
      for(const {i,k,r,id,until,x} of rows){
        const [seat,round,a]=data.trace[i]
        eq([k,r,id,until],[seat,round,a.id,2*(round+1)+seat])
        assert.ok(x.length===fields.length&&x.every(Number.isFinite))
      }
      // The independent exchange archive records strikes at offsets
      // 187 + 192, 211 (both perspectives), and 229 + 234 respectively.
      eq(rows.filter(t=>t.y.some(Boolean)).map(t=>[t.i,t.id,...t.y]),[
        [181,3,1,0,0,1,43,37],[201,13,0,0,1,1,6,26],
        [210,8,1,1,0,0,26,6],[221,12,1,1,0,0,54,24]
      ])
    }finally{rt.close()}
  })
