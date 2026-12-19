import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Script} from 'node:vm'
import {createFFA,M} from '../scripts/mistvale-free-for-all.mjs'
import {options,standalone,training} from '../scripts/mistvale-evolution-cairn-port-core.mjs'
import {complete,packet,probabilities} from '../scripts/mistvale-evolution-cairn-port-browser.mjs'
import {installDelta} from '../scripts/mistvale-evolution-delta-parity.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'

test('offense and defensive responses are independently selectable',()=>{
  for(const attack of ['base','raider']){
    assert.deepEqual(options(attack),{attack,defense:null})
    for(const defense of ['gather','brace','keep']){
      assert.deepEqual(options(attack+'+'+defense),{attack,defense})
    }
  }
  for(const name of ['raider+','brace','raider+toString','base+unknown','base+brace+keep']){
    assert.throws(()=>options(name))
  }
})

test('no model for offense alone and no outside runtime dependencies',()=>{
  const plain=training('raider')
  assert.equal(plain.weights.model,null)
  const guarded=training('raider+brace')
  assert.equal(guarded.source.split,'search')
  assert.equal(guarded.source.model,digest(guarded.weights.model))
  assert.deepEqual(plain.weights.intent,guarded.weights.intent)
  assert.deepEqual(plain.weights.shared,guarded.weights.shared)
  const source=standalone(guarded.weights)
  const api=new Script(source+'\n;MistvaleCairn').runInNewContext({},
    {contextCodeGeneration:{strings:false,wasm:false}})
  assert.deepEqual(Object.keys(api),['driver'])
  const driver=api.driver(M,{notify(){},fallback:()=>({next:()=>({kind:'end'})})})
  assert.equal(typeof driver,'function')
})

test('unknown treasure is outside the play area without leaking the item',()=>{
  const prior={tiles:['..']}
  const hidden=complete(prior)
  assert.deepEqual(hidden.treasure,{x:-1,y:-1,z:0})
  assert.equal(prior.treasure,undefined)
  const known={...prior,treasure:{x:1,y:0,z:0,item:'purse'}}
  assert.equal(complete(known),known)
})

test('native and neutral projections share only public units, supplies and legal moves',()=>{
  const g=createFFA({seed:1,races:[0,0],fog:'all',size:3})
  const adapter=installDelta(M)
  try{
    const v=g.view()
    v.config.seed=0
    const [full,neutral]=packet(M,adapter,v,g.side)
    assert.equal(neutral.v,full.v)
    assert.equal(neutral.routes,full.routes)
    assert.equal(neutral.v.gold[1],0)
    assert.ok(!('rng' in neutral.v))
    assert.equal(neutral.v.config.seed,0)
    assert.ok(neutral.v.units.every(u=>!u.side||M.explored(v,u)))
    assert.ok(neutral.layout.treasure)
    assert.equal(neutral.layout.treasure,full.layout.treasure)
    let unknown=0
    for(const [y,line] of full.layout.tiles.entries())for(const [x,tile] of [...line].entries()){
      const known=M.explored(v,{x,y,z:0})
      if(!known)unknown++
      assert.equal(neutral.layout.tiles[y][x],known?tile:'.')
    }
    assert.ok(unknown>0)
  }finally{adapter.close();g.dispose()}
})

test('raw model rounding cannot mask different actions, features or confidence thresholds',()=>{
  const a={action:{kind:'end'},votes:[{stage:'shelter',dead:.07656307113185591,hit:.3,x:{hp:20}}],changes:[]}
  const b=structuredClone(a)
  b.votes[0].dead=.0765630711318559
  assert.deepEqual(probabilities(a,b),[{i:0,k:'dead',expected:.07656307113185591,actual:.0765630711318559}])
  b.action.kind='move'
  assert.equal(probabilities(a,b),null)
  b.action.kind='end'
  b.votes[0].x.hp=19
  assert.equal(probabilities(a,b),null)
  b.votes[0].x.hp=20
  b.votes[0].hit=.301
  assert.equal(probabilities(a,b),null)
})
