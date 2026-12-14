import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {click,offline,saved} from './mistvale-browser.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const run=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--sides','2',
  '--size','3','--difficulty','2','--seed','9123','--json','--v9',...flags],{encoding:'utf8',maxBuffer:4*1024*1024})

test('V9 CLI requires a standalone balanced super trial with assisted heroes',()=>{
  for(const flags of [[],['--super','--v10'],['--super','--v8'],['--super','--v7'],['--super','--company'],['--super','--q'],
    ['--super','--experimental'],['--super','--style','warden'],['--super','--heroes','full']]){
    const result=run(...flags)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,/Choose one of .*--v9|Use --v9 with --super/)
  }
})

test('V9 CLI runs the large map controller and validates every command',()=>{
  const result=run('--super','--verify')
  assert.equal(result.status,0,result.stderr)
  const report=JSON.parse(result.stdout)
  assert.equal(report.qTrial,9)
  assert.equal(report.games.length,1)
  const game=report.games[0]
  assert.deepEqual([game.width,game.height,game.seed,game.difficulty],[33,25,9123,2])
  assert.ok(report.total.qControllers.v9>0)
  assert.ok(Object.keys(report.total.qPlans).length)
})

const key='mistvale:expedition:v1'
async function mobile(t,lang){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  const config=lang==='en'?{size:4,seed:9124,mode:'city',sides:4,fog:'partial'}:
    {size:3,seed:9123,mode:'war',sides:2,fog:'off'}
  await page.evaluate(({config,lang,key})=>{
    const state=MV.createExpedition({length:1,difficulty:2,...config})
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,state,initial:state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{config,lang,key})
  await page.reload()
  await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,config.seed)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await page.evaluate(()=>{
    MV.qTrial=9
    MV.v10Turn=()=>{throw Error('Explicit V9 must not run V10')}
  })
  await click(page,'autoplay')
  assert.equal(await page.getByRole('switch').getAttribute('aria-checked'),'false')
  return page
}

test('V9 tries each fallback once and only on the blue turn',async t=>{
  const page=await mobile(t,'zh')
  if(!page)return
  await page.evaluate(()=>{
    const calls=window.trialCalls=[]
    for(const key of ['v9Turn','v8Turn','v7Turn','v5Turn','companyTurn']){
      MV[key]=s=>{calls.push([key,s.side]);return null}
    }
    MV.ai=(s,options)=>{
      if(!s.side)calls.push(['super',s.side,options?.super])
      return {kind:'end'}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.trialCalls),
    [['v9Turn',0],['v8Turn',0],['v7Turn',0],['v5Turn',0],['companyTurn',0],['super',0,true]])
})

test('explicit V9 runs the same turn as Node on a 41×31 city map and resets on reload',async t=>{
  const page=await mobile(t,'en')
  if(!page)return
  const {state}=await saved(page,key)
  const {M}=await import('../scripts/mistvale-v9-runtime.mjs')
  assert.ok(M.v9Model)
  const map=M.mapOf(state)
  assert.deepEqual([map.w,map.h],[41,31])
  const driver=M.v9Turn(state,M.v9Model,true),commands=[]
  assert.ok(driver)
  while(state.phase==='playing'&&!state.side&&state.round===1){
    const cmd=driver.next(state)
    assert.ok(cmd&&M.act(state,cmd))
    commands.push(cmd)
    assert.ok(commands.length<=6*state.units.length+150)
  }
  assert.ok(commands.length)
  assert.equal(driver.next(state),null)

  assert.ok(await page.evaluate(()=>{
    const original=MV.v9Turn
    const report=window.v9Report={calls:[],commands:[]}
    MV.v9Turn=async(s,model,search,running)=>{
      report.calls.push([s.side,model===MV.v9Model,search,running()])
      const turn=await original(s,model,search,running)
      if(!turn)return null
      report.index=turn.index
      return {next(current){
        const cmd=turn.next(current)
        report.commands.push(cmd)
        return cmd
      }}
    }
    return MV.qTrial===9&&!!MV.v9Model
  }))
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side||MV.board.s.phase!=='playing')
  const report=await page.evaluate(()=>JSON.parse(JSON.stringify(window.v9Report)))
  assert.deepEqual(report.calls,[[0,true,true,true]])
  assert.equal(report.index,driver.index)
  assert.deepEqual(report.commands,JSON.parse(JSON.stringify(commands)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v9Model/.test(JSON.stringify(localStorage))))
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.config?.size===4)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
})
