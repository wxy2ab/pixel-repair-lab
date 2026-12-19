import {test} from 'node:test'
import assert from 'node:assert/strict'
import {styles,choosePair,observe,summary} from '../scripts/mistvale-evolution-inlet-grid-families.mjs'
import {menu} from '../scripts/mistvale-evolution-inlet-grid.mjs'

const arms=['a','b','c']
const row=(index,won)=>({index,i:index,seat:0,results:Object.fromEntries(arms.map(a=>[a,{win:won.includes(a),hash:a,timeout:false}]))})
const past=['ab','ab','a','c'].map((won,i)=>row(i,won))
test('wait for distinct batches, reject current or later labels',()=>{
  assert.equal(choosePair(past.map(t=>({...t,index:1})),5,arms),null)
  assert.throws(()=>choosePair(past,3,arms))
  assert.throws(()=>choosePair(past,5,['a','a']))
})
test('complement can be individually weaker but cover failures',()=>{
  const p=choosePair(past,4,arms)
  assert.deepEqual([p.main,p.second,p.other],arms)
  const rows=['a','c','c','b',''].map((won,i)=>observe(row(4+i,won),arms,p))
  const s=summary(rows)
  assert.deepEqual([s.first,s.retries,s.byRank,s.byComplement,s.extra,s.missed],[1,4,1,2,2,1])
})
test('identical wins count once, failed duplicate does not count as a new line',()=>{
  const p=choosePair(past,4,arms),t=row(4,'ab'),r=row(5,'')
  for(const x of [t,r])x.results.b=x.results.a
  const s=summary([observe(t,arms,p),observe(r,arms,p),observe(row(1,'ab'),arms,null)])
  assert.deepEqual([s.cases,s.tested,s.mixed,s.multiple,s.rankRepeats,s.complementRepeats],[3,2,2,1,1,0])
})
test('same-plan families include only predeclared executable routes',()=>{
  for(const rule of ['eliminate','leaders'])for(const cap of ['open','limited'])for(const n of [2,3,4]){
    const g=[rule,cap,n].join('/'),arms=Object.values(styles(g)).flat()
    assert.equal(new Set(arms).size,arms.length)
    assert.deepEqual(arms.slice().sort(),menu(g).filter(a=>!['base','prior','selector'].includes(a)).sort())
  }
})
