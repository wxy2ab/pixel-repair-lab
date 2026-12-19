import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {approaches,cover,exposure} from '../scripts/mistvale-evolution-vigil-directions.mjs'

const game=runtime()
const p=(x,y)=>({x,y,z:0})
function lane(){
  const chief={...p(0,0),type:'leader',id:1,hp:56,side:0}
  const enemy={...p(4,0),type:'bow',id:2,hp:27,side:1}
  const guard={...p(0,2),type:'turtle',mp:4,hp:53,side:0,id:3}
  const grid=Array.from({length:4},()=>Array(5).fill('.'))
  const s={side:0,units:[chief,enemy,guard]},danger={source:enemy,power:25,factory:false}
  const f={chief,s,known:()=>true,z:0,map:{layers:[{w:5,h:4,tiles:grid}]},
    guards:[],friends:[chief,guard],d:game.distance,tile:t=>grid[t.y][t.x],dangers:[danger],
    move:(u,t)=>({kind:'move',id:u.id,...p(t.x,t.y)})}
  const bow={reach:2,strikes:2,damage:14,magic:false}
  const M={neighbors:game.neighbors,sight:game.sight,canScreen:game.canScreen,
    formation:game.formation,groundPower:()=>0,
    stats:u=>u===enemy?{mp:1,reach:2,attacks:[bow],mobility:{}}:{hp:54},
    terrainInfo:(s,x,y)=>({cost:grid[y][x]==='f'?2:1}),
    abilities:()=>[],forecast:(v,u)=>({attacker:{multiplier:100},dealt:grid[u.y][u.x]==='h'?40:10}),
    exchangeOdds:(a,b,t)=>({dealt:t.dealt,loss:0,kill:0}),
    moves:()=>[p(0,1),p(1,0)].map(q=>({...q,cost:1,path:[q]}))}
  return {chief,guard,enemy,bow,grid,danger,M,f,s}
}

test('two equally adjacent cells screen opposite rays using actual hex geometry',()=>{
  const {M,f,guard,chief}=lane()
  const x=p(1,0),y=p(0,1)
  assert.equal(game.distance(chief,x),1)
  assert.equal(game.distance(chief,y),1)
  const threat=origin=>[{source:2,options:[{p:origin,loss:20,shield:15,legs:1}]}]
  const value=(origin,post)=>exposure(M,f,threat(origin),f.move(guard,post)).total
  assert.ok(value(p(2,0),x)<value(p(2,0),y))
  assert.ok(value(p(0,2),y)<value(p(0,2),x))
  const spells=[{source:2,options:[{p:p(2,0),loss:20,shield:20,legs:1}]}]
  assert.equal(exposure(M,f,spells,f.move(guard,x)).total,exposure(M,f,spells,f.move(guard,y)).total)
})
test('reachable high ground matters, cliffs obstruct fire, and a refill cannot exceed the MP cap',()=>{
  const {M,f,danger,grid}=lane()
  const front=()=>approaches(M,f)(danger)
  const find=()=>front().options.find(t=>t.p.x===2&&t.p.y===0)
  const initial=find()
  assert.equal(initial.legs,2)
  grid[0][2]='h'
  assert.ok(find().loss>initial.loss)
  grid[0][2]='f'
  assert.equal(find(),undefined)
  grid[0][2]='.'
  grid[0][1]='m'
  assert.equal(find(),undefined)
})
test('a masked origin never triggers hidden terrain or forecast inspection',()=>{
  const {M,f,s,danger,grid}=lane()
  s.fog=true
  f.known=p=>p.y!==0||p.x!==2
  Object.defineProperty(grid[0],2,{get(){assert.fail('read hidden tile')}})
  const front=approaches(M,f)(danger)
  assert.ok(front.options.some(t=>t.p.x===2&&t.p.y===0))
})
test('the inherited queue can be followed by a legal shift if the approach changes',()=>{
  const {M,f,guard,s,grid}=lane()
  grid[0][2]='h'
  const choice=cover(M,s,f,'deployment')
  assert.deepEqual(choice.action,f.move(guard,p(1,0)))
  const {before,after}=choice.protection
  assert.ok(before.total>after.total)
  Object.assign(guard,p(0,1))
  f.guards=[guard]
  const shift=cover(M,s,f,'final')
  assert.equal(shift.protection.phase,'final')
  assert.equal(shift.action.x,1)
  guard.acted=true
  assert.equal(cover(M,s,f,'final'),undefined)
})
