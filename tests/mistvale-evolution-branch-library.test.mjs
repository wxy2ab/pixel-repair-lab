import test from 'node:test'
import assert from 'node:assert/strict'
import {archive} from '../scripts/mistvale-evolution-branch-library.mjs'
import {evidence} from '../scripts/mistvale-evolution-rank-transfer.mjs'

function game(link,rounds,losses,actions,extra){
  return {link,hash:link,win:true,program:{base:'shared'},rounds,losses,actions,...extra}
}
test('real improvements are separate from alternate wins and identical paths',()=>{
  const first=game('a',13,10,128),faster=game('b',11,25,157)
  const same=game('c',11,25,157,{hash:'b',prior:'a',improvement:true})
  const cheaper=game('d',11,22,161,{prior:'c',improvement:true})
  const shorter=game('e',11,22,158,{prior:'d',improvement:true})
  const other=game('f',9,30,188,{arm:'random'})
  const result=archive('1-0',[game('z',9,0,29,{win:false}),first,faster,first],
    [other],[same,cheaper,shorter])
  assert.equal(result.paths,5)
  assert.equal(result.candidates.length,6)
  assert.equal(result.top.link,'f')
  assert.deepEqual(result.improvements.map(t=>t.metric),['rounds','losses','actions'])
  assert.throws(()=>archive('1-0',[first],[{...other,hash:'a'}],[]))
  assert.throws(()=>archive('1-0',[first],[],[shorter]))
  assert.throws(()=>archive('1-0',[first],[],[{...first,link:'t',prior:'a',improvement:true}]))
})
test('the proposed transfer counts only first wins on the chosen strategy and eligible generation',()=>{
  const a={stage:3,i:7,program:{base:'shared','line.growth':'spearhead'},generation:6,win:true}
  const before={step:5,unresolved:['3-7','3-8','3-9']}
  const after={step:6,games:[
    {id:'3-7',history:[{...a,generation:5},a]},
    {id:'3-8',history:[{...a,i:8,win:false}]},
    {id:'3-9',history:[{...a,i:9,program:{base:'shared'}}]},
    {id:'3-10',history:[{...a,i:10}]}]}
  assert.deepEqual(evidence(before,after),{initial:3,tried:2,won:['3-7']})
})
