// The first block of the rolling study has already started. Only freeze
// the 40 untouched duels in blocks 2..6. Seal before inspecting outcomes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {load} from './mistvale-evolution-inlet-corridor-bank.mjs'
import {modes} from './mistvale-evolution-inlet-corridor-close.mjs'
import {environment} from './mistvale-evolution-jobs.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
const reader=join(home,'corridor-fresh','5f2545cca1ac154ff4eabd5e744158aff4deeb183e10a61f770f8996c88bd468')
const pairs=join(home,'corridor-pairs','0cc1995b4d8add6d478054353e4ce6db47e1e33ed34922bb5e5286d633a280b4')
const hold=join(home,'corridor-hold','c485e44ab8557341a46103812210d52fbe9f611d4b036cb1d532cd0e02e6d865')
const root=join(home,'corridor-reserve')
export function reserve(verify=true){
  const {key,blocks}=load(),maps=blocks.slice(1).flat().filter(t=>t.players===2)
  assert.equal(maps.length,40)
  const spec={split:'search',usage:'prospective',bank:key,opponent,engine:environment(),modes,maps,
    at:7,primary:'surge with permission vs V13.12, paired victories, timeouts are non-wins',
    secondary:'surge without permission, and two-try approach vs roam-ring, stop on strict improvement',
    player:get(hold,'surge').all,search:get(pairs,'approach').all}
  const sealed=existsSync(join(root,'before.json'))
  if(!sealed){
    assert.ok(!verify&&!existsSync(join(reader,'block-2'))&&!existsSync(join(reader,'map-17.json')))
    save(root,'before',{key:digest(spec),fresh:get(reader,'plan').revision,unopened:[2,3,4,5,6],
      completed:blocks[0].filter((m,j)=>existsSync(join(reader,'map-'+(j+1)+'.json'))).length})
    assert.ok(!existsSync(join(reader,'block-2')))
  }
  const before=get(root,'before')
  assert.deepEqual([before.key,before.unopened],[digest(spec),[2,3,4,5,6]])
  save(root,'plan',spec,verify)
  return {spec,before}
}
if(import.meta.main)console.log(reserve(!process.argv.includes('--seal')).before)
