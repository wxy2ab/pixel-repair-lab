import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {checkAliases,rescuePage} from '../scripts/mistvale-evolution-inlet-archive-extra.mjs'
import {rootOf} from '../scripts/mistvale-evolution-inlet-archive-source.mjs'
import {get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

const expected={cover:{source:'single'},reserve:{source:'long'}}
const row={choices:expected,played:[],links:{single:'a',cover:'a',long:'b',reserve:'b'},
  results:{single:{win:true},cover:{win:true},long:{win:false},reserve:{win:false}}}
test('two policy aliases expose choices without adding games',()=>{
  assert.deepEqual(checkAliases(row,expected),[])
  const bad=structuredClone(row)
  bad.played=['cover']
  assert.throws(()=>checkAliases(bad,expected))
  bad.played=[]
  bad.links.reserve='a'
  assert.throws(()=>checkAliases(bad,expected))
})
test('a reused duration may reference the first real intervention only with the same result',()=>{
  const first=structuredClone(row)
  first.choices={cover:{source:'cover'},reserve:{source:'cover'}}
  first.played=['cover']
  first.links.reserve='a'
  assert.throws(()=>checkAliases(first,first.choices))
  first.results.reserve=first.results.cover
  assert.deepEqual(checkAliases(first,first.choices),['cover'])
})
test('7611 sealed three-trial prefix remains verifiable after the complete wave',()=>{
  const root=rootOf('variety'),proof=get(root,'map-76')
  assert.equal(proof.i,7611)
  const d=join(root,String(proof.i)),{map,group}=get(d,'plan'),rows=get(d,'rows')
  const load=(limit,closed)=>rescuePage(76,proof,map,group,rows,limit,closed)
  const early=load(3,false),final=load(4,true)
  assert.deepEqual(early.trials,final.trials.slice(0,3))
  assert.deepEqual(final.trials.map(t=>[t.seat,t.arm,t.y.win]),[
    [0,'screen',true],[1,'screen',false],[0,'relay',true],[1,'relay',true]])
  assert.deepEqual(final.result.pending,[])
  assert.equal(final.result.unique,4)
  assert.throws(()=>load(3,true),/Truncated/)
})
