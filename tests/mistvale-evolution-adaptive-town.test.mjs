import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {townAlternatives} from '../scripts/mistvale-evolution-adaptive-town.mjs'

const order=(op,type,fields)=>({kind:'economy',op,type,...fields})
const build=type=>order('build',type)
const capital=type=>order('capital',type)
const upgrade=(s,type,branch)=>order('upgrade',type,{index:M.economy.plotIndex(s,type),branch})

function fixture(t,townLimits){
  const game=open({seed:135,size:3,races:[0,1],fog:'all',townLimits,limit:5})
  t.after(()=>game.dispose())
  const f=game.s
  f.gold[0]=80
  for(const k of Object.keys(M.ecoStock(f)))M.ecoStock(f)[k]=40
  const view=()=>M.v4Visible(game.view())
  // Generate on a private observation. Validate each sibling independently
  // against the real board, where the fogged opponent still exists.
  function menu(a){
    const s=view(),before=structuredClone({s,a})
    const rows=townAlternatives(M,s,a)
    assert.deepEqual(townAlternatives(M,s,a),rows)
    assert.deepEqual({s,a},before)
    assert.ok(M.act(structuredClone(f),a))
    assert.equal(new Set(rows.map(r=>JSON.stringify(r.action))).size,rows.length)
    for(const {name,action,x} of rows){
      assert.ok(name)
      assert.notDeepEqual(action,a)
      assert.ok(Object.values(x).every(Number.isFinite))
      assert.ok(x.priority>=0&&x.priority<=1)
      assert.ok(M.act(structuredClone(f),action),JSON.stringify(action))
    }
    return rows
  }
  return {game,f,view,menu}
}

test('The first market upgrade prioritizes the other branch and prices its incremental yield',t=>{
  const {game,f,menu,view}=fixture(t)
  assert.ok(game.act(build('market')))
  const a=upgrade(f,'market',1),b=upgrade(f,'market',2)
  const [alt]=menu({...a,level:2})
  assert.equal(alt.name,'branch')
  assert.deepEqual(alt.action,b)
  assert.equal(alt.x.yield_gold,0)
  assert.equal(alt.x.yield_gem,1)
  assert.equal(alt.x.cost_stone,M.economy.quote(f,b).cost.stone)
  assert.deepEqual(menu(b)[0].action,a)
  M.ecoStock(f).stone=0
  assert.ok(menu(a).every(r=>r.action.index!==a.index))
  assert.deepEqual(townAlternatives(M,view(),b),[])
  M.ecoStock(f).stone=40
  assert.ok(game.act(a))
  assert.ok(game.act(capital('guild')))
  assert.ok(menu(order('upgrade','market',{index:a.index})).every(r=>r.action.index!==a.index))
  assert.deepEqual(townAlternatives(M,view(),b),[])
})

test('The first capital route has both alternatives, with no switching after specialization',t=>{
  const {game,menu}=fixture(t)
  for(const type of ['market','mill','quarry'])assert.ok(game.act(build(type)))
  const a=capital('citadel')
  const rows=menu(a)
  assert.deepEqual(rows.map(r=>r.action),[capital('haven'),capital('guild')])
  assert.ok(rows.every(r=>r.name==='capital'))
  assert.equal(rows[1].x.yield_gold,4)
  assert.equal(rows[1].x.yield_wood,0)
  assert.ok(game.act(a))
  assert.deepEqual(menu(a),[])
})

test('Development excludes unexplored plots and respects shared construction quotas',t=>{
  const {game,view,menu}=fixture(t,{build:1})
  const a=build('mill')
  assert.ok(menu(a).some(r=>r.action.type==='market'))
  const s=view(),map=M.mapOf(s)
  const p=map.economy.plots[M.economy.plotIndex(s,'market')]
  const i=p.y*map.layers[0].w+p.x
  s.fog[0]=s.fog[0].slice(0,i)+'1'+s.fog[0].slice(i+1)
  assert.ok(!M.explored(s,p))
  assert.ok(townAlternatives(M,s,a).every(r=>r.action.type!=='market'))
  assert.deepEqual(townAlternatives(M,s,build('market')),[])
  assert.ok(game.act(a))
  assert.deepEqual(townAlternatives(M,view(),build('market')),[])
  assert.deepEqual(townAlternatives(M,view(),capital('haven')),[])
})

test('Hiring uses only available public templates and the real discounted prices',t=>{
  const {game,f,view,menu}=fixture(t)
  const a={kind:'hireHero',hero:'odan'}
  assert.deepEqual(townAlternatives(M,view(),a),[])
  assert.ok(game.act(build('hall')))
  assert.ok(game.act(upgrade(f,'hall',1)))
  f.gold[0]=15
  f.hired=['bran']
  const rows=menu(a)
  const offers=M.heroOffers(view()).filter(o=>!o.reason&&o.id!==a.hero)
  assert.ok(offers.length>1)
  assert.deepEqual(rows.map(r=>r.action.hero).sort(),offers.map(o=>o.id).sort())
  for(const {action,x} of rows){
    const offer=offers.find(o=>o.id===action.hero)
    assert.equal(x.price,offer.cost.gold)
    assert.equal(x.reserve,15-x.price)
    assert.notEqual(action.hero,'bran')
  }
  const s=view()
  for(const k of ['seed','rng'])Object.defineProperty(s,k,{get:()=>assert.fail(k)})
  const guarded=Object.create(M)
  guarded.heroOffers=v=>M.heroOffers(v).map(o=>{
    for(const k of ['variation','quality','rank','perks','traits'])
      Object.defineProperty(o,k,{get:()=>assert.fail(k)})
    return o
  })
  assert.deepEqual(townAlternatives(guarded,s,a),rows)
})

test('Bonds stay on the same hero and can restore the native attack on a later turn',t=>{
  const {game,f,view,menu}=fixture(t)
  const leader=f.units.find(u=>!u.side&&u.type==='leader')
  const a={kind:'bond',id:leader.id,type:'infantry',branch:0}
  const b={...a,type:'archer'}
  assert.ok(menu(a).some(r=>r.action.type===b.type&&r.action.id===a.id))
  assert.ok(game.act(a))
  assert.deepEqual(townAlternatives(M,view(),b),[])
  f.round++
  const restore=menu(b).find(r=>r.name==='restore')
  assert.deepEqual(restore.action,{...a,type:null})
  leader.acted=true
  assert.deepEqual(townAlternatives(M,view(),b),[])
})

test('Promotion changes only the same eligible unit’s branch and rejects out-of-turn commands',t=>{
  const {f,view,menu}=fixture(t)
  const u=f.units.find(u=>!u.side&&u.type==='archer')
  const a={kind:'promote',id:u.id,branch:2}
  assert.deepEqual(townAlternatives(M,view(),a),[])
  u.xp=M.stats(u).xp
  assert.deepEqual(menu(a).map(r=>r.action),[{...a,branch:1}])
  const s=view()
  for(const override of [{side:1},{phase:'won'},{units:[{...u,side:1}]},{units:[{...u,hp:0}]}])
    assert.deepEqual(townAlternatives(M,{...s,...override},a),[])
  for(const invalid of [null,{...a,branch:3},{kind:'end'},order('sell','gem')])
    assert.deepEqual(townAlternatives(M,s,invalid),[])
})

test('Substitute courses keep the trainee and slot, and paid levels share the training limit',t=>{
  const {game,f,view,menu}=fixture(t,{train:1})
  assert.ok(game.act(build('academy')))
  const u=f.units.find(u=>!u.side&&u.type==='leader')
  M.gainHeroXP(u,100)
  const course=order('train','vigor',{id:u.id})
  const rows=menu(course)
  assert.ok(rows.length)
  for(const {action} of rows){
    assert.equal(action.id,u.id)
    assert.equal(M.economy.quote(f,action).slot,M.economy.quote(f,course).slot)
  }
  const level={kind:'levelHero',id:u.id,method:'xp'}
  assert.deepEqual(menu(level).map(r=>r.action),[{...level,method:'resources'}])
  assert.ok(game.act(course))
  assert.deepEqual(menu(level),[])
  assert.deepEqual(townAlternatives(M,view(),course),[])
})
