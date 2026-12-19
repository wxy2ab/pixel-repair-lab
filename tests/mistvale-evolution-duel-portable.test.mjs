import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {root,packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {duelMenu} from '../scripts/mistvale-evolution-duel-menu.mjs'
import {offer,tracker} from '../scripts/mistvale-evolution-duel-offer.mjs'
import {portable} from '../scripts/mistvale-evolution-duel-portable.mjs'

const M=runtime(),source=portable()
function toolkit(native=false){
  const sandbox=native?{structuredClone}:{}
  const code='Math.random=()=>{throw Error("Forbidden random draw")}\n'+source
  return runInNewContext(code,sandbox,{contextCodeGeneration:{strings:false,wasm:false}})
}
function frame(g,mask=true){
  // FFA initializes a map's guardian species on first use. This is a
  // host-side operation; the model gets no readable random information.
  M.wildUnits(g.s)
  const v=g.view()
  if(!mask){
    v.config.seed=0
    return v
  }
  for(const [object,key] of [[v,'rng'],[v,'seed'],[v.config,'seed'],[v.eco,'rng']]){
    Object.defineProperty(object,key,{enumerable:true,get(){assert.fail('Read private '+key)}})
  }
  return v
}

test('standalone expression can be embedded twice, without host imports, global edits or shared trackers',()=>{
  assert.equal(source,portable())
  assert.doesNotMatch(source,/\b(?:import|export|require|process|eval)\b|<\/script/i)
  const sandbox={}
  const [a,b]=runInNewContext('['+source+','+source+']',sandbox)
  assert.deepEqual(Object.keys(sandbox),[])
  assert.deepEqual(Object.keys(a),['offer','tracker','duelMenu'])
  const t=a.tracker()
  t.checked=16
  assert.equal(a.offer(null,null,null,t),null)
  assert.deepEqual(structuredClone(a.tracker()),tracker())
  assert.deepEqual(structuredClone(b.tracker()),tracker())
})

test('bare VM clone and native clone preserve the online counter and stopping rule',t=>{
  t.after(installKnownForts(M))
  const g=open({seed:135,size:3,races:[0,4]})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,type,side=0)=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,mp:1})
  const a=add(14,7,'archer'),b=add(14,9,'archer',1)
  add(13,8,'sunwing')
  const v=frame(g),reference=frame(g,false),save=g.snapshot()
  const action={kind:'attack',id:a.id,target:b.id,attack:0}
  const original=tracker(),copies=[toolkit(),toolkit(true)].map(api=>({api,state:api.tracker()}))
  for(let j=0;j<18;j++){
    const expected=offer(M,reference,action,original)
    for(const {api,state} of copies){
      assert.deepEqual(structuredClone(api.offer(M,v,action,state)),expected)
      assert.deepEqual(structuredClone(state),original)
    }
    if(j<2||j>=16)assert.equal(expected,null)
    else assert.ok(expected)
  }
  assert.equal(original.checked,16)
  assert.deepEqual(g.snapshot(),save)
})

for(const [i,offset] of [[4,1177],[34,908],[89,921]])test('training 7-'+i+' real action sequence and offer match the browser expression',t=>{
  const file=join(root,'training/mistvale/evolution/river/stage-000007/search/'+i+'.json.gz')
  if(!existsSync(file))return t.skip('Optional training archive missing')
  t.after(installKnownForts(M))
  const {row}=packed(file),g=open(row.config)
  t.after(()=>g.dispose())
  const expected=tracker(),api=toolkit(),observed=api.tracker()
  let count=0,decisions=0
  for(let j=0;j<=offset;j++){
    const [seat,round,action]=row.trace[j]
    assert.equal(g.side,seat)
    assert.equal(g.s.round,round)
    if(seat===row.seat&&j>=offset-30){
      const v=frame(g),reference=frame(g,false),prior=g.snapshot()
      const a=offer(M,reference,action,expected),b=api.offer(M,v,action,observed)
      assert.deepEqual(structuredClone(b),a)
      assert.deepEqual(structuredClone(observed),expected)
      assert.equal(JSON.stringify(a),JSON.stringify(b))
      count++
      if(a)decisions++
      if(j===offset){
        assert.ok(a)
        assert.equal(a.original.kind,'skill')
        assert.equal(Object.keys(a.context).length,91)
        assert.equal(Object.keys(a.features).length,38)
        assert.deepEqual(structuredClone(api.duelMenu(M,v,action)),duelMenu(M,reference,action))
        const native=toolkit(true)
        assert.deepEqual(structuredClone(native.offer(M,v,action,native.tracker())),offer(M,reference,action,tracker()))
      }
      assert.deepEqual(g.snapshot(),prior)
    }
    if(j<offset)g.act(action)
  }
  assert.ok(count>1)
  t.diagnostic(count+' commands, '+decisions+' offers')
})
