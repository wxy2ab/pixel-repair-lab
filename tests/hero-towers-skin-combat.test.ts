import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, PerspectiveCamera, Vector3 } from 'three'
import { HERO_WEAPONS } from '../src/web/minigames/hero-towers/heroArmory'
import { TOWER_WEAPONS } from '../src/web/minigames/hero-towers/towerArmory'
import { REWARDS, REWARD_BY_ID, SKIN_THEMES, isLegendary, skinTheme } from '../src/web/minigames/hero-towers/rewards'
import { BattleVfx } from '../src/web/minigames/hero-towers/vfx'

const camera = new PerspectiveCamera()
camera.position.set(0,20,12)
camera.lookAt(0,0,0)
camera.updateMatrixWorld()
const beat = 1/30
const at = new Vector3(2,1,-3)
const knight = REWARD_BY_ID.get('clears-1')!, dragon = REWARD_BY_ID.get('clears-80')!
const rocket = REWARD_BY_ID.get('endlessGreatRun-3')!
const skins = REWARDS.filter(r=>r.kind==='hero' || r.kind==='tower')
const ribbons = (fx:BattleVfx) => fx.group.children.filter(o=>o!==fx.director.container && o!==fx.weapons?.motifs.group)
const drawn = (fx:BattleVfx) => ribbons(fx).filter(o=>o.visible).length
const alive = (fx:BattleVfx) => [...fx.director.systems.values()].reduce((n,s)=>n+s.activeCount,0)
function batch(fx:BattleVfx) {
  const mesh = fx.group.getObjectByName('skin-motifs')
  assert.ok(mesh instanceof Mesh)
  return mesh
}

test('every skin has a distinct bilingual weapon and a different theme from its siblings',()=>{
  assert.equal(SKIN_THEMES.length,6)
  assert.equal(skins.filter(r=>r.hero).length,36)
  assert.equal(skins.filter(r=>r.tower).length,36)
  assert.equal(REWARDS.filter(isLegendary).length,25)
  assert.equal(skins.filter(isLegendary).length,25)
  const weapons = skins.map(s=>{
    const names = s.hero ? HERO_WEAPONS[s.hero] : TOWER_WEAPONS[s.tower!]
    const weapon = names?.[s.variant]
    assert.ok(weapon && weapon.zh.trim() && weapon.en.trim(),s.id)
    assert.notEqual(weapon.zh,weapon.en,s.id)
    const siblings = skins.filter(r=>r.hero===s.hero && r.tower===s.tower)
    assert.equal(siblings.length,s.hero ? 6 : 2,s.id)
    assert.equal(new Set(siblings.map(skinTheme)).size,siblings.length,s.id)
    assert.ok(SKIN_THEMES[skinTheme(s)],s.id)
    return weapon
  })
  for (const lang of ['zh','en'] as const) assert.equal(new Set(weapons.map(w=>w[lang])).size,72)
})

test('all equipped skins route spells, launches, hits and swings to their own motif, palette and rarity',t=>{
  const fx = new BattleVfx()
  t.after(()=>fx.dispose())
  for (const skin of skins) {
    if (skin.hero) fx.equipWeapons(skin)
    else fx.equipWeapons(undefined,{[skin.tower!]:skin})
    const w = fx.weapons!
    assert.equal(w.hero ?? w.tower(skin.tower),skin)
    const play = t.mock.method(w.motifs,'play')
    const theme = skinTheme(skin), elite = isLegendary(skin)
    w.cast(skin,2,-3,6,.8,1)
    fx.update(beat,camera)
    assert.ok(batch(fx).geometry.drawRange.count>0,skin.id)
    assert.equal(drawn(fx),[elite?5:3,elite?6:4,2,3,5,4][theme],skin.id)
    assert.equal(fx.director.systems.get('shard')!.activeCount>0,theme===1,skin.id)
    assert.equal(fx.director.systems.get('ray')!.activeCount>0,elite,skin.id)
    fx.clear()
    w.fire(skin,at,.8)
    w.impact(skin,2,1,-3,8)
    w.slash(skin,at,.8,1,true)
    fx.update(beat,camera)
    assert.equal(drawn(fx),skin.hero==='beastcaller' ? 3 : elite ? 2 : 1,skin.id)
    assert.ok(alive(fx)>0)
    const calls = play.mock.calls.map(c=>c.arguments)
    assert.deepEqual(calls.map(a=>a[2]),['cast','shot','hit','slash'])
    for (const args of calls) {
      assert.deepEqual(args.slice(0,2),[theme,elite],skin.id)
      assert.equal(args[8],skin.colors,skin.id)
    }
    assert.equal(calls[0][6],elite ? 3 : 2.55)
    assert.equal(calls[2][6],1.5)
    assert.equal(calls[3][9],true)
    fx.clear()
  }
})

test('legendary orbits share five reusable ribbons, with a separate lifetime from the main projectile',t=>{
  const fx = new BattleVfx()
  t.after(()=>fx.dispose())
  fx.equipWeapons(dragon)
  const w = fx.weapons!
  function volley(start:number) {
    for (let i=0;i<3;i++) {
      for (let id=start;id<start+12;id++) w.follow(dragon,id,new Vector3(id,1,i),i*beat,.7,beat)
      fx.update(beat,camera)
    }
  }
  w.follow(knight,0,at,1,0,beat)
  w.follow(dragon,1,at,1,0,0)
  assert.equal(ribbons(fx).length,0)
  volley(0)
  assert.equal(drawn(fx),5)
  fx.shot(0,'arrow',at,null,beat,dragon)
  fx.shot(0,'arrow',new Vector3(3,1,-3),null,beat,dragon)
  assert.equal(drawn(fx),6)
  for (let id=0;id<12;id++) w.land(id)
  fx.update(.5,camera)
  assert.equal(drawn(fx),1)
  fx.landed(0)
  fx.update(.5,camera)
  assert.equal(drawn(fx),0)
  volley(12)
  assert.equal(drawn(fx),5)
  assert.equal(ribbons(fx).length,6)
  fx.equipWeapons(knight)
  fx.update(.5,camera)
  assert.equal(drawn(fx),0,'changing weapons must release in-flight orbits')
})

test('tower bursts and casts have independent budgets, never throttling heroes or refilling on pause',t=>{
  const fx = new BattleVfx()
  t.after(()=>fx.dispose())
  fx.equipWeapons(knight,{rocket})
  const w = fx.weapons!
  const play = t.mock.method(w.motifs,'play')
  function barrage() {
    play.mock.resetCalls()
    for (let i=0;i<10;i++) {
      w.fire(rocket,at,0)
      w.impact(rocket,i,1,0)
      w.slash(rocket,at,0,1,false)
      w.cast(rocket,i,0,2)
    }
    const casts = play.mock.calls.filter(c=>c.arguments[2]==='cast').length
    return [play.mock.callCount()-casts,casts]
  }
  assert.deepEqual(barrage(),[20,3])
  fx.update(0,camera)
  assert.deepEqual(barrage(),[0,0])
  w.fire(knight,at,0)
  w.impact(knight,0,1,0)
  w.slash(knight,at,0,1,false)
  w.cast(knight,0,0,2)
  assert.equal(play.mock.callCount(),4)
  fx.update(.25,camera)
  assert.deepEqual(barrage(),[11,1])
  fx.clear()
  assert.deepEqual(barrage(),[20,3])
})

test('reduced motion preserves the weapon motif but omits its particle and ribbon layers',t=>{
  const fx = new BattleVfx()
  t.after(()=>fx.dispose())
  fx.equipWeapons(dragon)
  const w = fx.weapons!
  fx.reduced=true
  w.fire(dragon,at,0)
  w.impact(dragon,0,1,0)
  w.slash(dragon,at,0,1,false)
  w.cast(dragon,0,0,2)
  w.follow(dragon,1,at,1,0,beat)
  fx.update(beat,camera)
  assert.ok(w.motifs.reduced && batch(fx).visible)
  assert.equal(alive(fx),0)
  assert.equal(ribbons(fx).length,0)
  fx.update(1,camera)
  assert.equal(batch(fx).visible,false)
  fx.reduced=false
  w.cast(dragon,0,0,2)
  fx.update(beat,camera)
  assert.ok(!w.motifs.reduced && drawn(fx)>0 && alive(fx)>0)
})

test('clearing keeps the loadout, while switching and disposing detach and free the old mesh',()=>{
  const fx = new BattleVfx()
  fx.equipWeapons()
  assert.equal(fx.weapons,undefined)
  fx.equipWeapons(dragon,{rocket})
  const w = fx.weapons!
  assert.equal(w.tower('archer'),undefined)
  assert.equal(w.tower('rocket'),rocket)
  const mesh = batch(fx)
  let disposed=0
  mesh.geometry.addEventListener('dispose',()=>disposed++)
  mesh.material.addEventListener('dispose',()=>disposed++)
  w.cast(dragon,0,0,2)
  fx.update(beat,camera)
  fx.clear()
  assert.equal(fx.weapons,w)
  assert.equal(batch(fx).geometry.drawRange.count,0)
  assert.equal(alive(fx)+drawn(fx),0)
  assert.equal(disposed,0)
  fx.equipWeapons(undefined,{rocket})
  assert.equal(w.motifs.group.parent,null)
  assert.equal(disposed,2)
  assert.notEqual(batch(fx),mesh)
  fx.dispose()
  assert.equal(fx.weapons,undefined)
  assert.equal(fx.group.getObjectByName('skin-motifs'),undefined)
})
