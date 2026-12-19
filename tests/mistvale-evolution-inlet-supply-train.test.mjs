import assert from 'node:assert/strict'
import test from 'node:test'
import {choose,vector} from '../scripts/mistvale-evolution-inlet-supply-policy.mjs'
import {fixed,trial,count,compare,suggest,select} from '../scripts/mistvale-evolution-inlet-supply-train.mjs'
import {adapt} from '../scripts/mistvale-evolution-inlet-supply-flow.mjs'

const y=(win,hash,rounds=17,losses=8,actions=400)=>({win,hash,rounds,losses,actions,timeout:false})
const forbid=()=>{throw Error('Unpaid trial')}
const proxy=o=>new Proxy(o,{get:(t,k)=>k in t?t[k]:forbid()})
const seat=results=>({i:1,seat:0,results:proxy(results)})
test('A second attempt is not read or charged after success',()=>{
  const a=trial('line/guild',seat({base:y(false,'a'),line:y(true,'b')}))
  assert.equal(a.next,null)
  assert.equal(a.commands,400)
  assert.ok(a.found&&a.success)
  assert.equal(count([a]).tries,1)
})
test('Winning again with more losses does not stop a search for a strict improvement',()=>{
  const t=seat({base:y(true,'a'),guild:y(true,'b',16,9),line:y(true,'c',17,7)})
  const a=trial('guild/line',t),b=trial('line/guild',t)
  assert.deepEqual([a.found,a.success,a.next,a.commands],[false,true,'line',800])
  assert.deepEqual([b.found,b.success,b.next,b.commands],[true,true,null,400])
  const s=compare([{i:1,group:'polish',search:b,control:a}])
  assert.equal(s.polish.search.one,1)
  assert.equal(s.polish.control.one,0)
  assert.equal(s.polish.more,0)
  assert.equal(s.polish.less,0)
  assert.throws(()=>trial('guild/guild',t))
})
test('Same trace costs budget without giving credit twice',()=>{
  const t=seat({base:y(false,'a'),guild:y(false,'a'),line:y(false,'a')})
  const a=trial('guild/line',t)
  assert.equal(a.repeat,2)
  assert.equal(a.success,false)
  assert.equal(count([a]).tries,2)
})
function observation(){
  const empty=()=>new Proxy({},{get:(t,k)=>t[k]??0})
  return {rule:'leaders',race:1,invest:empty(),enlist:{x:empty(),stats:empty()},
    offers:{guild:{metrics:empty()},line:{metrics:empty()}},
    get results(){throw Error('No labels')},get paid(){throw Error('No future spending')}}
}
const weights=(n,values)=>values.map(v=>Array.from({length:n},(_,j)=>j===0?v:0))
test('Real play ignores results, original purchases and unavailable plans',()=>{
  const t=observation(),n=vector(t,'quote').length
  const model={mode:'quote',head:weights(n,[1,.75]),margin:.25}
  assert.equal(choose(model,t),'guild')
  t.offers.guild.metrics.failed=1
  assert.equal(choose(model,t),'line')
  t.offers.line.metrics.failed=1
  assert.equal(choose(model,t),'base')
})
test('Second proposal only uses the already purchased outcome and excludes it from retries',()=>{
  const t=observation(),n=vector(t,'quote').length
  Object.defineProperty(t,'results',{value:proxy({base:y(false,'a')})})
  const primary=weights(n,[1,0,0,0]),line=weights(n+8,[1,.5,.25,0])
  line[2][n+1]=1
  const model={rescue:{public:{primary,follow:{guild:line}}}}
  assert.equal(suggest(model,t,'public'),'guild')
  const prior={arm:'guild',y:y(false,'b')}
  assert.equal(suggest(model,t,'public',prior),'line')
  prior.y.timeout=true
  assert.equal(suggest(model,t,'public',prior),'caravan')
})
test('No promotion on timeouts, search method and fallback chosen separately',()=>{
  const row=(wins,timeout,net)=>({wins,timeout,net,noise:1})
  const entries=Object.fromEntries(['previous','public','replay',...fixed].map(k=>
    [k,{two:1,one:0,timeouts:0,repeat:0}]))
  const polish=structuredClone(entries)
  polish.replay.one=1
  entries['guild/caravan'].two=4
  const page={live:{base:row(10,2,0),quote:row(15,3,5)},offline:{polish,rescue:entries}}
  assert.equal(select([page]).player,'base')
  assert.equal(adapt([page,page]).reason,'collect')
  const out=adapt([page,page,page])
  assert.equal(out.search.polish,'replay')
  assert.equal(out.search.rescue,'guild/caravan')
  page.live.quote.timeout=2
  assert.equal(adapt([page,page,page]).player,'quote')
})
