import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {basename} from 'node:path'
import {queue,root,indices,occupied,newer,validateDraw} from '../scripts/mistvale-evolution-inlet-lance-harbor-panel.mjs'
import {root as ladder,separate} from '../scripts/mistvale-evolution-inlet-ladder-arena-panel.mjs'
import {root as bank} from '../scripts/mistvale-evolution-inlet-selfplay-bank.mjs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {economy} from '../scripts/mistvale-evolution-inlet-maps.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual,expected='6f74ac38948da811d510cc9f49bb05cebd516039aaab23977615fc80a62bad4f'
const {key,maps,live}=queue(),cut=get(root,'cut')

test('Harbor retains the next ten DEV batches and all 1080 physical seats',()=>{
  const m=get(root,'manifest')
  eq([key,digest(m),m.replaced,m.cut],[expected,expected,[],cut])
  eq([m.split,m.indices,m.maps],['dev',indices,maps])
  eq([maps.length,maps[0].i,maps.at(-1).i],[360,543996,544355])
  eq(maps.flatMap(t=>t.seats).length,1080)
  eq([cut.through,cut.pages.map(t=>t[0])],[67,[0,1,2,3]])
  eq([m.excluded.seeds,m.excluded.terrain],[33379,41887])
  for(const n of [2,3,4]){
    const rows=maps.filter(t=>t.players===n)
    eq([rows.length,rows.flatMap(t=>t.seats).length],[120,n*120])
    for(const victory of ['leaders','eliminate'])for(const kind of ['open','mixed','strict'])
      eq(rows.filter(t=>t.config.victory===victory&&economy(t.config)===kind).length,20)
    for(let seat=0;seat<n;seat++)for(let race=0;race<6;race++)
      eq(rows.filter(t=>t.config.races[seat]===race).length,20)
  }
})
test('Ladder and every published self-play page are disjoint from Harbor',()=>{
  const previous=get(ladder,'manifest')
  eq(get(root,'claim').parent,digest(previous))
  const seen=[...previous.maps]
  for(const [j,id] of live.pages){
    const {manifest}=get(bank,'page-'+j)
    eq(digest(manifest),id)
    seen.push(...manifest.maps)
  }
  const state={seeds:new Set(seen.map(t=>t.config.seed)),terrain:new Set(seen.map(t=>t.terrain))}
  separate(maps,state)
  state.seeds.add(maps[1].config.seed)
  assert.throws(()=>separate(maps,state),/seed/)
  state.seeds.clear()
  state.terrain.add(maps.at(-1).terrain)
  assert.throws(()=>separate(maps,state),/terrain/)
})
test('occupied endpoints and interior routing slots abort without replacement',()=>{
  const seen=[]
  occupied(path=>{seen.push(basename(path));return false})
  eq(seen.length,20)
  for(const index of [15111,15114,15120])for(const suffix of ['','.json'])
    assert.throws(()=>occupied(path=>basename(path)==='batch-'+index+suffix),/Occupied DEV/)
})
test('rechecks sparse page additions, rejects rekeys, missing pages and counter rollback',()=>{
  const a={through:67,pages:[[0,'a'],[2,'c']]}
  eq(newer(a,{through:68,pages:[[0,'a'],[1,'b'],[2,'c'],[5,'f']]}),[[1,'b'],[5,'f']])
  for(const pages of [[[0,'a']],[[0,'a'],[2,'x']],[[0,'a'],[2,'c'],[2,'c']]])
    assert.throws(()=>newer(a,{through:67,pages}))
  assert.throws(()=>newer(a,{...a,through:66}))
})
test('rejects partial draws, aliases, out-of-range seeds, seat changes, and stratification drift',()=>{
  for(const change of [
    a=>a.pop(),a=>a[0].index--,a=>a[0].i++,
    a=>a[0].config.seed=0x7fffffff,a=>a[1].config.seed=0xc0000000,
    a=>a[0].config.seed=a[1].config.seed,a=>a[1].terrain=a[0].terrain,
    a=>a[2].seats.reverse(),a=>a[1].config.races[1]=a[1].config.race,
    a=>a[0].config.fog=a[0].config.fog==='off'?'all':'off',
    a=>a[0].config.size=7-a[0].config.size
  ]){
    const copy=structuredClone(maps)
    change(copy)
    assert.throws(()=>validateDraw(copy))
  }
})
test('rejects an altered pairing even when each factor keeps its marginal count',()=>{
  const copy=structuredClone(maps),a=copy[0].config
  const b=copy.slice(1,36).find(t=>t.players===2&&t.config.mode!==a.mode&&t.config.victory!==a.victory).config
  const first=a.mode
  a.mode=b.mode
  b.mode=first
  assert.throws(()=>validateDraw(copy))
})
