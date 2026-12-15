import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {click,offline,saved} from './mistvale-browser.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const run=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--sides','4',
  '--size','3','--fog','all','--difficulty','2','--seed','9123','--json','--v10',...flags],
  {encoding:'utf8',maxBuffer:4*1024*1024})

test('V10 CLI requires a standalone balanced super trial with assisted heroes',()=>{
  for(const flags of [[],['--super','--v12'],['--super','--v11'],['--super','--v9'],['--super','--v8'],['--super','--company'],['--super','--q'],
    ['--super','--experimental'],['--super','--style','warden'],['--super','--heroes','full']]){
    const result=run(...flags)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,/Choose one of .*--v10|Use --v10 with --super/)
  }
})

test('V10 CLI validates every command in a full-fog four-army battle',()=>{
  const result=run('--super','--verify')
  assert.equal(result.status,0,result.stderr)
  const report=JSON.parse(result.stdout)
  assert.equal(report.qTrial,10)
  assert.equal(report.games.length,1)
  const game=report.games[0]
  assert.deepEqual([game.width,game.height,game.seed,game.difficulty],[33,25,9123,2])
  assert.deepEqual([report.options.sides,report.options.fog],[4,'all'])
  assert.ok(report.total.qControllers.v10>0)
  assert.ok(Object.keys(report.total.qPlans).length)
})

const key='mistvale:expedition:v1'
async function mobile(t,lang){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  const config=lang==='en'?{size:4,seed:9124,mode:'city',townLimits:{actions:2,trade:1}}:
    {size:3,seed:9123,mode:'war'}
  await page.evaluate(({config,lang,key})=>{
    const state=MV.createExpedition({length:1,difficulty:2,sides:4,fog:'all',...config})
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,state,initial:state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{config,lang,key})
  await page.reload()
  await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,config.seed)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await click(page,'autoplay')
  return page
}

test('touch switch restores an explicit V10 or older trial and disappears in ordinary autoplay',async t=>{
  const page=await mobile(t,'zh')
  if(!page)return
  const toggle=page.getByRole('switch',{name:'大地图指挥'})
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  for(const trial of [8,9,10]){
    await page.evaluate(n=>{MV.qTrial=n},trial)
    await toggle.tap()
    assert.equal(await page.evaluate(()=>MV.qTrial),11)
    await toggle.tap()
    assert.equal(await page.evaluate(()=>MV.qTrial),trial)
  }
  await toggle.tap()
  await click(page,'normalPilot')
  assert.equal(await page.locator('[data-do="largeMap"]').count(),0)
  assert.equal(await page.evaluate(()=>MV.qTrial),10)
})

async function explicitV10(page){
  await page.evaluate(()=>{
    MV.qTrial=10
    MV.v11Turn=MV.v12Turn=()=>{throw Error('An explicit V10 trial must not use later controllers')}
  })
}

test('explicit V10 tries earlier controllers in order only on the player turn',async t=>{
  const page=await mobile(t,'zh')
  if(!page)return
  await explicitV10(page)
  const controllers=['v10Turn','v9Turn','v8Turn','v7Turn','v5Turn','companyTurn']
  await page.evaluate(controllers=>{
    const calls=window.trialCalls=[]
    for(const key of controllers)MV[key]=s=>{calls.push([key,s.side]);return null}
    MV.ai=(s,options)=>{
      if(!s.side)calls.push(['super',s.side,options?.super])
      return {kind:'end'}
    }
  },controllers)
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.trialCalls),
    [...controllers.map(name=>[name,0]),['super',0,true]])
})

test('offline V10 agrees with Node under trade and town limits on a full-fog 41×31 city map',async t=>{
  const page=await mobile(t,'en')
  if(!page)return
  const {state}=await saved(page,key)
  const {M}=await import('../scripts/mistvale-v10-runtime.mjs')
  await import('../games/mistvale/v12-balance.js')
  assert.ok(M.v10Model)
  const map=M.mapOf(state)
  assert.deepEqual([map.w,map.h,state.gold.length,state.config.fog],[41,31,4,'all'])
  assert.deepEqual([M.townLimits(state).actions,M.townLimits(state).trade],[2,1])
  const driver=M.v10Turn(state,M.v10Model,true),commands=[]
  assert.ok(driver)
  while(state.phase==='playing'&&!state.side&&state.round===1){
    const cmd=driver.next(state)
    assert.ok(cmd&&M.act(state,cmd))
    if(!state.side){
      const {actions,trade}=M.townCounts(state)
      assert.ok(actions<=2&&trade<=1)
    }
    commands.push(cmd)
    assert.ok(commands.length<=6*state.units.length+150)
  }
  assert.ok(commands.length)
  assert.equal(driver.next(state),null)

  await explicitV10(page)
  assert.ok(await page.evaluate(()=>{
    const original=MV.v10Turn
    const report=window.v10Report={calls:[],commands:[]}
    MV.v10Turn=async(s,model,search,running)=>{
      report.calls.push([s.side,model===MV.v10Model,search,running()])
      const turn=await original(s,model,search,running)
      if(!turn)return null
      report.index=turn.index
      return {next(current){
        const cmd=turn.next(current)
        report.commands.push(cmd)
        return cmd
      }}
    }
    return MV.qTrial===10&&!!MV.v10Model
  }))
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side||MV.board.s.phase!=='playing')
  const report=await page.evaluate(()=>JSON.parse(JSON.stringify(window.v10Report)))
  assert.deepEqual(report.calls,[[0,true,true,true]])
  assert.equal(report.index,driver.index)
  assert.deepEqual(report.commands,JSON.parse(JSON.stringify(commands)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v10Model/.test(JSON.stringify(localStorage))))
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.config?.size===4)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await click(page,'autoplay')
  assert.equal(await page.getByRole('switch',{name:'Large map command'}).getAttribute('aria-checked'),'false')
})

test('manual Retry chapter with V11 keeps the V10 opening and changes doctrine only after explicit reactivation',async t=>{
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(45000)
  const {M}=await import('../scripts/mistvale-v10-runtime.mjs')
  await import('../games/mistvale/v12-balance.js')
  const {wide10}=await import('../scripts/mistvale-v10-drills.mjs')
  // Real training defeat. Start the browser immediately before the last
  // blue turn so the test exercises the actual defeat dialog and retry.
  const {s}=wide10(12052),initial=structuredClone(s)
  let state
  while(s.phase==='playing'){
    const round=s.round
    state=structuredClone(s)
    const next=M.v10Guide(s,0).next
    do{
      assert.ok(M.act(s,s.side?M.ai(s):next(s)))
    }while(s.phase==='playing'&&s.round===round)
  }
  assert.equal(s.reason,'leader')
  await page.evaluate(({state,initial,key})=>{
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,state,initial,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'en',superPilot:true,quiet:true,heroMode:'assist'}))
  },{state,initial,key})
  await page.reload()
  await page.waitForFunction(r=>window.MV?.board?.s?.round===r,state.round)
  await page.evaluate(()=>{MV.v11Turn=(s,_model,_search,running)=>MV.v10Guide(s,0,running)})
  await click(page,'autoplay')
  const toggle=page.getByRole('switch',{name:'Large map command'})
  await toggle.tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),11)
  await click(page,'auto:once')
  await page.locator('[data-do="retryNow"]').waitFor({state:'visible'})
  assert.ok(await page.getByText(/different economic plan/).count())
  await click(page,'retryNow')
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  assert.deepEqual(JSON.parse(JSON.stringify(await page.evaluate(()=>MV.board.s))),JSON.parse(JSON.stringify(initial)))
  await page.evaluate(()=>{
    const guide=MV.v10Guide
    window.retryPlans=[]
    MV.v10Guide=(s,k,...args)=>{window.retryPlans.push(k);return guide(s,k,...args)}
  })
  await click(page,'autoplay')
  await toggle.tap()
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.equal(await page.evaluate(()=>window.retryPlans[0]),5)
  assert.equal(await page.evaluate(()=>/rematch|retryPlan|qTrial/.test(JSON.stringify(localStorage))),false)
})
