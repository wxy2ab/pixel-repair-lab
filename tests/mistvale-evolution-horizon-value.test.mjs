import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {value} from '../scripts/mistvale-evolution-horizon-value-model.mjs'
import {regress,training} from '../scripts/mistvale-evolution-horizon-value-fit.mjs'
import {difference} from '../scripts/mistvale-evolution-horizon-value-data.mjs'
import {credit,retained,aggregate,paired,slate,predictions} from '../scripts/mistvale-evolution-horizon-value-eval.mjs'

const publicX=(hp=120)=>new Proxy({hp,players:2,own:4,lordHp:40,lordHealth:1,round:8},{
  get(t,k){
    if(['winner','seed','rng','trace','result','terrain','seat','arm','hash','offset','index','labels','win'].includes(k))
      throw Error('No outcome, ID or branch label available')
    return t[k]??0
  }
})
const model={version:1,weights:value(null,publicX()).map((_,i)=>+(i===1))}
const suite={model,point:model,pair:model}
const score=f=>predictions(f,suite)

test('便携评分只使用当前局面，兼容不暴露结局和种子的视图',()=>{
  const fn=runInNewContext('('+value.toString()+')')
  assert.equal(fn(model,publicX()),value(model,publicX()))
  assert.ok(fn(model,publicX(150))>fn(model,publicX(100)))
  assert.throws(()=>value(model,{players:2}))
  assert.throws(()=>value({...model,weights:[1]},publicX()))
  assert.equal(predictions({resolved:false},suite).value,-Infinity)
})
test('真实动作分歧严格按席位和回合，排除错误时钟',()=>{
  const a=[0,2,{kind:'move',x:2}],b=[0,5,{kind:'move',x:4}],c=[0,5,{kind:'attack'}]
  assert.deepEqual(difference([a,b],[a,c],0),{offset:1,round:5})
  assert.throws(()=>difference([a,b],[a,c],1))
  assert.throws(()=>difference([a,b],[a,b],0))
  assert.throws(()=>difference([a,b],[a,[0,6,c[2]]],0))
})
test('分歧轮次与首战前一轮分别匹配，截止后已终局的分支分开计',()=>{
  const row={contact:{round:7},roots:[{a:0,b:1,offset:12,round:5}],
    branches:[{win:false,frames:{8:{x:publicX(90)},9:{resolved:false}}},
      {win:true,frames:{8:{x:publicX(100)},9:{x:publicX(30)}}}]}
  const candidate=paired(row,3,'split',score)[0]
  assert.deepEqual([candidate.point,candidate.unresolved,candidate.scores.value],[8,true,1])
  const clash=paired(row,3,'contact',score)[0]
  assert.deepEqual([clash.point,clash.unresolved,clash.scores.value],[9,false,1])
  assert.equal(slate(row,3,score).top.value,1)
  row.roots[0].round=7
  assert.deepEqual(paired(row,3,'early',score),[])
})
test('平局均分、保留两枝按组合概率，同图多分支无额外权重',()=>{
  assert.equal(credit(0,0,true),.5)
  assert.equal(credit(0,1,false),1)
  assert.equal(retained([2,2,2,2],[true,false,false,false],2),.5)
  assert.equal(retained([2,2,1],[false,true,false],1),.5)
  assert.equal(retained([3,2,2],[false,false,true],2),.5)
  const item={value:1,score:0,random:.5},miss={value:0,score:1,random:.5}
  const t=aggregate([{key:'A',players:2,items:[item,item,item]},
    {key:'A',players:2,items:[miss]},{key:'B',players:2,items:[miss]}])
  assert.equal(t.equalMap.value,.25)
  assert.equal(t.maps,2)
})
test('重复轨迹不增加拟合质量，部分轮换会拒绝，回归可复现',()=>{
  const frame=hp=>({round:8,x:publicX(hp)})
  const trial={result:{hash:'different',win:true},turns:[frame(300)]}
  const row=seat=>({seat,terrain:'A',q:{players:2,original:{hash:'base',win:false},control:[frame(100)],
    options:{hire:{round:5,offset:20}}},trials:{hire:trial,repeated:trial}})
  assert.throws(()=>training([row(0)]))
  const {stats,paired}=training([row(0),row(1)])
  assert.deepEqual([stats.games,stats.matched],[4,2])
  assert.deepEqual(regress(paired,1),regress(paired,1))
  assert.ok(regress(paired,1)[1]>0)
})
