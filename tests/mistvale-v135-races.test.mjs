import assert from 'node:assert/strict'
import test from 'node:test'
import {M,dir} from '../scripts/mistvale-v134-release.mjs'
import {rows,src} from '../scripts/mistvale-parallel.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'
import {createFFA,playFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v135-races.js')
const path=k=>new URL('../q-v135/races/'+k,dir)
const {release}=JSON.parse(src(path('selection.json')))
test('Faction tuning cannot replace the controller on unrelated seats',()=>{
  for(const race of [0,1,2,3,4,5])for(const n of [2,3,4]){
    if(race===1&&n===2||race===4&&n===4)continue
    const races=[race,...[0,1,2,3].filter(r=>r!==race)].slice(0,n)
    const g=createFFA({races,size:3,seed:52934,fog:'all'})
    try{
      const s=g.view()
      s.round=15
      const original=structuredClone(s),prior=M.v134Turn(s)
      assert.ok(prior)
      assert.equal(M.v135Races(s,prior),prior)
      assert.deepEqual(s,original)
    }finally{g.dispose()}
  }
})
test('Release replays one distinct targeted opening per faction through the original engine',()=>{
  for(const [k,race] of [['tide',4],['dusk',1]]){
    const candidates=rows(path(release[k]==='base'?'confirm-base.jsonl':'confirm-best.jsonl'))
      .filter(g=>g.config.races[g.seat]===race)
    const hits=g=>Number(Object.keys(g.changed).length>0)
    const first=candidates.sort((a,b)=>hits(b)-hits(a)||a.result.rounds-b.result.rounds)[0]
    const {i,config,seat,rival}=first
    const api=Object.assign(Object.create(M),{v13Turn:s=>M.v135Races(s,M.v134Turn(s)),
      v12dTurn:s=>rival==='v131'?M.v131Turn(s):M.v12dTurn(s)})
    const actual=match({i,config,seat},{M:api,playFFA})
    assert.equal(actual.actionsSHA256,first.actionsSHA256)
    assert.deepEqual(actual.result,first.result)
  }
})
test('Stopping the controller cancels a potential prelude without modifying the game',async()=>{
  for(const races of [[1,0],[4,1,2,3]]){
    const game=createFFA({races,seed:2615,fog:'all',size:3})
    try{
      const s=game.view()
      s.round=races[0]===4?14:5
      const original=structuredClone(s)
      let alive=true
      const running=()=>alive
      const first=await M.v134Turn(s,M.v134Model,true,running)
      const driver=M.v135Races(s,first,running)
      assert.ok(driver)
      alive=false
      assert.equal(driver.next(s),null)
      assert.equal(M.v135Races(s,first,running),null)
      assert.equal(M.v135Races(s,null),null)
      assert.deepEqual(s,original)
    }finally{game.dispose()}
  }
})
