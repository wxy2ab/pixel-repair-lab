import assert from 'node:assert/strict'
import test from 'node:test'
import {M,dir} from '../scripts/mistvale-v134-release.mjs'
import {playFFA} from '../scripts/mistvale-free-for-all.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'
import {rows} from '../scripts/mistvale-parallel.mjs'

test('The delayed equipment replication follows the native turn budget and action stream',()=>{
  const games=rows(new URL('ember/head.jsonl',dir))
  for(const n of [2,3,4]){
    const g=games.filter(t=>t.config.sides===n&&t.equips>0&&t.config.townLimits?.actions===1)
      .sort((a,b)=>a.result.rounds-b.result.rounds)[0]
    assert.ok(g)
    const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v131Turn(s),v13Turn:s=>M.v134Turn(s)})
    const {i,seat,config}=g
    const actual=match({i,seat,config},{M:api,playFFA})
    assert.equal(actual.actionsSHA256,g.actionsSHA256)
    assert.deepEqual(actual.result,g.result)
  }
})
