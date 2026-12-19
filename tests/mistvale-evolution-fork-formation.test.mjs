import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {formation,role} from '../scripts/mistvale-evolution-fork-formation.mjs'

function fixture(race,fn){
  const game=open({seed:135,size:3,races:[race,0],fog:'all'})
  try{
    const unit=type=>M.twilightUnit(game.view(),{side:0,type})
    const keep=roles=>{
      game.s.units=game.s.units.filter(u=>u.side||u.type==='leader'||roles.includes(role(M,u)))
    }
    const recruit=type=>({kind:'recruit',type,...M.recruitCells(game.view())[0]})
    return fn({game,unit,keep,recruit})
  }finally{game.dispose()}
}

test('all six armies can add a real ranged magic attack to a frontline and archers at the original cell',()=>{
  for(let race=0;race<6;race++)fixture(race,({game,unit,keep,recruit})=>{
    keep(['front','bow'])
    const v=game.view(),type=M.recruitTypes(v).find(t=>role(M,unit(t))==='bow')
    const a=recruit(type),copy=structuredClone({v,a})
    const {action,features}=formation(M,v,a)
    assert.deepEqual({v,a},copy)
    assert.deepEqual(action,{...a,type:action.type})
    assert.notEqual(action.type,a.type)
    assert.equal(features.from,'bow')
    assert.equal(features.to,'magic')
    assert.equal(features.before.magic,0)
    assert.equal(features.after.magic,1)
    assert.equal(features.reason,'vacancy')
    assert.equal(features.triosBefore,0)
    assert.equal(features.triosAfter,1)
    assert.equal(features.complete,true)
    if(race===2)assert.equal(action.type,'dryad')
    else assert.equal(features.heals,0)
    const money=game.s.gold[0]
    game.act(action)
    assert.equal(game.s.gold[0],money-features.cost)
    const created=game.s.units.at(-1)
    assert.equal(created.type,action.type)
    assert.equal(role(M,created),'magic')
    assert.ok(M.stats(created).attacks.some(w=>w.range==='ranged'&&w.magic&&w.reach>=2))
  })
})

test('roles follow actual attacks, not class IDs or labels',()=>{
  fixture(2,({unit})=>{
    assert.equal(role(M,unit('rootcaller')),'front')
    assert.equal(role(M,unit('dryad')),'magic')
    assert.equal(role(M,unit('briarbow')),'bow')
    assert.equal(role(M,{...unit('dryad'),hp:0}),null)
    assert.equal(role(M,{type:'leader',side:0,hp:10}),null)
  })
  fixture(3,({unit})=>{
    assert.equal(role(M,unit('boltguard')),'bow')
    assert.equal(role(M,unit('smith')),'front')
    assert.equal(role(M,unit('cinderseer')),'front')
  })
})

test('fill other gaps before duplicating a caster, retaining a natural order that already fills the gap',()=>{
  for(const gap of ['front','bow'])fixture(0,({game,keep,recruit})=>{
    keep(['front','bow','magic'].filter(k=>k!==gap))
    const v=game.view()
    const {features,action}=formation(M,v,recruit('mage'))
    assert.equal(features.to,gap)
    if(gap==='front')assert.equal(features.canScreen,true)
    assert.equal(formation(M,v,action),null)
    game.act(action)
  })
})

test('the roster and gold cap are binding, and an invalid recruit or cell is never repaired by guessing',()=>{
  fixture(0,({game,keep,recruit})=>{
    keep(['front','bow'])
    const v=game.view(),a=recruit('archer')
    v.gold[0]=16
    const cheap=formation(M,v,a)
    assert.equal(cheap.action.type,'priest')
    assert.equal(cheap.features.cost,16)
    assert.ok(cheap.features.heals>0)
    v.gold[0]=14
    assert.equal(formation(M,v,a),null)
    v.gold[0]=40
    for(const patch of [{kind:'hireHero'},{type:'runist'},{z:99},{x:-1}]){
      assert.equal(formation(M,v,{...a,...patch}),null)
    }
    v.units=v.units.filter(u=>u.type!=='leader'||u.side)
    assert.equal(formation(M,v,a),null)
  })
})

test('a full starting group and distant casters are counted separately without reading outside the public view',()=>{
  fixture(0,({game,recruit})=>{
    const s=game.view(),a=recruit('archer')
    const start=formation(M,s,a)
    assert.equal(start.features.reason,'balance')
    assert.equal(start.features.attackMagic,1)
    assert.equal(start.features.healingMagic,1)
    assert.equal(start.features.triosBefore,1)
    for(const u of s.units)if(!u.side&&role(M,u)==='magic')u.x+=10
    const hidden=new Proxy({},{get(){throw Error('Access outside public view')}})
    const api=Object.create(M)
    api.v4Visible=v=>{assert.equal(v,hidden);return s}
    const result=formation(api,hidden,a)
    assert.equal(result.features.before.magic,0)
    assert.equal(result.features.army.magic,2)
    assert.equal(result.features.reason,'vacancy')
    assert.equal(result.features.complete,true)
  })
})
