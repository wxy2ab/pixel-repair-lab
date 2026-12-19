import test from 'node:test'
import assert from 'node:assert/strict'
import {limited,combine,validate,extendScript,sandbox} from '../scripts/mistvale-evolution-inlet-bourse-web.mjs'
import {pick} from '../scripts/mistvale-evolution-inlet-bourse-web-check.mjs'

function inputs(){
  const groups={},replacement={}
  for(const g of limited){
    groups[g]={invest:[],enlist:[]}
    groups[g.replace('/limited/','/open/')]={test:g}
    replacement[g]={invest:[{arm:'caravan',bias:-2,offset:{'town1.0':2,'rules0.1.0':.3}}],enlist:[]}
  }
  return {original:{grid:{index:187,groups},selector:{constant:1}},player:{index:195,groups:replacement}}
}
test('the patch changes exactly six capped groups in the installed object captured by the driver',()=>{
  const {original,player}=inputs(),before=structuredClone(original)
  const kernel='const campaign='+JSON.stringify(original)+';globalThis.MistvaleGrid=Object.freeze({'+
    'install(M){M.v1313Model={weights:{campaign}}},driver(){return campaign}})'
  const expected=combine(original,player)
  assert.deepEqual(before,original)
  const api=sandbox(extendScript(kernel,player)),M={}
  assert.throws(()=>api.driver(M),/Install Bourse/)
  api.install(M)
  assert.equal(api.driver(M),M.v1313Model.weights.campaign)
  assert.deepEqual(JSON.parse(JSON.stringify(api.driver(M))),expected)
  for(const g of limited){
    const open=g.replace('/limited/','/open/')
    assert.deepEqual(expected.grid.groups[open],before.grid.groups[open])
    assert.deepEqual(expected.grid.groups[g],player.groups[g])
  }
  assert.deepEqual(expected.selector,before.selector)
})
test('wrong generation, missing or open groups, illegal arms and private feature keys fail closed',()=>{
  for(const change of [
    p=>p.index=196,p=>delete p.groups[limited[0]],p=>p.groups['leaders/open/3']={},
    (p,h)=>h.arm='guild',(p,h)=>h.bias=Infinity,(p,h)=>h.offset.seed=1,
    (p,h)=>h.offset['rules0.1.0']=NaN,(p,h)=>h.history=[]
  ]){
    const {player}=inputs()
    change(player,player.groups[limited[0]].invest[0])
    assert.throws(()=>validate(player))
  }
})
test('fixtures cover both branch points and an open control without reading outcomes',()=>{
  const rows=limited.map((group,i)=>({group,previous:'base',arm:i===0?'caravan':i===1?'guild':'base',
    get results(){throw Error('No result access')}}))
  rows.push({group:'eliminate/open/4',arm:'raid',previous:'raid'})
  const chosen=pick(rows)
  assert.equal(chosen.length,7)
  assert.deepEqual(new Set(chosen.map(t=>t.group)),new Set(rows.map(t=>t.group)))
  assert.throws(()=>pick(rows.slice(1)))
  rows[1].arm='base'
  assert.throws(()=>pick(rows))
  rows[1].enlist=true
  assert.equal(pick(rows).find(t=>t.enlist).arm,'base')
})
