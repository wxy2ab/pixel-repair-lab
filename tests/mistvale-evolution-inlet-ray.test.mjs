import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline,click} from './mistvale-browser.mjs'
import {get} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {file,home,pack} from '../scripts/mistvale-evolution-inlet-ray.mjs'


test('the optional offline chapter variant consults both current public rule guards',async t=>{
  const {folder,receipt}=await pack(true),page=await offline(t)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.goto(pathToFileURL(join(folder,receipt.file)).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  const results=await page.evaluate(()=>{
    const base={sides:4,race:3,size:3,mode:'war',length:2,seed:1495414724,difficulty:2,victory:'eliminate',fog:'off',richness:2}
    const test=(main,chapter)=>{
      const config={...base,...main}
      if(chapter)config.stages=[null,chapter]
      const s=MV.createExpedition(config,1)
      // Synthetic fifth-round boundary, only to test routing, never a score.
      s.round=5
      const turn=MV.v1313Turn(s)
      const action=turn.next(s)
      return {route:turn.route,issued:!!action,sweep:turn.sentryChange.some(t=>t.stage==='sweep')}
    }
    return {offline:!navigator.onLine,plain:test({}),added:test({sides:3,victory:'leaders'},{sides:4,victory:'eliminate'}),
      smaller:test({},{sides:3}),leaders:test({},{victory:'leaders'}),limited:test({},{townLimits:{actions:1}})}
  })
  assert.ok(results.offline)
  // Both endpoints are visible. Only the central hex on the vertical
  // firing line is unknown. Use the bundled game's real distance/sight.
  const probes=await page.evaluate(()=>{
    function probe(tile,fog){
      const tiles=['.',tile,'.'],layer={w:1,h:3,tiles}
      const board={...layer,layers:[layer],loot:[],spawns:[],economy:{},fog:{mode:'all',sight:2}}
      const attacker={id:11,x:0,y:0},target={id:31,x:0,y:2,side:1}
      const near={id:41,x:0,y:1,side:1}
      const v={ffaId:1,side:0,seat:2,phase:'playing',round:18,fog,units:[attacker,target,near],
        config:{sides:3,victory:'eliminate',mode:'city'}}
      const asks=[],blocked=[]
      let seen=false,abort=false
      const M={v1312Model:{},v1312Turn(){scan();return {next(){scan();return {kind:'end'}}}},
        townLimits:()=>({actions:1}),mapOf:s=>M.scenarioMap(s),scenarioMap:()=>board,
        explored:(s,p)=>seen||p.y!==1,moves:()=>[],routes:()=>new Map(),wildAt(){},wildUnits:()=>[],
        recruitTypes:()=>[],distance:MV.distance,sight:MV.sight,targets:()=>[31,41],
        inReach:()=>true,preview:()=>({hit:1})}
      function scan(){
        asks.push([M.inReach(v,attacker,target),!!M.preview(v,11,31),M.targets(v,11),M.inReach(v,attacker,near)])
        if(abort)throw Error('test interrupt')
      }
      const before={...M},same=()=>Object.keys(before).every(k=>M[k]===before[k])
      const turn=MistvaleRay.driver(M,undefined,undefined,b=>blocked.push(b.source))(v)
      let restored=same()
      turn.next(v)
      restored&&=same()
      seen=true
      turn.next(v)
      restored&&=same()
      abort=true
      let caught=false
      try{turn.next(v)}catch(e){if(e.message!=='test interrupt')throw e;caught=true}
      return {asks,blocked,caught,restored:restored&&same()}
    }
    return [probe('.',true),probe('m',true),probe('.',false)]
  })
  const deny=[false,false,[41],true],allow=[true,true,[31,41],true]
  const hits=['inReach','preview','targets']
  for(const [i,p] of probes.entries()){
    assert.ok(p.caught&&p.restored)
    const first=i===2?allow:deny,later=i===1?deny:allow
    assert.deepEqual(p.asks,[first,first,later,later])
    assert.deepEqual(p.blocked,i===2?[]:i===1?[...hits,...hits,...hits,...hits]:[...hits,...hits])
  }
  assert.deepEqual(results.plain,{route:'raid',issued:true,sweep:true})
  assert.deepEqual(results.added,results.plain)
  for(const k of ['smaller','leaders','limited'])assert.deepEqual(results[k],{route:null,issued:true,sweep:false})
})

// UI smoke check only, in a fresh mobile Chromium profile. The training
// archive supplies the seed and rules. Expedition assigns opponent factions
// itself and rejects the additional FFA-only races field.
test('Inlet Ray can be switched on through offline autoplay and controls an expedition turn',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const folder=join(home,'cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e')
  const source=join(home,'../tideline/compare/99ee0e68314867d54c97b7e897d4a8904848f604508d4b401a193b817615c948')
  const {races,...config}=get(source,'plan').maps.find(m=>m.index===139&&m.players===4).config
  page.setDefaultTimeout(90000)
  await page.goto(pathToFileURL(join(folder,file)).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  await page.evaluate(config=>{
    const state=MV.createExpedition({...config,difficulty:2,length:1})
    localStorage.setItem('mistvale:expedition:v1',JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial:state,state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'zh',superPilot:true,quiet:true,heroMode:'assist'}))
  },config)
  await page.reload()
  await page.waitForFunction(seed=>globalThis.MV?.board?.s?.config?.seed===seed,config.seed)
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  await click(page,'autoplay')
  const toggle=page.locator('[data-do="largeMap"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  const button=page.locator('[data-do="largeModel:1313"]')
  assert.equal((await button.innerText()).trim(),'突袭与调度·视野修正实验')
  await button.tap()
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>{
    const turn=MV.v1313Turn
    globalThis.calls=[]
    MV.v1313Turn=async(...args)=>{
      if(args[1]!==MV.v1313Model)throw Error('Unexpected model')
      const driver=await turn(...args)
      return {next(s){
        const action=driver.next(s)
        calls.push({round:s.round,route:driver.route,kind:action?.kind})
        return action
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.equal(await page.evaluate(()=>MV.valid(MV.board.s)),true)
  const calls=await page.evaluate(()=>globalThis.calls)
  assert.ok(calls.length&&calls.every(t=>t.round===1&&t.route==='raid'&&t.kind))
  assert.equal(calls.at(-1).kind,'end')
  t.diagnostic('Autoplay verified '+calls.length+' decisions in the first expedition round.')
})
