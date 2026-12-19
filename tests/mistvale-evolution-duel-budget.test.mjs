import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {dir} from '../scripts/mistvale-evolution-decision-search.mjs'
import {panels,replay} from '../scripts/mistvale-evolution-duel-budget.mjs'

const complete=(arm,spent,win=false)=>({arm,spent,ended:true,win,hash:'hash/'+arm})
const cut=(arm,spent)=>({arm,spent,ended:false})
const added=(index,arm,actions,win=false)=>({index,arm,actions,win,hash:'hash/'+arm})
const row={original:{win:false,actions:10},order:['a','b','c','d'],
  logs:[complete('a',6),complete('b',13),complete('c',11,true)]}
const forbidden=()=>assert.fail('Looked past the allowed prefix')

test('full command cost, exact boundary, first win, untouched original queue',()=>{
  const copy=structuredClone(row)
  assert.deepEqual(replay(row,1),{spent:10,completed:1,winner:null,log:[row.logs[0],cut('b',4)]})
  assert.deepEqual(replay(row,2),{spent:20,completed:2,winner:null,log:[...row.logs.slice(0,2),cut('c',1)]})
  for(const n of [3,4])assert.deepEqual(replay(row,n),{spent:30,completed:3,winner:'c',log:row.logs})
  assert.deepEqual(row,copy)
})

test('insertions use original indices, stable ties, and never remove an old attempt',()=>{
  const incoming=[added(1,'x',2),added(0,'z',5),added(1,'y',7,true),added(1,'after',1)]
  const copy=structuredClone(incoming)
  assert.deepEqual(replay(row,2,incoming),{spent:20,completed:4,winner:'y',
    log:[complete('z',5),row.logs[0],complete('x',2),complete('y',7,true)]})
  assert.deepEqual(incoming,copy)
  const short={...row,order:['a'],logs:[row.logs[0]]}
  assert.deepEqual(replay(short,1,[added(1,'last',4,true)]),{spent:10,completed:2,winner:'last',
    log:[row.logs[0],complete('last',4,true)]})
  assert.equal(replay(row,3,[added(1,'x',1)]).winner,null)
})

test('no inspection of interrupted winners or later arms, including hidden metadata',()=>{
  const first={index:0,arm:'short',actions:11,get win(){forbidden()},get hash(){forbidden()}}
  const later={index:1,get arm(){forbidden()},get actions(){forbidden()}}
  const blind={...row,get logs(){forbidden()}}
  assert.deepEqual(replay(blind,1,[later,first]),{spent:10,completed:0,winner:null,log:[cut('short',10)]})
  assert.equal(replay(blind,4,[added(0,'won',3,true),later]).winner,'won')
  const archive={...row,logs:[{arm:'a',spent:17,get ended(){forbidden()},get win(){forbidden()}}]}
  assert.deepEqual(replay(archive,1).log,[cut('a',10)])
  const stopped={...row,logs:[{...cut('a',40),get win(){forbidden()},get hash(){forbidden()}}]}
  assert.deepEqual(replay(stopped,4).log,[cut('a',40)])
  assert.deepEqual(replay(stopped,4,[added(0,'x',5)]).log,[complete('x',5),cut('a',35)])
})

test('an incomplete or reordered archive fails closed, duplicates still cost commands',()=>{
  for(const n of [0,1.5,5])assert.throws(()=>replay(row,n))
  for(const i of [-1,.5,5])assert.throws(()=>replay(row,4,[added(i,'x',1)]))
  assert.throws(()=>replay({...row,original:{win:true,actions:10}},1))
  assert.throws(()=>replay({...row,logs:[cut('a',39)]},4),/Insufficient/)
  assert.throws(()=>replay({...row,logs:[complete('b',1)]},1),/reordered/)
  assert.throws(()=>replay({...row,logs:[]},4),/Missing/)
  assert.throws(()=>replay(row,4,[added(1,'x',0)]))
  const twin={...added(0,'duplicate',6),hash:row.logs[0].hash}
  assert.deepEqual(replay(row,1,[twin]).log[1],cut('a',4))
})

const skip=!existsSync(join(dir,'summary.json'))&&'Training archives are optional'
test('frozen training rotations and the separate 36-map search archive reproduce their budgets',{skip},()=>{
  const {train,test:later}=panels()
  function check(rows,maps){
    assert.equal(new Set(rows.map(t=>t.i)).size,maps)
    assert.equal(new Set(rows.map(t=>t.i+'/'+t.seat)).size,rows.length)
    for(const t of rows){
      assert.equal(t.original.win,false)
      assert.deepEqual(t.logs.map(a=>a.arm),t.order.slice(0,t.logs.length))
      assert.deepEqual(replay(t,4).log,t.logs)
    }
    return [1,2,3,4].map(n=>rows.reduce(([wins,cost],row)=>{
      const t=replay(row,n)
      return [wins+Number(t.winner!==null),cost+t.spent]
    },[0,0]))
  }
  assert.deepEqual([train.length,later.length],[150,73])
  assert.deepEqual(check(train,72),[[11,309281],[28,585701],[39,834912],[49,1058330]])
  assert.deepEqual(check(later,36),[[10,138894],[22,240091],[25,322248],[26,402191]])
})
