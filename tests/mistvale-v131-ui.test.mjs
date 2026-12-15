import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click,saved} from './mistvale-browser.mjs'
import {M} from '../scripts/mistvale-v131-runtime.mjs'

const key='mistvale:expedition:v1'
const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
test('V13.1 requires an exclusive super controller and reports its own version',()=>{
  const run=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--size','3',
    '--sides','2','--fog','all','--town-actions','2','--town-trade','1','--v131','--json',...flags],
    {encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024})
  for(const flags of [[],['--super','--v13'],['--super','--heroes','full']]){
    const invalid=run(...flags)
    assert.notEqual(invalid.status,0)
    assert.match(invalid.stderr,/--v131/)
  }
  const success=run('--super','--verify')
  assert.equal(success.status,0,success.stderr)
  const {qTrial,total}=JSON.parse(success.stdout)
  assert.equal(qTrial,131)
  assert.ok(total.qControllers.v131>0)
  assert.ok(Object.keys(total.qPlans).some(name=>M.v131Names.includes(name)))
})

async function open(t,sides){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  const config={sides,seed:131040+sides,size:sides===3?4:3,race:sides===2?5:sides===3?4:1,
    mode:sides===2?'war':'city',length:1,difficulty:2,fog:'all',victory:sides===2?'leaders':'eliminate',
    townLimits:sides===2?{actions:2,trade:1}:sides===3?{actions:1,trade:1}:{actions:3,trade:1,craft:1,train:1,build:1}}
  await page.evaluate(({config,key})=>{
    const state=MV.createExpedition(config)
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,state,initial:state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang:config.sides===3?'en':'zh',superPilot:true,quiet:true,heroMode:'assist'}))
  },{key,config})
  const reload=async()=>{
    await page.reload()
    await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,config.seed)
    assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  }
  await reload()
  await click(page,'autoplay')
  const toggle=page.locator('[data-do="largeMap"]')
  const button=id=>page.locator('[data-do="largeModel:'+id+'"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await button(11).getAttribute('aria-pressed'),'true')
  await button(131).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),131)
  return {page,button,toggle,reload}
}

for(const sides of [2,3,4])test('V13.1 mobile selection and first turn match Node for '+sides+' armies',async t=>{
  const ui=await open(t,sides)
  if(!ui)return
  const {page,button,toggle,reload}=ui
  for(const version of [11,12,13,131]){
    assert.ok(await button(version).evaluate(b=>b.offsetHeight>=44&&b.scrollHeight<=b.clientHeight+1&&b.scrollWidth<=b.clientWidth+1))
  }
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  await button(13).tap()
  assert.equal(await button(131).getAttribute('aria-pressed'),'false')
  assert.equal(await page.evaluate(()=>MV.qTrial),13)
  await toggle.tap()
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await toggle.tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),11)
  await button(131).tap()
  assert.equal(await button(131).getAttribute('aria-pressed'),'true')
  const {state}=await saved(page,key)
  const expected=[],driver=M.v131Turn(state)
  assert.equal(driver.plan.name,M.v131Names[driver.index])
  while(!state.side&&state.round===1&&state.phase==='playing'){
    const action=driver.next(state)
    assert.ok(action&&M.act(state,action))
    expected.push(action)
    assert.ok(expected.length<6*state.units.length+150)
  }
  await page.evaluate(()=>{
    window.orders=[]
    const decide=MV.v131Turn
    MV.v131Turn=async(...args)=>{
      const driver=await decide(...args)
      return {next(s){
        const action=driver.next(s)
        window.orders.push(action)
        return action
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side||MV.board.s.phase!=='playing')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v131Model|v131Weights|largeModel/.test(JSON.stringify(localStorage))))
  await reload()
})

test('V13.1 defers to V13, V12.4 and V11 in order on the player turn',async t=>{
  const ui=await open(t,2)
  if(!ui)return
  const {page}=ui
  await page.evaluate(()=>{
    window.delegates=[]
    for(const name of ['v131','v13','v12d','v11'])MV[name+'Turn']=s=>{
      window.delegates.push([name,s.side])
      return name==='v11'?{next:()=>({kind:'end'})}:null
    }
    MV.ai=()=>({kind:'end'})
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.delegates),[['v131',0],['v13',0],['v12d',0],['v11',0]])
})
