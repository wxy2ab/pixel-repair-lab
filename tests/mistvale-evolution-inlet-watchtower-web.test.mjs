import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {compile,embed,original,sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'

function harness(){
  const orders=[],launches=[],starts=[]
  const M={
    mapOf:()=>({limit:41,rules:{city:true,project:'trade',buildings:2}}),
    projectLevel:s=>s.level,ecoCount:()=>4,townBlocked:()=>false,
    v4Visible:s=>s,explored:(s,u)=>u.known,ecoStock:()=>({}),
    economy:{projectReady:()=>true,quote:()=>({})}
  }
  const launch=(m,ctx,base,record,weights,group)=>{
    launches.push([m,ctx,base,record,weights,group])
    return v=>{starts.push(v);return {next:(t=v)=>({kind:'source',level:t.level})}}
  }
  const {code}=compile()
  const make=new Script(code+'\n;watchtower').runInNewContext({shoalDeploy:{launch}},
    {contextCodeGeneration:{strings:false,wasm:false}})
  const args=[M,{notify:t=>orders.push(t)},()=>{},()=>{},{},'group']
  const player=make(...args)
  function view(round,level){
    const v={round,level,side:0,fog:{},eco:{projects:[null]},units:[{side:0,hp:10,type:'leader'}]}
    for(const k of ['seed','seat','result','winner','outAt','trace','rng','opponent'])
      Object.defineProperty(v,k,{get(){throw Error('Forbidden '+k)}})
    return v
  }
  return {args,orders,launches,starts,player,view}
}
test('wrapper retains one Shoal session and hands the updated state back after the first order',()=>{
  const {args,player,launches,starts,orders,view}=harness()
  const live=view(32,0),turn=player(live)
  assert.equal(orders.length,0)
  assert.equal(turn.next(live).op,'project')
  assert.equal(starts.length,0)
  const paid=view(32,1)
  assert.equal(turn.next(paid).level,1)
  assert.equal(turn.next(paid).kind,'source')
  assert.equal(starts.length,1)
  assert.equal(starts[0],paid)
  assert.equal(orders.length,1)
  assert.equal(player(view(33,1)).next().kind,'source')
  assert.equal(player(view(34,1)).next().op,'project')
  assert.deepEqual(launches,[args])
  assert.deepEqual(orders.map(t=>[t.stage,t.mode,t.round,t.before]),
    [['watchtower-project','finish',32,0],['watchtower-project','finish',34,1]])
})
test('visibility is checked again every turn without reading a result or hidden ledger',()=>{
  const {player,view,orders}=harness()
  for(const [round,known,trigger] of [[31,false,false],[32,true,false],[33,false,true],[34,true,false]]){
    const x=view(round,0)
    x.units.push({side:1,hp:10,known})
    assert.equal(player(x).next(x).kind,trigger?'economy':'source')
  }
  assert.equal(orders.length,1)
})
test('optional standalone export keeps the signed opening weights and installed menu opt-in',()=>{
  const base=original(),{js,html}=embed(base)
  const before=sandbox(base.kernel,'MistvaleShoal'),after=sandbox(js)
  const M={v1312Model:{},v1312Turn(){}}
  after.install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),base.m.hash)
  assert.equal(before.decide.toString(),after.decide.toString())
  assert.match(html,/largeModel:1313',T\('瞭望塔 · 工程收官'/)
  assert.doesNotMatch(html,/globalThis\.MistvaleShoal\./)
  assert.throws(()=>embed({...base,kernel:base.kernel.replace('g=shoalDeploy.launch','g=unexpected.launch')}))
})
