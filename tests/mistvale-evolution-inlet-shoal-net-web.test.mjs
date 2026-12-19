import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {pack,sandbox,network} from '../scripts/mistvale-evolution-inlet-shoal-net-web.mjs'
import {fixtures} from '../scripts/mistvale-evolution-inlet-shoal-net-web-fixtures.mjs'
import {parameters} from '../scripts/mistvale-evolution-inlet-shoal-release.mjs'
import {decide} from '../scripts/mistvale-evolution-inlet-shoal-value.mjs'

const eq=assert.deepEqual
const bundle=pack(true)
test('the portable payload contains only the map network, common rule and existing tactical parameters',async()=>{
  const {receipt,weights}=await bundle
  eq(receipt.split,'search')
  eq(receipt.promotion,false)
  eq(Object.keys(weights).sort(),['common','model','player','selector'])
  eq(weights.common,{margin:.015,cost:.5,risk:0})
  eq(digest(weights.model),network)
  const {player,selector}=parameters()
  eq([weights.player,weights.selector],[player,selector])
  const arm={arm:'guild',win:.5,timeout:1,lost:1}
  eq(decide([arm],weights.common),'base')
  eq(decide([{...arm,win:.52}],weights.common),'guild')
})
test('all stored public observations reproduce the fixed reference in an isolated VM',async()=>{
  const {folder,weights,receipt}=await bundle
  const {inputs,choices,cases}=fixtures(weights)
  const js=readFileSync(join(folder,'shoal-net.js'),'utf8')
  const api=sandbox(js),M={v1312Model:{},v1312Turn(){}}
  api.install(M)
  eq(M.v1313Model.version,'Inlet Shoal Net trial')
  eq(digest(M.v1313Model.weights.campaign),receipt.hash)
  eq(inputs.map(({c,x})=>api.decide(c,x)),choices)
  eq(choices.length,648)
  eq(cases.length,19)
  eq(api.decide(inputs[0].c,null),'base')
  assert.throws(()=>api.decide(inputs[0].c,{}),/Missing board input/)
})
test('browser receipt binds each natural opening to its archived public inputs and every command',async()=>{
  const {key,folder,weights}=await bundle
  const id='df1f538986576c4c0b300098c7ed4342dba0a23cc912d893c6f587ebc564d8b4'
  const r=JSON.parse(readFileSync(join(folder,'browser-'+id+'.json'),'utf8'))
  eq(digest(r),id)
  eq([r.bundle,r.split,r.matched,r.fields,r.forced,r.requests,r.commands],
    [key,'search',648,88,0,0,3588])
  const {cases}=fixtures(weights)
  eq(cases.length,r.matches.length)
  for(const [i,t] of cases.entries()){
    const m=r.matches[i]
    eq([t.i,t.seat,t.link,t.arm,digest(t.fields),t.game.data.hash],[m.i,m.seat,m.link,m.arm,m.fields,m.trace])
    eq(m.commands+m.orphans,t.game.data.trace.filter(([a])=>a===t.seat).length)
  }
})
