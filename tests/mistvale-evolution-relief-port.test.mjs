import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {kernel,presets,validate} from '../scripts/mistvale-evolution-relief-port.mjs'

const tree=[.1,.4,.6]
const forest={mean:tree,n:43,trees:Array(24).fill(tree)}
const intent=Array(3).fill(forest)
test('固定和动态集结不混用参数，旧版不启用交易保护',()=>{
  for(const [id,{mode,budget}] of Object.entries(presets)){
    validate(id,{intent,mode,budget})
    assert.throws(()=>validate(id,{intent,mode,budget:!budget}))
    assert.throws(()=>validate(id,{intent,mode,budget,answers:[1]}))
  }
  assert.throws(()=>validate('fixed',{intent,mode:{intent:true},budget:false}))
  assert.throws(()=>validate('relief',{intent,mode:{intent:true,gate:13},budget:true}))
  assert.throws(()=>validate('relief',{intent:[],mode:{intent:true},budget:true}))
  assert.equal(new Set(Object.values(presets).map(t=>t.file)).size,3)
})
test('内联控制器自包含，保留护栏和 Shared 回退',()=>{
  const body=kernel()
  assert.match(body,/local\(masked\(M,live\),live\)/)
  assert.match(body,/if\(sides\.has\(a\.type\)/)
  const start=runInNewContext(body+'\nstartSentry',{})
  const state={round:17}
  const end={kind:'end'}
  for(const {mode,budget} of Object.values(presets)){
    const fallback=v=>{assert.equal(v,state);return {next:()=>end}}
    const ctx={fallback,notify:assert.fail}
    assert.equal(start({},ctx,{intent,mode,budget})(state).next(state),end)
  }
})
