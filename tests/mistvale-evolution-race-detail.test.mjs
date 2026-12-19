import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {detail} from '../scripts/mistvale-evolution-race-detail.mjs'
const M=runtime()
const layouts={
  pincer:[[14,9,'infantry'],[16,11,'infantry'],'tidelance'],
  crossfire:[[14,7,'outrider'],[16,9,'rider'],'tidelance'],
  screen:[[14,7,'archer'],[16,8,'infantry'],'archer'],
  aura:[[14,7,'archer'],[17,7,'gryphon'],'tidelance'],
  volley:[[14,7,'archer'],[10,5,'archer'],'turtle']
}
function board(t,kind){
  const game=createFFA({seed:135,size:3,races:[0,4],townLimits:{actions:1,trade:1}})
  t.after(()=>game.dispose())
  const {s}=game,[one,two,target]=layouts[kind]
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,type,side=0)=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,mp:0})
  const a=add(...one),b=add(...two),foe=add(14,10,target,1)
  b.mp=kind==='volley'?4:M.stats(b).mp
  if(kind==='volley')s.commands[0].points=3
  return {game,a,b,foe,add}
}

// V13.12's actual setup moves in the cooperation fixtures. Use the game
// engine only for the single move and for the stationary exchange checks.
const moves={
  pincer:[14,11,'pincerTargets',13.37],crossfire:[15,9,'crossfireShots',2.88],
  screen:[14,8,'screenShots',3.84],aura:[15,7,'auraShots',3.77],
  volley:[13,7,'volleyTargets',0]
}
for(const [kind,[x,y,key,gain]] of Object.entries(moves))test(kind+' identifies a real local setup and its matched gain',t=>{
  const {game,b}=board(t,kind)
  const before=detail(M,game.view())
  assert.equal(before[key],0)
  assert.ok(game.act({kind:'move',id:b.id,x,y,z:0}))
  const s=game.view(),after=detail(M,s)
  assert.equal(after[key],1)
  assert.ok(Math.abs(after.allyGain-gain)<.01)
  if(kind==='screen'){
    assert.equal(before.counterRisk.toFixed(2),'14.46')
    assert.equal(after.counterRisk.toFixed(2),'10.63')
    assert.equal(after.bestNet-before.bestNet,after.allyGain)
    // In the same geometry, a magical ray ignores the front line.
    const magic={...s,units:s.units.map(u=>u.side&&u.type==='archer'?{...u,y:9,type:'mage'}:u)}
    const f=detail(M,magic)
    assert.ok(f.counterRisk>0)
    assert.equal(f.screenShots,0)
    assert.equal(f.allyGain,0)
  }else if(kind==='crossfire'){
    assert.equal(after.frontBow,1)
    assert.equal(after.groundEdge,15)
    assert.equal(after.safeDamage.toFixed(2),'19.36')
    assert.equal(after.counterRisk,0)
  }else if(kind==='volley'){
    const commands=s.commands.map(pool=>({...pool,used:true}))
    assert.equal(detail(M,{...s,commands}).volleyTargets,0)
  }
})

test('a true same-target trio needs three distinct ready non-leaders',t=>{
  const {game,add}=board(t,'screen')
  const mage=add(13,8,'mage')
  const f=detail(M,game.view())
  assert.equal(f.bowMagic,1)
  assert.equal(f.frontBow,0)
  assert.equal(f.trioTargets,0)
  add(14,9,'infantry')
  const x=detail(M,game.view())
  for(const key of ['mixedTargets','trioTargets','frontBow','frontMagic','bowMagic'])assert.equal(x[key],1)
  assert.equal(x.maxFocus,3)
  mage.acted=true
  const y=detail(M,game.view())
  assert.equal(y.trioTargets,0)
  assert.equal(y.frontBow,1)
  assert.equal(y.maxFocus,2)
})

test('unknown terrain blocks stationary sight without a tile read',t=>{
  const {game,add}=board(t,'screen')
  const v=game.view(),map=M.mapOf(v),m=map.layers[0],cell=m.w*8+14
  const fog=['0'.repeat(cell)+'1'+'0'.repeat(m.w*m.h-cell-1)]
  const tiles=m.tiles.slice()
  tiles[8]=new Proxy([...tiles[8]],{get(row,key){
    assert.notEqual(key,'14')
    return row[key]
  }})
  const denied=()=>assert.fail('unexpected path or combat query')
  const engine={...M,mapOf:()=>({...map,layers:[{...m,tiles}]}),forecast:denied,moves:denied}
  const shadow=detail(engine,{...v,fog})
  assert.equal(shadow.checked,0)
  assert.equal(shadow.maxFocus,0)
  add(14,8,'infantry',1)
  assert.deepEqual(detail(engine,{...game.view(),fog}),shadow)
  const hidden=10*m.w+14
  const mask=['0'.repeat(hidden)+'1'+'0'.repeat(m.w*m.h-hidden-1)]
  assert.equal(detail(M,{...v,fog:mask}).maxFocus,0)
})

test('an unseen guard on one of two possible rays cannot screen the open ray',t=>{
  const {game,add,a}=board(t,'screen')
  a.x=13
  add(13,9,'infantry',1)
  const v=game.view(),{w,h}=M.mapOf(v).layers[0],i=w*9+13
  assert.equal(detail(M,v).blockedShots,1)
  const fog=['0'.repeat(i)+'1'+'0'.repeat(w*h-i-1)]
  const x=detail(M,{...v,fog})
  assert.equal(x.maxFocus,1)
  assert.equal(x.blockedShots,0)
  const units=v.units.filter(u=>u.y!==9||u.x!==13)
  assert.deepEqual(x,detail(M,{...v,fog,units}))
})

test('outgoing physical shots respect enemy screens, magical shots ignore them',t=>{
  const {game,add,a}=board(t,'screen')
  add(14,9,'infantry',1)
  const v=game.view()
  assert.equal(detail(M,v).blockedShots,1)
  const mage={...v,units:v.units.map(u=>u.id===a.id?{...u,y:8,type:'mage'}:u)}
  assert.equal(detail(M,mage).blockedShots,0)
})

test('fixed finite portable fields, no writes, path search or more than four forecasts',t=>{
  const {game,add}=board(t,'screen')
  add(14,9,'infantry')
  add(13,8,'mage')
  add(13,10,'infantry',1)
  const v=game.view(),unchanged=JSON.stringify(v)
  let calls=0
  const engine={...M,moves(){assert.fail('unexpected search')},forecast(...args){
    calls++
    return M.forecast(...args)
  }}
  const x=detail(engine,v)
  assert.equal(x.checked,3)
  assert.ok(calls>=3&&calls<=4)
  assert.equal(Object.keys(x).length,25)
  assert.ok(Object.values(x).every(Number.isFinite))
  const portable=runInNewContext('('+detail.toString()+')')
  assert.deepEqual(structuredClone(portable(M,v)),x)
  assert.equal(JSON.stringify(v),unchanged)
  const idle=detail(M,{...v,side:1})
  assert.deepEqual(Object.keys(idle),Object.keys(x))
  assert.ok(Object.values(idle).every(z=>z===0))
})
