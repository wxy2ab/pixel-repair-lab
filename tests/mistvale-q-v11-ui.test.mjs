import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {click,offline,saved} from './mistvale-browser.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
function run(sides,mode,...flags){
  return spawnSync(process.execPath,[cli,'--suite','random','--mode',mode,'--sides',String(sides),
    '--size','3','--difficulty','2','--seed','9212','--fog','all','--json',...flags],
  {encoding:'utf8',maxBuffer:4*1024*1024})
}
test('V11 and V12.4 require a single super controller with assisted heroes and balanced style',()=>{
  for(const version of [11,12]){
    const flag='--v'+version
    for(const flags of [[],['--super','--v10'],['--super','--v'+(23-version)],['--super','--company'],
      ['--super','--experimental'],['--super','--style','raider'],['--super','--heroes','full']]){
      const result=run(2,'war',flag,...flags)
      assert.notEqual(result.status,0)
      assert.match(result.stderr,new RegExp('Choose one of .*'+flag+'|Use '+flag+' with --super'))
    }
  }
})

test('CLI keeps the v12 report key for V12.4 across two to four armies and both victory rules',()=>{
  for(const [version,sides,mode,victory,limited] of [
    [11,4,'war','leaders'],[12,2,'war','leaders'],[12,2,'war','leaders',true],
    [12,3,'war','eliminate',true],[12,3,'city','leaders',true],
    [12,4,'city','leaders'],[12,4,'city','eliminate',true]
  ]){
    const limits=limited?['--town-actions','1','--town-trade','1']:[]
    const runAI=run(sides,mode,'--victory',victory,'--verify','--super','--v'+version,...limits)
    assert.equal(runAI.status,0,runAI.stderr)
    const report=JSON.parse(runAI.stdout)
    assert.equal(report.qTrial,version)
    assert.deepEqual([report.options.sides,report.options.fog,report.options.victory],[sides,'all',victory])
    assert.deepEqual(report.options.townLimits,limited?{actions:1,trade:1}:undefined)
    assert.deepEqual(Object.keys(report.total.qControllers),['v'+version])
    assert.ok(report.total.qControllers['v'+version]>0)
    assert.ok(Object.keys(report.total.qPlans).length)
  }
})

test('CLI rejects town quotas outside the engine range',()=>{
  for(const [option,value] of [['town-actions','1000'],['town-trade','0.5']]){
    const result=run(3,'city','--'+option,value)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,new RegExp('Invalid '+option))
  }
})

const key='mistvale:expedition:v1'
async function mobile(t,sides,lang,overrides={}){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  const config={sides,size:sides===2?3:4,mode:sides===2?'war':'city',length:1,seed:9212,difficulty:2,fog:'all',...overrides}
  if(sides>2)config.townLimits??={actions:2,trade:1}
  await page.evaluate(({config,key,lang})=>{
    const state=MV.createExpedition(config)
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,state,initial:state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{config,key,lang})
  await page.reload()
  await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,config.seed)
  await click(page,'autoplay')
  const toggle=page.getByRole('switch',{name:lang==='en'?'Large map command':'大地图指挥'})
  const group=page.locator('#large-models')
  const main=group.locator('[data-do="largeModel:11"]')
  const challenger=group.locator('[data-do="largeModel:12"]')
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  assert.equal(await group.isVisible(),false)
  await toggle.tap()
  assert.equal(await toggle.getAttribute('aria-checked'),'true')
  assert.equal(await main.getAttribute('aria-pressed'),'true')
  assert.equal(await challenger.getAttribute('aria-pressed'),'false')
  assert.equal(await challenger.isEnabled(),true)
  assert.equal((await challenger.innerText()).trim(),lang==='en'?'V12.4 Challenger':'V12.4 挑战者')
  assert.equal(await page.evaluate(()=>MV.qTrial),11)
  for(const el of [page.locator('dialog[open]'),toggle,group,main,challenger]){
    assert.ok(await el.evaluate(node=>node.scrollWidth<=node.clientWidth+1))
  }
  return {page,toggle,main,challenger,group}
}

test('V12.4 selection survives autoplay panel changes and restores the previous controller when disabled',async t=>{
  const ui=await mobile(t,2,'zh')
  if(!ui)return
  const {page,toggle,main,challenger,group}=ui
  await toggle.tap()
  await page.evaluate(()=>{MV.qTrial=9})
  await toggle.tap()
  await challenger.tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),12)
  assert.equal(await main.getAttribute('aria-pressed'),'false')
  await click(page,'quiet:1')
  assert.equal(await challenger.getAttribute('aria-pressed'),'true')
  await main.tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),11)
  await challenger.tap()
  await toggle.tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),9)
  assert.equal(await group.isVisible(),false)
  await toggle.tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),11)
  await challenger.tap()
  await click(page,'normalPilot')
  assert.equal(await page.evaluate(()=>MV.qTrial),9)
  assert.equal(await group.count(),0)
})

test('a declined V12.4 turn falls back through V11 and V10 exactly once on the blue turn',async t=>{
  const ui=await mobile(t,3,'en')
  if(!ui)return
  const {page,challenger}=ui
  await challenger.tap()
  const names=['v12dTurn','v11Turn','v10Turn','v9Turn','v8Turn','v7Turn','v5Turn','companyTurn']
  await page.evaluate(names=>{
    const calls=window.activeVersions=[]
    for(const name of names)MV[name]=s=>{calls.push([name,s.side]);return null}
    MV.ai=(s,opts)=>{
      if(!s.side)calls.push(['super',s.side,opts?.super])
      return {kind:'end'}
    }
  },names)
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.activeVersions),[...names.map(key=>[key,0]),['super',0,true]])
})

for(const [sides,version,overrides] of [
  [2,12,{}],[2,12,{race:4,townLimits:{actions:1,trade:1}}],[3,12,{race:4,mode:'war',victory:'eliminate'}],
  [3,12,{race:4,mode:'city',project:'trade',townLimits:{actions:1,trade:1}}],
  [4,12,{race:1,project:'trade'}],[4,12,{race:4,project:'beacon',victory:'eliminate',townLimits:{actions:1,trade:1}}],[4,11,{}]
])test('mobile '+(version===12?'V12.4':'V11')+' matches Node with '+sides+' armies'+(overrides.townLimits?' under a single action':'')+' and resets on reload',async t=>{
  const ui=await mobile(t,sides,sides===2?'en':'zh',overrides)
  if(!ui)return
  const {page,challenger}=ui
  if(version===12)await challenger.tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),version)
  const {state}=await saved(page,key)
  const prefix=version===12?'v12d':'v11'
  // V11 and the challenger share the same live balance settings in the UI.
  const {M}=await import('../scripts/mistvale-v12d-runtime.mjs')
  const turn=M[prefix+'Turn'](state,M[prefix+'Model'],true),commands=[]
  assert.ok(turn)
  assert.equal(turn.plan.name,M[prefix+'Names'][turn.index])
  if(overrides.townLimits)assert.equal(M.townLimits(state).actions,1)
  while(!state.side&&state.round===1&&state.phase==='playing'){
    const command=turn.next(state)
    assert.ok(command&&M.act(state,command))
    commands.push(command)
    assert.ok(commands.length<6*state.units.length+150)
  }
  assert.ok(commands.length)
  await page.evaluate(prefix=>{
    const report=window.replay={calls:[],commands:[]}
    const decide=MV[prefix+'Turn']
    if(prefix==='v11')MV.v12dTurn=()=>{throw Error('V11 should not call the challenger')}
    MV[prefix+'Turn']=async(s,model,search,running)=>{
      report.calls.push([s.side,model===MV[prefix+'Model'],search,running()])
      const turn=await decide(s,model,search,running)
      if(!turn)return null
      report.index=turn.index
      return {index:turn.index,next(live){
        const command=turn.next(live)
        report.commands.push(command)
        return command
      }}
    }
  },prefix)
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side||MV.board.s.phase!=='playing')
  const log=await page.evaluate(()=>JSON.parse(JSON.stringify(window.replay)))
  assert.deepEqual(log.calls,[[0,true,true,true]])
  assert.equal(log.index,turn.index)
  assert.deepEqual(log.commands,JSON.parse(JSON.stringify(commands)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v11Model|v12(?:d|c|b|x|Wide|Budget|League|Marshal)?Model|largeModel/.test(JSON.stringify(localStorage))))
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===9212)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await click(page,'autoplay')
  assert.equal(await ui.toggle.getAttribute('aria-checked'),'false')
  assert.equal(await ui.group.isVisible(),false)
})

for(const overrides of [{mode:'city'},{victory:'eliminate'}]){
  test('mobile can switch between V12.4 and V11 on a two-army '+(overrides.mode??overrides.victory)+' map',async t=>{
    const ui=await mobile(t,2,'zh',overrides)
    if(!ui)return
    await ui.challenger.tap()
    assert.equal(await ui.page.evaluate(()=>MV.qTrial),12)
    assert.equal(await ui.challenger.getAttribute('aria-pressed'),'true')
    await ui.main.tap()
    assert.equal(await ui.page.evaluate(()=>MV.qTrial),11)
    assert.equal(await ui.main.getAttribute('aria-pressed'),'true')
  })
}
