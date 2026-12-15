import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click} from './mistvale-browser.mjs'
import {qMap} from '../scripts/mistvale-q-maps.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const simulate=(...args)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--sides','2',
  '--seed','431097103','--json','--v4',...args],{encoding:'utf8'})

test('V4 CLI requires the standalone balanced super trial with assisted heroes',()=>{
  for(const args of [[],['--super','--q'],['--super','--company'],['--super','--experimental'],
    ['--super','--style','raider'],['--super','--heroes','manual']]){
    const result=simulate(...args)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,/Choose one of --v4|Use --v4 with --super/)
  }
})

test('V4 CLI reports the trial and delegates a random expedition to company planning',()=>{
  const result=simulate('--super','--verify')
  assert.equal(result.status,0,result.stderr)
  const report=JSON.parse(result.stdout)
  assert.equal(report.qTrial,4)
  assert.ok(Object.keys(report.total.qPlans).length>0)
})

test('mobile V4 opt-in gets one live blue turn, falls back on expeditions and respects directives',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const state=qMap(97103)
  async function play(mode,setting){
    await page.evaluate(state=>{
      localStorage.setItem('mistvale:expedition:v1',JSON.stringify({
        version:1,landRules:2,atlas:state.atlas??3,state,initial:state,log:[],
      }))
      localStorage.setItem('mistvale:mode','expedition')
      localStorage.setItem('mistvale:prefs',JSON.stringify({superPilot:true,quiet:true,heroMode:'assist'}))
    },state)
    await page.reload()
    await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===431097103)
    const off=await page.evaluate(mode=>{
      const before=!MV.qTrial
      const calls=window.trialCalls=[]
      const original=MV.v4Turn
      MV.qTrial=4
      MV.v4Turn=s=>{
        calls.push(['v4',s.side])
        if(mode==='fallback')return original(s)
        // Only a mock driver on a generated expedition. No campaign is played.
        return {next(current){
          calls.push(['command',current.side,current===s])
          if(current!==s)return {kind:'end'}
          const u=current.units.find(u=>!u.side&&u.type!=='leader'&&MV.moves(current,u.id,true).length)
          const {x,y,z}=MV.moves(current,u.id,true)[0]
          return {kind:'move',id:u.id,x,y,z}
        }}
      }
      MV.companyTurn=s=>{
        calls.push(['company',s.side])
        return {next:()=>({kind:'end'})}
      }
      MV.ai=()=>({kind:'end'})
      MV.superPlan=()=>({action:{kind:'end'}})
      return before
    },mode)
    assert.ok(off)
    await click(page,'autoplay')
    if(setting)await click(page,setting)
    await click(page,'auto:once')
    await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
    const info=await page.evaluate(()=>({
      calls:window.trialCalls,valid:MV.valid(MV.board.s),
      hidden:!/qTrial|v4Turn|v4Model|Q 值/i.test(JSON.stringify(localStorage)+document.body.innerText),
    }))
    assert.ok(info.valid&&info.hidden)
    return info.calls
  }
  assert.deepEqual(await play('mock'),[['v4',0],['command',0,true],['command',0,false]])
  assert.deepEqual(await play('fallback'),[['v4',0],['company',0]])
  for(const setting of ['style:raider','heroMode:manual','focusArmy:1','normalPilot'])
    assert.deepEqual(await play('bypass',setting),[])
})

test('offline mobile uses real V4 networks, with the same search and live orders as Node',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const {drill}=await import('../scripts/mistvale-v4-drills.mjs')
  const {M}=await import('../scripts/mistvale-v4-runtime.mjs')
  // The live page uses the shared balance rules even when V4 is selected.
  await import('../games/mistvale/v12-balance.js')
  await import('../games/mistvale/v4-weights.js')
  await import('../games/mistvale/v4-fog-weights.js')
  for(const i of [4,6001]){
    const {s}=drill(i)
    const driver=M.v4Turn(s)
    const live=await page.evaluate(async({s,map})=>{
      const slot=MV.chapters.length
      MV.chapters.push(map)
      s.chapter=slot
      try{
        const turn=await MV.v4Turn(s,undefined,true,()=>true)
        const first=turn.next(structuredClone(s))
        const valid=!!MV.act(s,first)&&MV.valid(s)
        return {first,index:turn.index,variant:turn.variant,count:turn.samples,valid}
      }finally{
        MV.chapters.pop()
      }
    },{s,map:M.mapOf(s)})
    assert.deepEqual(live,{first:driver.next(s),index:driver.index,variant:driver.variant,count:driver.samples,valid:true})
  }
})
