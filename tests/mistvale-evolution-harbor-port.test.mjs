import assert from 'node:assert/strict'
import test from 'node:test'
import {Script} from 'node:vm'
import {renderJS,kernel} from '../scripts/mistvale-evolution-harbor-port.mjs'
import {enabled,plan} from '../scripts/mistvale-evolution-harbor-driver.mjs'

const stub=Array.from({length:3},()=>({n:43,mean:[.2,.5,.3],trees:Array.from({length:24},()=>[.6,.3,.1])}))
test('Harbor exports a classic isolated controller with no fixture, simulation or file access',()=>{
  const js=renderJS(stub),realm={}
  assert.doesNotMatch(js,/\b(import|export|require|process|workerData|fetch|WebSocket|XMLHttpRequest|document|readFileSync|winner|trainingRows|sampleIndex|traceHash|simulate|checkpoint|replay|retry)\b|\.(?:rng|seed)\b/i)
  new Script(js).runInNewContext(realm)
  assert.deepEqual(Object.keys(realm),['MistvaleHarbor'])
  const api=realm.MistvaleHarbor
  assert.ok(Object.isFrozen(api))
  assert.equal(typeof api.driver,'function')
  assert.deepEqual(Object.keys(api),['driver','enabled'])
  assert.equal(js.split(JSON.stringify(stub)).length,2)
  for(const sides of [2,3,4])for(const victory of ['leaders','eliminate'])for(const actions of [0,1,3]){
    const config={sides,victory,townLimits:{actions}}
    assert.equal(api.enabled(config),enabled(config))
    assert.equal(api.enabled(config),sides===2&&victory==='leaders'&&!actions)
  }
})
test('Harbor rejects malformed or enriched intent tables',()=>{
  assert.throws(()=>renderJS(stub.slice(1)))
  for(const invalid of [{n:42},{trees:[]},{mean:[NaN,.5,.5]},{observations:[]}]){
    const bad=structuredClone(stub)
    Object.assign(bad[1],invalid)
    assert.throws(()=>renderJS(bad))
  }
})
test('Harbor retains visible rays, scouting, order guard and unchanged alternate route',()=>{
  const js=kernel()
  for(const mark of ['checked(M,ctx,choose(','staged(masked(M),ctx,intent','ctx.fallback(',
    'publicVolley(M,c,live)','field.safe(u)&&field.safe(v)','M.sight(s,p,v,rows)',
    'enabled(live.config)?attack(live):base(live)','M.moves(v,u.id,false)',JSON.stringify(plan)])
    assert.ok(js.includes(mark),mark)
})
