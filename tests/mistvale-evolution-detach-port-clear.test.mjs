import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {clear,kernel} from '../scripts/mistvale-evolution-detach-port-clear.mjs'
import {kernel as prior} from '../scripts/mistvale-evolution-detach-port.mjs'

function fog(victory){
  const layer={w:4,h:1,tiles:['....'],rules:{victory},spawns:[]}
  const u={id:1,type:'leader',side:0,x:1,y:0,hp:25,mp:0,acted:true}
  const foe={...u,id:2,type:'infantry',side:1,x:3,mp:1,acted:false}
  const live={round:4,phase:'playing',fog:true,units:[u,foe],side:0,config:{},gold:[0,0],
    get rng(){assert.fail('private rng')},get seed(){assert.fail('private seed')}}
  const observed={paths:0,original:0,shared:0}
  const M={
    mapOf:()=>layer,v4Visible:v=>v,explored:(_,p)=>p.x!==2,
    stats:()=>({hp:25,mp:1,reach:1}),townLimits:()=>({}),skillTurn:()=>{},
    abilities:()=>[],formation:()=>'',distance:(p,q)=>Math.abs(p.x-q.x),
    routes:(s,a,goals,traffic,allowed)=>{
      assert.equal(s.side,1)
      assert.equal(a.id,2)
      assert.equal(allowed({x:2,y:0,z:0}),false)
      assert.equal(allowed({x:3,y:0,z:0}),true)
      observed.paths++
      return new Map()
    },
    moves:()=>{observed.original++;return []}
  }
  const ctx={notify:assert.fail,fallback:v=>{
    assert.equal(v,live)
    observed.shared++
    return {next:()=>({kind:'end'})}
  }}
  return {M,ctx,live,observed}
}
const inline=code=>runInNewContext(code+'\nstartSentry',{})
test('inner staged uses explored-only forecasts for both victory types in the module and its inline build',()=>{
  for(const start of [clear,inline(kernel())])for(const victory of ['leaders','eliminate']){
    const {M,ctx,live,observed}=fog(victory)
    const before=M.moves
    const result=start(M,ctx,{intent:[]},assert.fail)(live).next(live)
    assert.equal(result.kind,'end')
    assert.equal(M.moves,before)
    assert.deepEqual(observed,{paths:1,original:0,shared:1})
  }
})
test('the detector test distinguishes the frozen unmasked controller',()=>{
  const {M,ctx,live,observed}=fog('leaders')
  assert.equal(inline(prior())(M,ctx,{intent:[]},assert.fail)(live).next(live).kind,'end')
  assert.deepEqual(observed,{paths:0,original:1,shared:1})
})
test('the correction is separate from training and leaves the order validator on the live API',()=>{
  const src=kernel()
  assert.match(src,/checked\(M,ctx,clear\(M,ctx,model,observe\)\)/)
  assert.match(src,/detach\(masked\(M\),ctx,model,observe\)/)
  assert.doesNotMatch(src,/456\/0|420\/0|315\/1|1830\/0|readFile|workerData|\.rng\b|\.seed\b|import\(/)
})
