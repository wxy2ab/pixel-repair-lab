import assert from 'node:assert/strict'
import test from 'node:test'
import {M,dir} from '../scripts/mistvale-v133-runtime.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'
import {createFFA,playFFA} from '../scripts/mistvale-free-for-all.mjs'
import {rows} from '../scripts/mistvale-parallel.mjs'

const games=rows(new URL('dev/surge.jsonl',dir))
test('V13.3 implements the selected pilot in the original engine across all three player counts',()=>{
  const api=Object.assign(Object.create(M),{v13Turn:s=>M.v133Turn(s)})
  for(const n of [2,3,4]){
    const g=games.filter(g=>g.config.sides===n&&g.changes&&g.config.fog==='all')
      .sort((a,b)=>a.result.rounds-b.result.rounds)[0]
    const {i,seat,config}=g
    const r=match({i,config,seat},{M:api,playFFA})
    assert.equal(r.actionsSHA256,g.actionsSHA256)
    assert.deepEqual(r.result,g.result)
  }
})
test('Driver respects cancellation before and during activation, with no state stored on the board',async()=>{
  const game=createFFA(games[0].config)
  try{
    const s=game.view(),baseline=structuredClone(s)
    let live=false
    const turn=()=>M.v133Turn(s,M.v133Model,true,()=>live)
    assert.equal(await turn(),null)
    live=true
    const driver=await turn()
    assert.equal(driver.plan.name,M.v133Pick(s))
    assert.ok(driver.next(s))
    live=false
    assert.equal(driver.next(s),null)
    assert.deepEqual(s,baseline)
    assert.equal(M.v133Turn({...s,side:1}),null)
  }finally{game.dispose()}
})
test('V13.3 search and greedy wrappers preserve explicit, zero-weight evaluations',()=>{
  const s=M.createExpedition({seed:13203,size:0,sides:2,mode:'war',victory:'leaders'})
  const options={weight:0,samples:1,depth:1},actions=[{kind:'end'}]
  assert.deepEqual(M.v133Value.rank(s,actions,options),M.v132Value.rank(s,actions,options))
  assert.deepEqual(M.v133Value.search(s,options),M.v132Value.search(s,options))
  const enabled={...options,weight:.5}
  const result=M.v133Value.rank(s,actions,enabled)
  assert.equal(result.length,1)
  assert.ok(Number.isFinite(result[0].score))
  assert.deepEqual(M.v133Value.search(s,enabled),M.v132Value.search(s,{...enabled,
    potential:v=>({value:M.v133Potential({...v,side:0})})}))
})
