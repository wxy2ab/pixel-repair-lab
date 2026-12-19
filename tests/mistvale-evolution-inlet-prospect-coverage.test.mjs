import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {queue,cell} from '../scripts/mistvale-evolution-inlet-prospect-bank.mjs'
import {menu,index} from '../scripts/mistvale-evolution-inlet-prospect-replica.mjs'
import {credits} from '../scripts/mistvale-evolution-inlet-prospect-gap.mjs'
import {grid,get,home,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

test('every singleton has one distinct second layout, slots and scenarios do not repeat',()=>{
  const {maps}=queue()
  assert.equal(new Set(maps.map(t=>t.cell)).size,95)
  assert.equal(new Set(maps.map(t=>t.from)).size,95)
  assert.equal(new Set(maps.map(t=>t.config.seed)).size,95)
  assert.equal(maps.reduce((s,m)=>s+m.seats.length,0),284)
  assert.ok(maps.every(m=>m.shape!==m.originalShape&&m.cell===cell(m.config)))
})
test('completed terrain coverage is counted separately from allocated maps',()=>{
  const maps=[]
  for(let j=184;j<=210;j++){
    const seal=get(grid,'batch-'+j)
    const plan=get(join(grid,String(j),seal.grid),'plan')
    assert.equal(digest(plan),seal.grid)
    maps.push(...plan.maps)
  }
  const cells=()=>new Set(maps.map(t=>cell(t.config))).size
  assert.equal(cells(),495)
  const lessons=join(home,'lessons','22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc')
  for(const [name,n] of [['variety',41],['gap',52]]){
    for(let i=1;i<=n;i++){
      const k='map-'+i,lesson=get(join(lessons,name),k)
      const d=join(home,name,lesson.source),p=get(d,k)
      const plan=get(join(d,String(p.i)),'plan')
      assert.deepEqual([lesson.chain,p.key,plan.split],[digest(p),digest(plan),'search'])
      maps.push(plan.map)
    }
  }
  assert.equal(new Set(maps.map(m=>m.terrain)).size,1065)
  assert.equal(cells(),571)
})
const outcome=(hash,win=true,rounds=10,losses=4)=>({hash,win,rounds,losses,winner:win?0:1})
test('prior wins and duplicate moves cannot be credited as new rescues',()=>{
  const a=outcome('a'),b=outcome('b',true,9,3),c=outcome('c',true,8,6)
  const row={results:{base:a,focus:a,relay:b,screen:c}}
  assert.deepEqual(credits(row,{old:a}),{extra:['relay','screen'],better:['relay'],rescued:false,improved:true})
  assert.deepEqual(credits(row,{old:a,other:b}),{extra:['screen'],better:[],rescued:false,improved:false})
})
test('replica records only credit the first identical trace and separate rescue from refinement',()=>{
  const config={victory:'leaders',townLimits:{actions:2}}
  const map={config,i:1,seats:[0,1]},labels=menu(config)
  assert.ok(labels.includes('relay')&&labels.includes('screen'))
  assert.ok(!menu({...config,victory:'eliminate'}).includes('relay'))
  const results=Object.fromEntries(labels.map(a=>[a,outcome('a',false)]))
  results.screen=results.relay=outcome('b')
  const row={results,i:1,seat:0,links:Object.fromEntries(labels.map(a=>[a,a]))}
  const t=index(map,row,'map-1')
  assert.deepEqual([t.rescued,t.improved,t.traces.length,t.attempts.at(-1).weight],[true,false,2,0])
  results.base=outcome('prior',true,12)
  const u=index(map,row,'map-1')
  assert.deepEqual([u.rescued,u.improved],[false,true])
})
