import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Script} from 'node:vm'
import {parameters,script,useRaid} from '../scripts/mistvale-evolution-inlet-tactics.mjs'
import {raid} from '../scripts/mistvale-evolution-inlet-sweep-raid.mjs'
import {fixtures} from '../scripts/mistvale-evolution-inlet-tactics-games.mjs'

test('only four-way unrestricted elimination uses the fixed two-turn raid',()=>{
  assert.deepEqual(parameters().raid,raid)
  const M={townLimits:v=>({actions:v.config.actions})}
  for(const sides of [2,3,4])for(const victory of ['leaders','eliminate'])
    for(const actions of [undefined,0,1,2,3,4])for(const fog of ['off','partial','all']){
      const config={sides,victory,actions,fog}
      assert.equal(useRaid(M,{config}),sides===4&&victory==='eliminate'&&!actions)
    }
})

test('only search archives enter execution parity, before any result filtering',()=>{
  const artifact={weights:parameters(),receipt:{demo:false}}
  const full=fixtures(artifact,true).games,part=fixtures(artifact).games
  const chosen=full.filter(t=>t.arm==='raid')
  assert.equal(chosen.length,48)
  assert.equal(new Set(chosen.map(t=>t.map.i)).size,12)
  for(let index=139;index<=144;index++){
    const rows=chosen.filter(t=>t.index===index)
    assert.equal(rows.length,8)
    for(const seat of [0,1,2,3])assert.equal(rows.filter(t=>t.seat===seat).length,2)
  }
  assert.deepEqual(part.filter(t=>t.arm==='raid').map(t=>t.map.config.fog).sort(),['all','off','partial'])
  assert.ok(part.every(t=>full.some(g=>g.link===t.link)))
})

test('the installed offline driver preserves fallback memory before turn five and after turn six',async()=>{
  const js=await script()
  const api=new Script(js+'\n;MistvaleTactics').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  const seen=[]
  const M={v1312Model:{},v1312Turn(v,m){seen.push(m.memory);return {next:()=>({kind:'end'})}},
    v7Supported:()=>true,townLimits:v=>({actions:v.config.actions}),mapOf:()=>({}),scenarioMap:()=>({}),moves:()=>[],
    explored:()=>true,routes:()=>new Map(),wildAt(){},wildUnits:()=>[],v11Orders:{}}
  const config={sides:4,size:3,fog:'off',victory:'eliminate',actions:0}
  const v={config,chapter:1,ffaId:1,side:0,seat:0,round:1,phase:'playing'}
  api.install(M)
  for(const round of [1,4,7]){
    v.round=round
    const driver=M.v1313Turn(v)
    assert.equal(driver.route,'raid')
    assert.equal(driver.next(v).kind,'end')
  }
  assert.equal(new Set(seen).size,1)
  for(const config2 of [{...config,sides:3},{...config,actions:1},{...config,victory:'leaders',actions:2}]){
    const state={...v,round:5,config:config2}
    const t=M.v1313Turn(state)
    assert.equal(t.route,null)
    assert.equal(t.next(state).kind,'end')
  }
  assert.equal(new Set(seen).size,4)
})
