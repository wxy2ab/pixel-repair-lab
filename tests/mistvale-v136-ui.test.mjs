import assert from 'node:assert/strict'
import test from 'node:test'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click,saved} from './mistvale-browser.mjs'

const key='mistvale:expedition:v1'
const models=[
  {name:'v136',id:136,title:'V13.6'},
  {name:'v136b',id:1362,title:'V13.6b'}
]
const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const simulate=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--size','3',
  '--sides','3','--fog','all','--town-actions','1','--town-trade','1','--json',...flags],
  {encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024})

for(const {name,title} of models)test(title+' CLI requires explicit opt-in without competing orders or controllers',()=>{
  for(const flags of [[],['--super','--v135'],['--super','--heroes','full'],['--super','--style','raider']]){
    const bad=simulate('--'+name,...flags)
    assert.notEqual(bad.status,0)
    assert.ok(bad.stderr.includes('--'+name))
  }
})

test('The CLI rejects selecting both Replay and Finisher',()=>{
  const bad=simulate('--super','--v136','--v136b')
  assert.notEqual(bad.status,0)
  assert.match(bad.stderr,/Choose one of .*--v136, --v136b/)
})

for(const {name,id,title} of models)test(title+' CLI records its own controller and plans on a three-way map',async()=>{
  const {M}=await import('../scripts/mistvale-v136-runtime.mjs')
  const result=simulate('--'+name,'--super','--verify')
  assert.equal(result.status,0,result.stderr)
  const {qTrial,total}=JSON.parse(result.stdout)
  assert.equal(qTrial,id)
  assert.ok(total.qControllers[name]>0)
  assert.equal(total.qControllers.v1362,undefined)
  if(id===136)assert.equal(total.qControllers.v136b,undefined)
  assert.ok(Object.keys(total.qPlans).some(plan=>M.v136Names.includes(plan)))
})

// Use a reproducible save built entirely with ordinary AI before either
// Replay implementation runs. Both openings feature contact through fog.
async function prepare(t,{sides,race,lang,width},round=1){
  const {M}=await import('../scripts/mistvale-v136-runtime.mjs')
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(90000)
  await page.setViewportSize({width,height:568})
  const initial=M.createExpedition({sides,race,size:3,mode:'city',length:1,seed:135001,
    difficulty:2,fog:'all',victory:'eliminate',townLimits:{actions:1,trade:1}})
  const state=structuredClone(initial)
  for(let i=0;state.round<round;i++)assert.ok(i<1500&&state.phase==='playing'&&M.act(state,M.ai(state)))
  assert.ok(!state.side&&M.valid(state))
  const raw=JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial,state,log:[]})
  await page.evaluate(({key,lang,raw})=>{
    localStorage.setItem(key,raw)
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{key,lang,raw})
  const reload=async()=>{
    await page.reload()
    await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===135001)
    assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  }
  await reload()
  assert.equal(await page.evaluate(()=>MV.board.s.round),round)
  await click(page,'autoplay')
  const toggle=page.locator('[data-do="largeMap"]')
  const model=id=>page.locator('[data-do="largeModel:'+id+'"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await model(11).getAttribute('aria-pressed'),'true')
  assert.equal((await model(136).innerText()).trim(),lang==='zh'?'V13.6 复盘版':'V13.6 Replay')
  assert.equal((await model(1362).innerText()).trim(),lang==='zh'?'V13.6b 收尾版':'V13.6b Finisher')
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  for(const id of [11,12,13,131,132,133,134,135,136,1362]){
    assert.ok(await model(id).evaluate(b=>b.offsetHeight>=44&&b.scrollHeight<=b.clientHeight+1&&b.scrollWidth<=b.clientWidth+1))
  }
  await model(136).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),136)
  await model(1362).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),1362)
  assert.equal(await model(1362).getAttribute('aria-pressed'),'true')
  assert.equal(await model(136).getAttribute('aria-pressed'),'false')
  await toggle.tap()
  assert.ok(await page.locator('#large-models').isHidden())
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await toggle.tap()
  assert.equal(await model(11).getAttribute('aria-pressed'),'true')
  await model(135).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),135)
  await model(136).tap()
  assert.equal(await model(135).getAttribute('aria-pressed'),'false')
  assert.equal(await model(136).getAttribute('aria-pressed'),'true')
  assert.equal(await model(1362).getAttribute('aria-pressed'),'false')
  return {M,page,model,reload}
}

const tide={race:4,sides:4,lang:'zh',width:320}
const dusk={race:1,sides:2,lang:'en',width:390}
for(const {name,id,title} of models)for(const fixture of [tide,dusk])test(title+' offline orders agree with Node in '+(fixture===tide?'a four-way Tidekin battle':'an undead duel'),async t=>{
  const ui=await prepare(t,fixture,18)
  if(!ui)return
  const {M,page,model,reload}=ui
  if(id===1362){
    await import('../games/mistvale/v136-window.js')
    await import('../games/mistvale/v136-safety.js')
    assert.notEqual(M.v136bModel,M.v136Model)
    await model(id).tap()
  }
  const {state}=await saved(page,key)
  const visible=M.v4Visible(state)
  assert.ok(visible.units.some(u=>u.side)&&visible.units.length<state.units.length)
  const driver=await M[name+'Turn'](state),expected=[]
  assert.equal(driver.plan.name,M.v136Names[driver.index])
  while(!state.side&&state.round===18&&state.phase==='playing'){
    const a=driver.nextAsync?await driver.nextAsync(state,()=>true):driver.next(state)
    assert.ok(a&&M.act(state,a))
    expected.push(a)
    assert.ok(expected.length<6*state.units.length+150)
  }
  await page.evaluate(name=>{
    window.orders=[]
    const decide=MV[name+'Turn']
    MV[name+'Turn']=async(...args)=>{
      if(args[1]!==MV[name+'Model'])throw Error('Unexpected model for '+name)
      const turn=await decide(...args)
      window.plan=turn.plan.name
      return {async nextAsync(...params){
        const a=turn.nextAsync?await turn.nextAsync(...params):turn.next(params[0])
        window.orders.push(a)
        return a
      }}
    }
  },name)
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===19&&!MV.board.s.side||MV.board.s.phase!=='playing')
  assert.equal(await page.evaluate(()=>window.plan),driver.plan.name)
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v136|largeModel/.test(JSON.stringify(localStorage))))
  await reload()
})

test('Finisher can fall back through Replay and earlier controllers never invoke a newer one',async t=>{
  const ui=await prepare(t,{...tide,lang:'en'})
  if(!ui)return
  const {page,model}=ui
  await page.evaluate(()=>{
    window.calls=[]
    for(const name of ['v136b','v136','v135','v134'])MV[name+'Turn']=s=>{
      window.calls.push([name,s.side])
      return name==='v134'?{next:()=>({kind:'end'})}:null
    }
    MV.ai=()=>({kind:'end'})
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),[['v136',0],['v135',0],['v134',0]])
  await click(page,'autoplay')
  await model(135).tap()
  await page.evaluate(()=>{window.calls=[]})
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===3&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),[['v135',0],['v134',0]])
  await click(page,'autoplay')
  await model(1362).tap()
  await page.evaluate(()=>{window.calls=[]})
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===4&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),[['v136b',0],['v136',0],['v135',0],['v134',0]])
})
