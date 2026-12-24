import assert from 'node:assert/strict'
import test from 'node:test'
import { Commander, playOut } from '../src/web/minigames/dragon-claw/commander'
import { Battle } from '../src/web/minigames/dragon-claw/engine'
import { campaignLevel } from '../src/web/minigames/dragon-claw/campaign'
import { GENERALS, generalFor } from '../src/web/minigames/dragon-claw/generals'
import { AIDS, BUILDS, RESEARCH, RESORTS, SKILLS, UNITS } from '../src/web/minigames/dragon-claw/content'
import { SLOTS, HONORS, claim, createJournal, equip, mapSecret, missionReward, observe, readBook, settleHonors } from '../src/web/minigames/dragon-claw/honors'
import { Kit, type Shapes } from '../src/web/minigames/dragon-claw/kit'
import sculpts from '../src/web/minigames/dragon-claw/sculpts.generated.json'
import { pathsOf, tell } from '../src/web/minigames/dragon-claw/paths'
import { dragonFin, readRegalia, regaliaParts, uniform } from '../src/web/minigames/dragon-claw/wardrobe'
import { exhibitParts } from '../games/dragon-claw/Exhibit'
import { ROSTER } from '../games/dragon-claw/roster'

test('collection lists every commander and definition exactly once, with complete bilingual descriptions', () => {
  const ids = [
    ...UNITS.map(u=>'unit:'+u.id), ...BUILDS.map(b=>'build:'+b.id),
    'build:core0','build:core1','build:bastion0','build:bastion1',
    ...RESEARCH.map(t=>'tech:'+t.id),
    ...[...AIDS,...SKILLS,...RESORTS].map(s=>'order:'+s.id),
    ...GENERALS.map(g=>'general:'+g.id),
  ]
  assert.deepEqual(ROSTER.map(e=>e.id).sort(), ids.sort())
  for (const entry of ROSTER) {
    for (const text of [entry.name,entry.role,entry.counter,...entry.facts]) assert.ok(text.zh && text.en, entry.id)
    if (entry.source) for (const p of pathsOf(entry.source.id)) {
      for (const a of [p,...p.arts]) assert.ok(tell(a.perk,entry.source,p).zh)
    }
  }
  assert.ok(HONORS.length >= 100)
  assert.equal(new Set(HONORS.map(h=>h.id)).size, HONORS.length)
  assert.deepEqual(new Set(HONORS.map(h=>h.award.slot)), new Set(Object.keys(SLOTS)))
  for (const h of HONORS) assert.ok(h.name.zh && h.name.en && h.task.zh && h.task.en && h.target >= 1)
  for (let n=56;n<=75;n++) assert.equal(missionReward(n)?.id,'mission'+n)
})

test('codex, both uniform poses, core regalia and dragon skins produce usable Sculta geometry', () => {
  const kit = new Kit(sculpts as unknown as Shapes)
  const check = (parts: Parameters<Kit['build']>[0]) => {
    const g = kit.build(parts)
    assert.ok(g.attributes.position.count && Number.isFinite(g.boundingSphere?.radius) && g.boundingSphere!.radius>0)
    g.dispose()
  }
  for (const id of new Set(ROSTER.map(e=>e.model).filter(Boolean))) check(exhibitParts({id},1))
  for (const h of HONORS) {
    const { award }=h
    if (award.slot==='armor') for (const id of ['talon','warden']) {
      check(uniform(award,id,2,false));check(uniform(award,id,2,true))
    }
    if (award.slot==='dragon') for (const id of ['loong','wyvern','dragon']) check(dragonFin(award,id))
    if (['banner','fort','badge'].includes(award.slot)) check(regaliaParts({[award.slot]:award},1,true))
  }
  kit.dispose()
})

test('map discoveries are unique, locked items cannot be equipped and each slot has one active award', () => {
  assert.ok(!equip('north').regalia.badge)
  assert.ok(!claim('north').claimed.north)
  mapSecret('north'); mapSecret('north'); mapSecret('whale')
  assert.equal(readBook().progress.secrets,2)
  mapSecret('nest')
  assert.ok(readBook().unlocked.secrets)
  assert.ok(!equip('north').regalia.badge)
  claim('north'); equip('north')
  assert.equal(readRegalia().badge?.id,'north')
  claim('nest'); equip('nest'); claim('secrets'); equip('secrets')
  assert.equal(readRegalia().dragon?.id,'secrets')
  assert.equal(readRegalia().badge?.id,'north')
  equip('north')
  assert.equal(readRegalia().badge,undefined)
})

test('ram recoils independently of the cart and dragon upgrades grow a school-colored crest on both sides', () => {
  const kit = new Kit(sculpts as unknown as Shapes)
  const atRest = exhibitParts({id:'ram'},1), strike = exhibitParts({id:'ram'},3)
  const idleCart = atRest.find(p=>p.j?.includes('root'))!
  assert.deepEqual(strike.find(p=>p.j?.includes('root')), idleCart)
  const tip = (parts:typeof strike) => {
    const geo = kit.build(parts.filter(p=>p.j?.includes('beam')))
    geo.computeBoundingBox()
    const z = geo.boundingBox!.max.z
    geo.dispose()
    return z
  }
  assert.ok(tip(strike) > tip(atRest) + .4)
  for (const id of ['wyverns','drakes','loongs','emperors']) {
    const school = pathsOf(id)[0].school
    const crest = exhibitParts({ id,rank:5,school },1)
    assert.equal(crest.filter(p=>p.m==='shard' && p.hue).length,5)
    assert.equal(exhibitParts({id},1).filter(p=>p.m==='shard').length,0)
    const g = kit.build(crest)
    assert.ok(Number.isFinite(g.boundingSphere?.radius))
    g.dispose()
  }
  kit.dispose()
})

test('seeded games on both sides retain journal discoveries across resume and credit only one official result', () => {
  for (const n of [6,31]) {
    const level=campaignLevel(n), {seed,side}=level, general=generalFor(level).id
    const b=new Battle(level.config,seed), foe=side?0:1
    b.drawing=true
    let j=createJournal()
    const rivals=[new Commander(b,foe,{wit:level.wit,seed,doctrine:level.doctrine,general}),new Commander(b,side,{wit:1,seed:seed+17,steward:true})]
    const result=playOut(b,rivals,1000,()=>{
      observe(j,b,side,b.fx,general);b.fx.length=0
      if (b.ticks===120) j=structuredClone(j)
      return false
    })
    assert.equal(result.winner,side)
    assert.ok(j.peak>0 && Object.keys(j.trained).length)
    const finished={side,general,n,mode:'story' as const,stars:1,round:0,assisted:false,won:result.winner===side}
    const copy=structuredClone(j)
    assert.deepEqual(settleHonors(copy,b,{...finished,assisted:true}),[])
    assert.equal(readBook().generals[general],undefined)
    assert.ok(settleHonors(j,b,finished).length)
    assert.deepEqual(settleHonors(copy,b,finished),[])
    assert.equal(readBook().generals[general].wins,1)
    assert.ok(readBook().seen['general:'+general])
    for (const id of b.sides[side].done) assert.ok(readBook().seen['tech:'+id])
  }
  assert.ok(readBook().unlocked.both)
})
