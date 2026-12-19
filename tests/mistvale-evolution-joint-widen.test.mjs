import assert from 'node:assert/strict'
import {test} from 'node:test'
import {branch,choose,observe,label} from '../scripts/mistvale-evolution-joint-widen.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const x={time:8,players:2,fog:0,city:1,leaders:1,gold:90,army:5,foes:7,pressure:1,nearby:4,
  chief:18,shields:1,ranged:2,swift:1,chance:.9,step:1,quality:.8}
const edge=(id,parent,mode,score)=>({id,parent,mode,score,step:{hash:'cycle'+id,commands:4},
  depth:parent===-1?1:2,hp:[60,45],chief:[18,12]})
const tree={round:8,edges:[edge(0,-1,'base',20),edge(1,-1,'focus',40),
  edge(2,1,'base',55),edge(3,1,'wing',50),edge(4,-1,'wall',40)],
  menus:[{parent:-1,x,arm:[{id:0}]},{parent:1,x,arm:[{id:2}]}]}
const path=i=>branch(tree,i,0,'approach')

test('a trailing default turn does not create another terminal experiment',()=>{
  assert.equal(path(0),null)
  assert.deepEqual(path(1),path(2))
  assert.deepEqual(path(3).script,['focus','wing'])
  assert.equal(path(3).family,path(1).family)
  assert.notEqual(path(1).signature,path(3).signature)
  assert.notEqual(path(1).family,path(4).family)
  assert.equal(path(3).scoreDiff,-5)
  assert.notEqual(path(1).signature,branch({...tree,round:9},1,0,'attrition').signature)
  assert.equal(path(1).signature,branch(tree,1,0,'attrition').signature)
})
test('a new opening can be revisited, a complete duplicate cannot',()=>{
  const options=[path(1),path(3),path(4)]
  const pool={done:new Map([[options[0].signature,'a']]),used:new Set([options[0].family]),
    open:new Map(options.map(t=>[t.signature,t]))}
  const model={mean:[0,0,0],trees:[[.3,.15,.01]]}
  assert.equal(choose(pool,model,1).pick,options[2])
  pool.done.set(options[2].signature,'b')
  assert.equal(choose(pool,model,2).pick,options[1])
  pool.done.set(options[1].signature,'c')
  assert.equal(choose(pool,model,3),undefined)
})
test('only verified terminal outcomes become labels and the same path is not counted twice',()=>{
  const old={kind:'end'},a={kind:'move',id:1,x:2,y:2}
  const run=(action,winner)=>({
    trace:[[0,8,action]],hash:traceHash([[0,8,action]]),terrain:'terrain',combat:1,
    result:{winner,rounds:8,outAt:winner?[8,null]:[null,8],commands:[1,0],losses:[1,2]},
    events:winner?[]:[{offset:0,action,round:8,stage:'wing'}]
  })
  const record={base:run(old,1),proof:{row:{seat:0}}}
  const pool={record,done:new Map(),used:new Set(),samples:[]}
  const move=path(1)
  assert.throws(()=>label(record,move,{...run(a,0),hash:'corrupt'}))
  const win=run(a,0)
  assert.ok(observe(pool,move,win))
  assert.equal(observe(pool,move,win),false)
  assert.equal(pool.samples.length,1)
  assert.equal(pool.samples[0].key,'terrain')
  assert.deepEqual(pool.samples[0].y.slice(1),[1,1])
  assert.throws(()=>observe(pool,move,run(old,1)))
})
