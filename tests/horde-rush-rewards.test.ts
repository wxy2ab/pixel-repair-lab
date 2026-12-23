import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { Mesh, InstancedBufferGeometry } from 'three'
import { ACHIEVEMENTS, readAchievements } from '../games/horde-rush/achievements'
import { changeWardrobe, equippedLivery, pendingRewards, readWardrobe, REWARDS, slots } from '../games/horde-rush/rewards'
import { aura, battleLivery, dress, flourish } from '../src/web/minigames/horde-rush/wardrobe'
import { Fx } from '../src/web/minigames/horde-rush/fx'
import type { Shapes } from '../src/web/minigames/horde-rush/models'

const storage = new Map<string,string>()
const local = { getItem:(k:string)=>storage.get(k) ?? null, setItem:(k:string,v:string)=>storage.set(k,v) }
Object.defineProperty(globalThis,'localStorage',{value:local, configurable:true})
Object.defineProperty(globalThis,'location',{value:{protocol:'https:'}, configurable:true})
const all = () => ({...readAchievements(), unlocked:Object.fromEntries(ACHIEVEMENTS.map((a,i)=>[a.id,10+i]))})

test('every award, including each older unlock, grants a unique wearable reward',()=>{
  storage.clear()
  assert.deepEqual(REWARDS.map(r=>r.id).sort(), ACHIEVEMENTS.map(a=>a.id).sort())
  for (const lang of ['zh','en'] as const) assert.equal(new Set(REWARDS.map(r=>r.title[lang])).size,100)
  const book = all(), original = JSON.stringify(book)
  assert.equal(pendingRewards(book),100)
  for (const r of REWARDS) {
    changeWardrobe(book,'claim',r.id)
    changeWardrobe(book,'equip',r.id)
    assert.equal(equippedLivery(book)[r.slot],r)
  }
  assert.equal(pendingRewards(book),0)
  assert.equal(readWardrobe(book).equipped.length,10)
  for (const slot of Object.keys(slots)) assert.equal(REWARDS.filter(r=>r.slot===slot).length,10)
  assert.equal(JSON.stringify(book),original)
})

test('locks, same-slot replacements, unequip, duplicate claims and offline isolation',()=>{
  storage.clear()
  const book = {...readAchievements(),unlocked:{departure:1,brave:2,whole:3}}
  changeWardrobe(book,'equip','departure')
  changeWardrobe(book,'claim','letter')
  assert.deepEqual(readWardrobe(book),{claimed:[],equipped:[]})
  changeWardrobe(book,'claim-all')
  changeWardrobe(book,'claim-all')
  assert.equal(readWardrobe(book).claimed.length,3)
  for (const id of ['departure','whole','brave']) changeWardrobe(book,'equip',id)
  assert.deepEqual(readWardrobe(book).equipped,['whole','brave'])
  changeWardrobe(book,'unequip','whole')
  assert.deepEqual(readWardrobe(book).equipped,['brave'])
  location.protocol = 'file:'
  assert.equal(pendingRewards(book),3)
  location.protocol = 'https:'
  assert.equal(pendingRewards(book),0)
  const old = {...book,runs:{}}
  local.setItem('horde-rush:web:awards-v1',JSON.stringify(old))
  Object.defineProperty(globalThis,'document',{value:{documentElement:{dataset:{game:'arcade'}}},configurable:true})
  try {
    assert.deepEqual(battleLivery(),{})
    document.documentElement.dataset.game = 'horde-rush'
    assert.deepEqual(battleLivery(),equippedLivery(book))
  } finally { Reflect.deleteProperty(globalThis,'document') }
})

test('all 80 material sets preserve the original mesh data and have visibly distinct palettes',()=>{
  const original:Shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/horde-rush/sculpts.generated.json',import.meta.url),'utf8'))
  assert.equal(dress(original,{}),original)
  for (const slot of Object.keys(slots).filter(s=>s!=='aura' && s!=='kill')) {
    const source = Object.values(original[slot]).flat()
    const palette = (model:Shapes) => Object.values(model[slot]).flat().map(p=>p.color).join(',')
    const signatures = new Set([palette(original)])
    for (const r of REWARDS.filter(r=>r.slot===slot)) {
      const copy = dress(original,{[slot]:r})
      assert.equal(copy.grunt,original.grunt)
      Object.values(copy[slot]).flat().forEach((part,i)=>{
        assert.equal(part.xyz,source[i].xyz)
        assert.equal(part.faces,source[i].faces)
        if(source[i].color===0xff00ff) assert.equal(part.color,0xff00ff)
      })
      signatures.add(palette(copy))
    }
    assert.equal(signatures.size,11,slot)
  }
})

test('ten auras and ten kill effects use existing batches, respect reduced motion and expire',()=>{
  const fx = new Fx()
  for (const item of REWARDS) {
    if(item.slot==='aura') {
      fx.open(); aura(fx,item,1,2,false); fx.close(.1)
      assert.ok(fx.group.children.some(o=>(o as Mesh<InstancedBufferGeometry>).geometry.instanceCount>0))
      assert.equal(fx.count,0)
    }
    if(item.slot==='kill') {
      fx.open(); flourish(fx,item,0,1,2,true); fx.close(.1)
      assert.equal(fx.count,1)
      fx.open(); fx.close(1)
      flourish(fx,item,0,1,2,false)
      assert.ok(fx.count>1 && fx.count<=8)
      fx.open(); fx.close(1)
      assert.equal(fx.count,0)
    }
  }
  fx.dispose()
})
