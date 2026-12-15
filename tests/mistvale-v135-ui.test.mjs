import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click,saved} from './mistvale-browser.mjs'
import {M} from '../scripts/mistvale-v135-runtime.mjs'

const key='mistvale:expedition:v1'
const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const seed=135001

test('V13.5 CLI requires exclusive opt-in and reports the chosen controller',()=>{
  const run=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--size','3',
    '--sides','2','--fog','partial','--town-actions','1','--town-trade','1','--v135','--json',...flags],
    {encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024})
  for(const flags of [[],['--super','--v134'],['--super','--heroes','full'],['--super','--style','raider']]){
    const bad=run(...flags)
    assert.notEqual(bad.status,0)
    assert.match(bad.stderr,/--v135/)
  }
  const ok=run('--super','--verify')
  assert.equal(ok.status,0,ok.stderr)
  const {qTrial,total}=JSON.parse(ok.stdout)
  assert.equal(qTrial,135)
  assert.ok(total.qControllers.v135>0)
  assert.ok(Object.keys(total.qPlans).some(name=>M.v135Names.includes(name)))
})

async function open(t,{sides,race,lang,width},round){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(90000)
  await page.setViewportSize({width,height:568})
  const initial=M.createExpedition({sides,size:3,mode:'city',length:1,seed,race,
    difficulty:2,fog:'all',victory:'eliminate',townLimits:{actions:1,trade:1}})
  const state=structuredClone(initial)
  for(let n=0;state.round<round;n++)assert.ok(n<1500&&state.phase==='playing'&&M.act(state,M.ai(state)))
  assert.ok(!state.side&&M.valid(state))
  const raw=JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial,state,log:[]})
  await page.evaluate(({key,raw,lang})=>{
    localStorage.setItem(key,raw)
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{key,raw,lang})
  const reload=async()=>{
    await page.reload()
    await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,seed)
    assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  }
  await reload()
  assert.equal(await page.evaluate(()=>MV.board.s.round),round)
  await click(page,'autoplay')
  const toggle=page.locator('[data-do="largeMap"]')
  const button=id=>page.locator('[data-do="largeModel:'+id+'"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await button(11).getAttribute('aria-pressed'),'true')
  assert.equal((await button(135).innerText()).trim(),lang==='zh'?'V13.5 围城版':'V13.5 Siegecraft')
  for(const id of [11,12,13,131,132,133,134,135]){
    assert.ok(await button(id).evaluate(b=>b.offsetHeight>=44&&b.scrollHeight<=b.clientHeight+1&&b.scrollWidth<=b.clientWidth+1))
  }
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  await button(135).tap()
  await toggle.tap()
  assert.equal(await page.locator('#large-models').isHidden(),true)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await toggle.tap()
  assert.equal(await button(11).getAttribute('aria-pressed'),'true')
  await button(134).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),134)
  await button(135).tap()
  assert.equal(await button(134).getAttribute('aria-pressed'),'false')
  assert.equal(await button(135).getAttribute('aria-pressed'),'true')
  assert.equal(await page.evaluate(()=>MV.qTrial),135)
  return {page,reload}
}

// Both fixtures have contact through full fog while other units remain unseen.
const tide={sides:4,race:4,lang:'zh',width:320}
const dusk={sides:2,race:1,lang:'en',width:390}
for(const fixture of [tide,dusk])test('V13.5 offline orders match Node in '+(fixture===tide?'a four-way Tidekin battle':'an undead duel'),async t=>{
  const ui=await open(t,fixture,18)
  if(!ui)return
  const {page,reload}=ui
  const {state}=await saved(page,key)
  const visible=M.v4Visible(state)
  assert.ok(visible.units.some(u=>u.side)&&visible.units.length<state.units.length)
  const driver=await M.v135Turn(state),expected=[]
  assert.equal(driver.plan.name,M.v135Names[driver.index])
  while(!state.side&&state.round===18&&state.phase==='playing'){
    const a=driver.nextAsync?await driver.nextAsync(state,()=>true):driver.next(state)
    assert.ok(a&&M.act(state,a))
    expected.push(a)
    assert.ok(expected.length<6*state.units.length+150)
  }
  await page.evaluate(()=>{
    window.orders=[]
    const decide=MV.v135Turn
    MV.v135Turn=async(...args)=>{
      const turn=await decide(...args)
      if(args[1]!==MV.v135Model)throw Error('Unexpected V13.5 model')
      window.plan=turn.plan.name
      return {async nextAsync(...params){
        const a=turn.nextAsync?await turn.nextAsync(...params):turn.next(params[0])
        window.orders.push(a)
        return a
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===19&&!MV.board.s.side||MV.board.s.phase!=='playing')
  assert.equal(await page.evaluate(()=>window.plan),driver.plan.name)
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v135|largeModel/.test(JSON.stringify(localStorage))))
  await reload()
})

test('V13.5 declines to V13.4 then V13.3 on the player turn only',async t=>{
  const ui=await open(t,{...tide,lang:'en'},1)
  if(!ui)return
  const {page}=ui
  await page.evaluate(()=>{
    window.calls=[]
    for(const name of ['v135','v134','v133','v132','v131','v13'])MV[name+'Turn']=s=>{
      window.calls.push([name,s.side])
      return name==='v133'?{next:()=>({kind:'end'})}:null
    }
    MV.ai=()=>({kind:'end'})
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),[['v135',0],['v134',0],['v133',0]])
})
