import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {hero} from '../scripts/mistvale-evolution-fork-hero.mjs'

function setup(t){
  const game=open({seed:135,races:[0,2],size:3,mode:'war',fog:'all'})
  t.after(()=>game.dispose())
  const recruit={kind:'recruit',type:'archer',...M.recruitCells(game.view())[0]}
  const hall={kind:'economy',op:'build',type:'hall'}
  assert.equal(hero(M,game.view(),recruit),null)
  game.act(hall)
  return {game,recruit}
}

test('From one checkpoint the original recruitment and its hero replacement both execute and pay the quoted price',t=>{
  const {game,recruit}=setup(t)
  const site=game.s.eco.sites.find(b=>b?.type==='hall'&&b.side===0)
  Object.assign(site,{level:2,branch:1})
  game.s.hired=M.heroOffers(game.view()).map(o=>o.id).filter(id=>id!=='corven')
  const saved=game.snapshot(),v=game.view(),original=structuredClone(v)
  const {action,features:f}=hero(M,v,recruit)
  assert.deepEqual(v,original)
  assert.deepEqual(action,{kind:'hireHero',hero:'corven'})
  assert.equal(f.direction,action.kind)
  const offer=M.heroOffers(v).find(o=>o.id===action.hero)
  assert.equal(offer.discount,2)
  assert.deepEqual(f.cost,offer.cost)
  game.act(recruit)
  assert.equal(game.s.gold[0],v.gold[0]-f.originalCost.gold)
  game.restore(saved)
  game.act(action)
  assert.equal(game.s.gold[0],f.reserve)
  assert.equal(f.saving,f.originalCost.gold-f.cost.gold)
  for(const [k,n] of Object.entries(v.eco.stocks[0]))
    assert.equal(game.s.eco.stocks[0][k],n-(f.cost[k]??0))
  const u=game.s.units.at(-1)
  assert.equal(u.hero.id,action.hero)
  assert.equal(u.type,f.type)
  assert.ok(u.acted)
  assert.equal(f.art,'art_corven')
  assert.ok(M.abilities(u).includes(f.art))
  assert.equal(M.skillCost(f.art),f.sp)
  assert.equal(hero(M,game.view(),{...recruit,...M.recruitCells(game.view())[0]}),null)
})

test('Invalid originals, unaffordable material costs and blocked or unknown ramparts produce no edits',t=>{
  const {game,recruit}=setup(t)
  const v=game.view()
  for(const action of [null,{kind:'end'},{...recruit,type:'leader'},{...recruit,x:-1},{...recruit,z:9},
    {kind:'hireHero',hero:'missing'}])assert.equal(hero(M,v,action),null)
  for(const patch of [{side:1},{phase:'lost'},{eco:null},{gold:[1]}])
    assert.equal(hero(M,{...v,...patch},recruit),null)
  assert.equal(hero({...M,explored:()=>false},v,recruit),null)
  assert.equal(hero({...M,recruitCells:()=>[]},v,recruit),null)
  for(const k in v.eco.stocks[0])v.eco.stocks[0][k]=0
  assert.equal(hero(M,v,recruit),null)
})

test('A replacement for a hire occupies the same rampart, keeps all materials and needs no hero skill',t=>{
  const {game}=setup(t),v=game.view()
  const hire={kind:'hireHero',hero:'corven'}
  const offer=M.heroOffers(v).find(o=>o.id===hire.hero)
  const {action,features:f}=hero(M,v,hire)
  assert.equal(f.direction,'recruit')
  assert.ok(f.guard||f.ranged)
  assert.deepEqual(action,{kind:'recruit',type:f.type,...offer.cell})
  assert.equal(f.art,null)
  assert.equal(f.sp,0)
  assert.deepEqual(f.originalCost,offer.cost)
  game.act(action)
  const u=game.s.units.at(-1)
  assert.ok(!u.hero)
  assert.equal(u.type,action.type)
  assert.deepEqual(game.s.eco.stocks[0],v.eco.stocks[0])
  assert.equal(game.s.gold[0],f.reserve)
  assert.equal(f.cost.gold,M.stats(u).cost)
})

test('Browser-sized function never asks for a random stream or rolled preview and respects disabled shop entries',t=>{
  const {game,recruit}=setup(t),v=game.view()
  const expected=hero(M,v,recruit)
  const forbid=()=>{throw Error('private field')}
  for(const k of ['seed','rng'])Object.defineProperty(v,k,{get:forbid})
  const adapter={...M,heroOffers:s=>{
    assert.equal(s.seed,0)
    return M.heroOffers(s).map(o=>{
      for(const key of ['rank','quality','perks','variation','traits'])Object.defineProperty(o,key,{get:forbid})
      return o
    })
  }}
  const portable=runInNewContext('('+hero.toString()+')')
  assert.deepEqual(structuredClone(portable(adapter,v,recruit)),expected)
  v.hired=[...(v.hired??[]),expected.action.hero]
  assert.notEqual(hero(adapter,v,recruit).action.hero,expected.action.hero)
  assert.equal(hero(adapter,v,expected.action),null)
})

test('A shortage of screens or ranged troops breaks the tradeoff on the public roster',t=>{
  const {game}=setup(t),v=game.view()
  const a={kind:'hireHero',hero:'corven'}
  const limited={...M,recruitTypes:()=>['infantry','archer']}
  for(const [type,want] of [['infantry','archer'],['archer','infantry']]){
    const units=v.units.map(u=>u.side||u.type==='leader'?u:{...u,type,branch:0})
    const {action}=hero(limited,{...v,units},a)
    assert.equal(action.type,want)
  }
})
