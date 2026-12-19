import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {blocks,comparison,training} from './mistvale-evolution-tideline-bench.mjs'
import {openings,prepare} from './mistvale-evolution-tideline-march.mjs'

export const extra='d56787052de924a9248b7584791eebeedd9269f3a713f799159ba17be3292c9b'
export function incumbent(){
  const player=get(join(home,'../estuary/fit/2ccec6c7e3bc94485a953bb39a239e3ec556f82560caef5983284dc998c44ce3'),'model')
  assert.equal(digest(player),'4bfe9543af9d2080e078537475e873bb6534d930e596dd2173f69d5bd9a9331a')
  return player
}
const run=comparison(new URL(import.meta.url),prepare)
if(isMainThread&&import.meta.main){
  const begin=+process.argv[2],end=+process.argv[3],ref=begin<139?training:extra
  const maps=blocks(ref,['leaders-open'],0,2).filter(m=>begin<=m.index&&m.index<=end)
  assert.equal(maps.length,6*(end-begin+1))
  await run({ref,maps,options:openings,parameters:incumbent(),verify:process.argv.includes('--verify'),again:process.argv.includes('--rerun')})
}
