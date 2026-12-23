import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,advance} from '../games/jianghan/engine.js'
import {climate} from '../games/jianghan/events.js'
import {sceneIndex} from '../games/jianghan/adventure-rules.js'
import {decode} from '../games/jianghan/saves.js'
import {validSeed,maxSeed,weatherCounty,randomSeed,draw} from '../games/jianghan/seed.js'
import {setup} from '../games/jianghan/scenes.js'
import {openBattle,advanceBattle} from '../games/jianghan/war-battle.js'
import {skillSummary,regiments} from '../games/jianghan/regiment.js'

const load=s=>decode(JSON.stringify({s,base:null,cid:'C01',orders:[]})).s

test('World seed has one domain in setup, simulator, engine and save validation',()=>{
 const s=newGame({seed:maxSeed})
 for(const lang of ['zh','en']){
   s.lang=lang
   assert.match(setup(s,s),/max="4294967295".*world-seed.*value="4294967295"/)
   assert.match(setup(s,s),/0–4294967295/)
   assert.doesNotMatch(setup(s,s),/previousSetup/)
   assert.match(setup(s,s,true),lang==='zh'?/沿用上局设置/:/Use last setup/)
 }
 for(const seed of [0,8,9,10,999999,1e6,999999999,1e9,2**31-1,2**31,maxSeed]){
   assert.ok(validSeed(seed))
   assert.equal(load(newGame({seed})).seed,seed)
 }
 for(const seed of [-1,1.5,2**32,Number.MAX_SAFE_INTEGER,'10',NaN,Infinity]){
   assert.equal(validSeed(seed),false)
   assert.throws(()=>newGame({seed}))
   assert.throws(()=>load({...s,seed}))
 }
})

test('Seed picker wraps both ways without repeating the current world',()=>{
 assert.equal(maxSeed+1,2**32)
 for(const seed of [0,1,999999,1e6,999999999,1e9,2**31-1,2**31,maxSeed]){
   assert.equal(randomSeed(seed,()=>0),seed===maxSeed?0:seed+1)
   assert.equal(randomSeed(seed,()=>1-Number.EPSILON),seed===0?maxSeed:seed-1)
   for(const roll of [.2,.5,.8736]){
     const next=randomSeed(seed,()=>roll)
     assert.ok(validSeed(next)&&next!==seed)
   }
 }
})

test('World streams retain their previous values across the old boundary',()=>{
 for(const [seed,expected] of [
   [902167,[369997372,4008435549,1125769792,566862597]],
   [999999,[1181084308,3826076175,1121619930,3838300531]],
   [1000000,[3268232293,2806062402,2861202388,782642832]],
   [999999999,[2466908379,3115982511,2251506287,3121143846]],
   [1000000000,[709594099,394947419,2244547408,2468402971]],
   [2147483648,[909163557,2779301884,4209979935,977668791]],
   [4294967295,[2503385868,2003185942,1038065102,2364240388]]
 ]){
   assert.deepEqual([1,4,11,15].map(n=>draw(seed,n,n+5)),expected)
 }
})

test('Legacy maps retain their weather and first expedition choices, new worlds do not repeat every nine seeds',()=>{
 const seen=new Set()
 for(let seed=0;seed<128;seed++){
   const years=Array.from({length:10},(_,i)=>weatherCounty(seed,i,0))
   assert.ok(years.every(n=>n>=1&&n<=9))
   seen.add(years.join(','))
   if(seed<9){
     assert.deepEqual(years,years.map((_,y)=>1+(seed+2*y)%9))
     for(const route of ['court','inn','ruins','bandit']){
       const inn=route==='inn'
       assert.equal(sceneIndex({month:2,seed},'C02',route),(seed*(inn?1:3)+11)%(inn?3:4))
     }
   }
 }
 assert.equal(seen.size,128)
})

for(const seed of [902167,999999999,2**31,maxSeed])test('Weather forecasts, event selection, observers and saved continuations agree for seed '+seed,()=>{
 let a=newGame({scenario:'delta',seed,auto:true}), b=newGame({scenario:'delta',seed,player:'F6',auto:true})
 for(let i=0;i<18;i++){
   const next=climate(a,a.month+1)
   for(const q of a.news.filter(e=>e.preview)){
     assert.ok(next.news.some(e=>!e.preview&&e.id===q.id&&e.county===q.county&&e.road===q.road))
   }
   advance(a)
   advance(b)
   if(i===8){
     a=load(a)
     assert.equal(a.seed,seed)
   }
   assert.deepEqual(a.weather,b.weather)
   assert.deepEqual(a.report.clashes,b.report.clashes)
   assert.equal(JSON.stringify(a.cities),JSON.stringify(b.cities))
   assert.equal(JSON.stringify(a.factions),JSON.stringify(b.factions))
   assert.equal(JSON.stringify(a.news),JSON.stringify(next.news))
 }
})

test('Effective skills isolate just one modifier, including pierce, mitigation and capped finishing damage',()=>{
 const det=(from,units)=>({from,units})
 for(const [city,left,right,gate] of [
   ['C26',det('C26',{engine:50}),det('C04',{spear:70}),90],
   ['C01',det('C01',{bow:90}),det('C02',{spear:100}),0],
   ['C16',det('C07',{horse:60}),det('C16',{shield:60}),0]
 ]){
   const task={left:{...left,first:city==='C01'?'volley':'charge'},right,field:gate?'siege':'plain',gate,wall:1}
   const b=advanceBattle(openBattle(task))
   const r=skillSummary(b,task).find(v=>v.city===city)
   assert.ok(r.effective>0&&r.effective<=r.triggers,city)
   assert.equal(Math.sign(r.example.damage-r.example.base),Math.sign(regiments[city].rate))
 }
 const task={left:{...det('C06',{engine:200}),first:'wait'},right:det('C04',{spear:100}),field:'siege',gate:1,wall:1}
 const board=advanceBattle(openBattle(task)), r=skillSummary(board,task).find(v=>v.city==='C06')
 assert.equal(r.triggers,1)
 assert.equal(r.effective,0)
 assert.equal(r.example,undefined)
})
