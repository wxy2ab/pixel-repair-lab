import test from 'node:test'
import assert from 'node:assert/strict'
import {M,dir} from '../scripts/mistvale-v132-runtime.mjs'
import {rows,src,sha} from '../scripts/mistvale-parallel.mjs'
import {playFFA,createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'

function fixture(t){
  t.mock.method(M,'scenarioMap',s=>s.board)
  const w=11,h=7,tiles=Array.from({length:h},(_,i)=>i===3?'.....b.....':i===2?'.....mh....':'.....m.....')
  const s={board:{w,h,tiles,layers:[{w,h,tiles}],rules:{victory:'leaders'},limit:32},units:[
  {id:1,type:'leader',hp:45,x:10,y:3,z:0,side:0},
  {id:2,type:'infantry',hp:34,x:1,y:3,z:0,side:1},
  {id:3,type:'archer',hp:28,x:9,y:2,z:0,side:0,mp:5},
  {id:4,type:'archer',hp:28,x:9,y:4,z:0,side:0,mp:5},
  {id:5,type:'infantry',hp:34,x:8,y:5,z:0,side:0,mp:5}
  ],phase:'playing',round:10,side:0,villages:{},gold:[40,40]}
  return s
}
const projected=(s,x=5,y=3,turn=1)=>[{foe:s.units[1],goal:s.units[0],steps:[
  {x,y,z:0,turn,weight:1,choke:.6,prev:{x:4,y:3,z:0}}]}]

test('Bridge defense and a second archer can pay off before any immediate attack exists',t=>{
  const s=fixture(t)
  for(const u of s.units)if(u.type==='archer')u.mp=4
  const copy=structuredClone(s)
  const f=M.v132Field(s,{maxSteps:4}),base=f.score()
  assert.ok(!M.v13Search.lanes(s,s).length)
  const guard=f.score([{id:5,x:5,y:3}])
  assert.ok(guard.denial>0&&guard.value>base.value)
  const idle=M.v132Plan(s,{weight:0})
  assert.ok(idle.q<0)
  const team=M.v132Plan(s)
  assert.equal(team.pair,true)
  assert.ok(team.q>0&&team.immediate<0&&team.after.coordination>team.before.coordination)
  for(const a of team.moves)assert.ok(M.moves(s,a.id,true).some(p=>!M.distance(p,a)))
  assert.notEqual(M.distance(...team.moves),0)
  assert.deepEqual(s,copy)
})
test('No free payoff for empty cover, blocked shots, redundant shooters or moves outside the horizon',t=>{
  const s=fixture(t)
  s.units=s.units.slice(0,3)
  const position=[{id:3,x:6,y:2}],score=(x=5,y=3,turn=1)=>M.v132Field(s,{routes:projected(s,x,y,turn)}).score(position)
  const ready=score()
  assert.ok(ready.fire>0)
  assert.equal(score(4,1).fire,0)
  assert.ok(score(5,3,2).fire<ready.fire)
  const line=s.board.tiles[2]
  s.board.tiles[2]=line.replace('h','.')
  assert.ok(score().fire<ready.fire)
  s.board.tiles[2]=line
  s.units[1].hp=1
  const single=score().fire
  s.units.push({...s.units[2],id:12,x:7,y:3})
  assert.ok(Math.abs(single-score().fire)<1e-8)
  assert.equal(score().coordination,0)
  s.round=s.board.limit
  assert.equal(score().value,0)
  s.round=1
  s.units=s.units.filter(t=>!t.side)
  assert.equal(M.v132Potential(s).value,0)
})
test('Risk, timing, and route alternatives are priced once',t=>{
  const s=fixture(t),routes=projected(s)
  const shot=p=>M.v132Field(s,{routes}).score([{id:3,...p}])
  const a=shot({x:6,y:3}),b=shot({x:8,y:3})
  assert.ok(a.exposure>b.exposure)
  routes[0].steps=Array.from({length:4},()=>({...routes[0].steps[0],weight:.25}))
  assert.ok(Math.abs(a.value-shot({x:6,y:3}).value)<1e-8)
  const f=M.v132Potential(s)
  s.rng=141;s.gold[1]=10000
  assert.deepEqual(M.v132Potential(s),f)
})
test('A detour can expose a bow even if the original route was directed at the lord',t=>{
  const s=fixture(t),copy=structuredClone(s)
  const move=[{id:3,x:6,y:3,z:0}]
  assert.ok(M.v132Diversion(s,move)>M.v132Diversion(s,move,true))
  assert.deepEqual(s,copy)
  s.fog=['0'.repeat(77)]
  assert.equal(M.v132Prepare(s),undefined)
})
test('The position model uses the training panel alone and unaccelerated commands match the saved firing decisions',()=>{
  const meta=JSON.parse(src(new URL('train/fit.json',dir)))
  assert.deepEqual(M.v132Weights,meta.model)
  assert.equal(sha(src(new URL('../games/mistvale/v132-weights.js',import.meta.url))),meta.sha)
  for(const name of ['lane','cover','tempo','reserve']){
    const data=rows(new URL('train/'+name+'.jsonl',dir))
    const game=data.find(g=>g.config.sides===2&&g.changes>0)
    const {i,seat,config}=game
    let count=0
    let checked=0
    const adapter=Object.assign(Object.create(M),{v13Turn:s=>{
      const tested=M.v132Turn(s,{...M.v132Model,force:name,track(t){
          count++
          assert.ok(Number.isFinite(t.q)&&t.after&&t.before)
        }})
      const old=M.v131Turn(s)
      let aligned=name==='tempo'||name==='reserve'
      return {...tested,next(v){
        const a=tested.next(v)
        if(!aligned)return a
        const b=old.next(v)
        if(a.kind==='move'&&b.kind==='move'&&M.distance(a,b)){
          assert.equal(a.id,b.id)
          const cells=M.moves(v,a.id,true)
          const cost=p=>cells.find(c=>!M.distance(p,c)).cost
          assert.ok(cost(a)<=cost(b))
          const u=v.units.find(t=>t.id===a.id)
          for(const t of v.units.filter(t=>t.side))for(const w of M.stats(u).attacks){
            if(M.inReach(v,b,t,w.reach))assert.ok(M.inReach(v,a,t,w.reach))
          }
          checked++
          aligned=false
        }else assert.deepEqual(a,b)
        return a
      }}
    }})
    const full=match({i,seat,config},{M:adapter,playFFA})
    assert.equal(game.actionsSHA256,full.actionsSHA256)
    assert.deepEqual(game.result,full.result)
    assert.equal(count,game.changes)
    if(name==='tempo'||name==='reserve')assert.ok(checked>0)
  }
})
test('Default controller supports cancellation, prior remains unchanged and a disabled overlay delegates',async()=>{
  const game=createFFA({size:3,seed:1715407,sides:2,race:0,races:[0,1],mode:'war',fog:'all'})
  try{
    const s=game.view(),old=M.v131Turn(s).next(s)
    const same=M.v132Turn(s,{...M.v132Model,force:'prior'})
    assert.deepEqual(old,same.next(s))
    let active=true
    const t=await M.v132Turn(s,M.v132Model,true,()=>active)
    active=false
    assert.equal(t.next(s),null)
    assert.equal(await M.v132Turn(s,M.v132Model,true,()=>false),null)
    assert.equal(M.v132Turn(M.newGame(0)),null)
    assert.deepEqual(M.v131Turn(s).next(s),old)
  }finally{game.dispose()}
})
