import test from 'node:test'
import assert from 'node:assert/strict'
import {factors,vector,estimate} from '../scripts/mistvale-rl-impact-value.mjs'
import {describe,outcome,scan} from '../scripts/mistvale-rl-impact-data.mjs'
import {source,control,has} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'

const eq=assert.deepEqual
const command={kind:'attack',id:5,target:9,attack:1}
const prior={lord:1,healer:0,hero:1,ranged:1,role:'lord',pressure:1,threat:90,
  ownLord:1,dealt:15,kill:.25,taken:6,loss:.125}

test('strike factors encode role, objective, phase and caps in a stable order',()=>{
  const g=[1,1,1,0,1,1,0,1,2,1,1]
  eq(factors(prior,32,2,true),g)
  eq(factors(prior,6,4,false),[1,1,0,0,1,1,0,1,2,.25,0])
  for(const role of ['armor','line','bow']){
    const t={...prior,role,threat:15,lord:0,healer:1,hero:0,ranged:0}
    eq(factors(t,12,3,true),[1,0,0,1,0,0,+(role!=='bow'),1,.5,.5,0])
  }
  eq(vector(prior,32,2,true),[...g.map(x=>x/2),...g.map(x=>x/4),-.2,-.125,-.2,-.125])
  const actual={dealt:30,kill:1,taken:3,loss:0}
  eq(vector(prior,32,2,true,actual),[...g,...g,-.1,-0,-.1,-0])
})

test('a public estimate never reads terminal, paid or unobserved branch labels',()=>{
  const x={...prior}
  for(const k of ['winner','results','observed','trials','paid','net','y','seed']){
    Object.defineProperty(x,k,{get(){assert.fail('private field '+k)}})
  }
  const weights=Array(26).fill(0)
  weights[0]=2
  weights[13]=4
  weights[25]=8
  eq(estimate(weights,x,32,2,true),1)
  eq(estimate(weights,x,32,2,false),0)
  eq(estimate(weights,{...x,ownLord:0},32,2,true),2)
  assert.throws(()=>estimate(weights.slice(1),x,2,2,true),/projection/)
  assert.throws(()=>estimate(weights,{...prior,kill:NaN},2,2,true),/strike value/)
})

test('outcome counts only this duel, including repeated hits, misses and death on counter',()=>{
  const hit=(id,target,damage,hp)=>({kind:'strike',id,target,damage,hp})
  const unrelated=[hit(7,9,100,0),hit(9,8,50,0),hit(6,5,10,0),{...hit(5,9,5,0),kind:'heal'}]
  assert.throws(()=>outcome(unrelated,command),assert.AssertionError)
  eq(outcome([...unrelated,hit(5,9,8,10),hit(9,5,3,11),hit(5,9,10,0)],command),
    {dealt:18,taken:3,kill:1,loss:0})
  eq(outcome([hit(5,9,0,17),hit(9,5,5,4),hit(9,5,4,0)],command),
    {dealt:0,taken:9,kill:0,loss:1})
  eq(outcome([hit(9,5,12,0)],command),{dealt:0,taken:12,kill:0,loss:1})
})

function scenario(){
  const units=[
    {id:5,x:0,y:0,side:0,hp:25,type:'bow'},
    {id:9,x:2,y:0,side:1,hp:22,type:'leader',hero:true},
    {id:3,x:1,y:0,side:0,hp:31,type:'leader',acted:true},
    {id:6,x:1,y:0,side:0,hp:20,guard:true}
  ]
  const visible={units,gold:[14],fog:true}
  const tiles=['.','.','.']
  Object.defineProperty(tiles,3,{get(){assert.fail('unexplored terrain')}})
  const M={
    v4Visible:()=>visible,mapOf:()=>({w:4,h:1,tiles:[tiles]}),
    explored:(_,u)=>u.x<3,distance:(a,b)=>Math.abs(a.x-b.x),
    sight:(_,u,t,grid)=>{eq(grid,['...m']);return true},
    preview:(s,id,target,weapon)=>{eq([s,id,target,weapon],[visible,5,9,1]);return {shot:true}},
    stats:()=>({reach:2,attacks:[{reach:1},{reach:2}],heal:0}),
    formation:()=>'lord',forecast:(_,u,t,w)=>({enemy:true,reach:w.reach}),
    exchangeOdds:(u,t,d)=>d.shot?{dealt:15,kill:.25,taken:6,loss:.125}:
      {dealt:t.id===3?20:10,kill:.5,taken:10}
  }
  return {M,units}
}

test('public forecast uses visible threats and live HP without a settlement',()=>{
  const {M}=scenario()
  const hidden=new Proxy({},{get(){assert.fail('raw board')}})
  eq(describe(M,hidden,command),{
    x:{...prior,ownLord:0,threat:22.5},context:[2,1,56,22,31,14,1,1,25,22,1]
  })
})

test('unavailable strikes never reach the duel forecast',()=>{
  for(const [index,patch] of [[0,{acted:true}],[0,{side:1}],[1,{side:0}],[1,{side:-1}],
    [0,{gear:'phoenix'}],[1,{gear:'phoenix'}],[1,{z:1}],[1,{guard:true}],
    [1,{transport:true}],[1,{hp:0}],[1,{x:3}]]){
    const {M,units}=scenario()
    Object.assign(units[index],patch)
    M.preview=()=>assert.fail('unavailable attack')
    eq(describe(M,{},command),undefined)
  }
  const {M}=scenario()
  M.exchangeOdds=()=>assert.fail('blocked exchange')
  M.preview=()=>null
  eq(describe(M,{},command),undefined)
  M.sight=()=>false
  M.preview=()=>assert.fail('blocked line')
  eq(describe(M,{},command),undefined)
})

test('sealed SEARCH 54 credits only later attacks by the same seat within the rotation',
  {skip:!has(54)&&'Local SEARCH control not installed'},()=>{
    const src=source(54),{data}=control(src),M=native()
    eq(src.m.i,468054)
    eq(data.hash,'ce7d8c3b7402eb9ab0b001a59e33fae9147328705a3c66225498ad79dc2adb4b')
    const undo=installKnownForts(M),mask=protectedView(M)
    try{
      const batch=scan({M,mask},src.m,data)
      eq([batch.n,batch.leaders,batch.winner,batch.total],[2,true,1,5])
      eq(batch.rows.map(({i,k,tick,y,net})=>[i,k,tick,y.dealt,y.taken,y.kill,y.loss,net]),[
        [187,0,12,36,24,0,0,-1],[192,0,12,7,13,0,1,-1],
        [211,1,13,26,6,1,0,2],[229,1,13,30,24,0,0,1],[234,1,13,24,0,1,0,1]
      ])
      const [a,b]=batch.rows
      eq(a.a,b.a)
      eq(a.context.slice(8,10),[25,48])
      eq(b.context.slice(8,10),[13,12])
      assert.ok(a.x.kill<.01&&b.x.kill>.5)
      assert.notDeepEqual(vector(a.x,a.r,2,true),vector(a.x,a.r,2,true,a.y))
    }finally{mask.close();undo()}
  })
