// DEV map allocation only. Never open a match result or policy.
import assert from 'node:assert/strict'
import test from 'node:test'
import {basename} from 'node:path'
import {indices,occupied,queue,root,validateDraw} from '../scripts/mistvale-rl-options-panel.mjs'
import {root as harbor,newer} from '../scripts/mistvale-evolution-inlet-lance-harbor-panel.mjs'
import {root as ladder,separate} from '../scripts/mistvale-evolution-inlet-ladder-arena-panel.mjs'
import {root as bank} from '../scripts/mistvale-evolution-inlet-selfplay-bank.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {economy} from '../scripts/mistvale-evolution-inlet-maps.mjs'

const eq=assert.deepEqual
const {key,maps,live}=queue(),manifest=get(root,'manifest')
const expected='189058b798b2d059b057e2ceac85d0f249cb91d79948b8e050b3adaa275ef2b6'

test('Options DEV keeps every map and physical seat of the ten fresh batches',()=>{
  eq([key,digest(manifest),get(root,'verified').key],[expected,expected,expected])
  eq([manifest.split,manifest.indices,manifest.maps,manifest.replaced],['dev',indices,maps,[]])
  eq([indices[0],indices.at(-1),maps[0].i,maps.at(-1).i],[15121,15130,544356,544715])
  eq([maps.length,maps.flatMap(t=>t.seats).length],[360,1080])
  for(const players of [2,3,4]){
    const rows=maps.filter(t=>t.players===players)
    eq(rows.length,120)
    for(const victory of ['eliminate','leaders'])for(const kind of ['mixed','strict','open'])
      eq(rows.filter(t=>t.config.victory===victory&&economy(t.config)===kind).length,20)
    for(let k=0;k<players;k++)for(let race=0;race<6;race++)
      eq(rows.filter(t=>t.config.races[k]===race).length,20)
  }
})
test('pinned Harbor, Ladder and every published self-play page are disjoint',()=>{
  const previous=get(harbor,'manifest')
  eq(get(root,'claim').parent,digest(previous))
  const known=[...get(ladder,'manifest').maps,...previous.maps]
  for(const [j,stamp] of live.pages){
    const page=get(bank,'page-'+j)
    eq([page.key,digest(page.manifest),page.manifest.split],[stamp,stamp,'search'])
    known.push(...page.manifest.maps)
  }
  const state={seeds:new Set(known.map(t=>t.config.seed)),terrain:new Set(known.map(t=>t.terrain))}
  separate(maps,state)
  state.terrain.add(maps[0].terrain)
  assert.throws(()=>separate(maps,state),/terrain/)
  state.terrain.delete(maps[0].terrain)
  state.seeds.add(maps.at(-1).config.seed)
  assert.throws(()=>separate(maps,state),/seed/)
  assert.ok(manifest.excluded.seeds>=previous.excluded.seeds+360)
  assert.ok(manifest.excluded.terrain>=previous.excluded.terrain+360)
  newer(previous.cut,manifest.cut)
  newer(manifest.cut,live)
  assert.throws(()=>newer(manifest.cut,{...live,pages:[]}))
  assert.throws(()=>newer(manifest.cut,{...live,through:manifest.cut.through-1}))
})
test('reject any occupied routing slot or malformed draw without replacement',()=>{
  for(const i of indices)for(const suffix of ['','.json'])
    assert.throws(()=>occupied(p=>basename(p)==='batch-'+i+suffix),/Occupied DEV/)
  for(const alter of [
    a=>a.pop(),a=>a[1].i++,a=>a[0].index--,a=>a[2].seats.reverse(),
    a=>a[1].terrain=a[2].terrain,a=>a[0].config.seed=a[1].config.seed,
    a=>a[0].config.seed=0x7fffffff,a=>a[0].config.seed=0xc0000000,
    a=>a[0].config.races[1]=a[0].config.race,a=>a[0].config.size=1,
    a=>a[0].config.fog='unknown',a=>a[0].config.richness=99
  ]){
    const bad=structuredClone(maps)
    alter(bad)
    assert.throws(()=>validateDraw(bad))
  }
})
