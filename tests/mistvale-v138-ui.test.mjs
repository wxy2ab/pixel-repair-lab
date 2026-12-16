import assert from 'node:assert/strict'
import test from 'node:test'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click,saved} from './mistvale-browser.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const simulate=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','city',
  '--size','3','--sides','4','--fog','all','--victory','eliminate','--town-actions','1','--town-trade','1',
  '--json',...flags],{encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024})

async function engine(){
  const {M}=await import('../scripts/mistvale-v137-runtime.mjs')
  for(const file of ['v137-relay-weights','v137-relay','v138-actions','v138-finish','v138-march','v138-intercept','v138-weights','v138-policy'])
    await import('../games/mistvale/'+file+'.js')
  return M
}

test('Tides requires opt-in and rejects competing directives and controllers',()=>{
  for(const flags of [[],['--super','--v137b'],['--super','--v137'],['--super','--heroes','full'],
    ['--super','--style','raider'],['--super','--company']]){
    const error=simulate('--v138',...flags)
    assert.notEqual(error.status,0)
    assert.match(error.stderr,/--v138/)
  }
  assert.match(simulate('--help').stdout,/--v138[^\n]*V13\.8 Tides/)
})

test('The V13.8 CLI verifies the four-way fog game under single-action town limits',async()=>{
  const M=await engine()
  const result=simulate('--super','--v138','--verify')
  assert.equal(result.status,0,result.stderr)
  const {qTrial,total}=JSON.parse(result.stdout)
  assert.equal(qTrial,138)
  assert.ok(total.qControllers.v138>0)
  assert.ok(Object.keys(total.qPlans).some(k=>M.v138Names.includes(k)))
})

const key='mistvale:expedition:v1'
async function prepare(t,lang,round){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(90000)
  await page.setViewportSize({width:320,height:568})
  const M=await engine()
  const initial=M.createExpedition({sides:4,race:4,size:3,mode:'city',length:1,seed:135001,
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
  await click(page,'autoplay')
  const model=id=>page.locator('[data-do="largeModel:'+id+'"]')
  const toggle=page.locator('[data-do="largeMap"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await model(11).getAttribute('aria-pressed'),'true')
  assert.equal((await model(138).innerText()).trim(),lang==='zh'?'V13.8 潮变版':'V13.8 Tides')
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  assert.ok(await page.locator('#large-models .btn').evaluateAll(bs=>bs.length>=13&&bs.every(b=>
    b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)))
  await model(138).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),138)
  assert.equal(await model(138).getAttribute('aria-pressed'),'true')
  return {M,page,model,reload}
}

test('Offline Tides follows the same orders as Node in an ongoing Tidekin battle',async t=>{
  const ui=await prepare(t,'zh',18)
  if(!ui)return
  const {M,page,reload}=ui
  const {state}=await saved(page,key)
  const visible=M.v4Visible(state)
  assert.ok(visible.units.some(u=>u.side)&&visible.units.length<state.units.length)
  const turn=await M.v138Turn(state),expected=[]
  while(!state.side&&state.round===18&&state.phase==='playing'){
    const a=turn.nextAsync?await turn.nextAsync(state,()=>true):turn.next(state)
    assert.ok(a&&M.act(state,a))
    expected.push(a)
    assert.ok(expected.length<6*state.units.length+150)
  }
  await page.evaluate(()=>{
    const decide=MV.v138Turn
    window.orders=[]
    MV.v138Turn=async(...args)=>{
      if(args[1]!==MV.v138Model)throw Error('Unexpected Tides model')
      const driver=await decide(...args)
      window.plan=driver.plan.name
      return {async nextAsync(...params){
        const a=driver.nextAsync?await driver.nextAsync(...params):driver.next(params[0])
        window.orders.push(a)
        return a
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===19&&!MV.board.s.side||MV.board.s.phase!=='playing')
  assert.equal(await page.evaluate(()=>window.plan),turn.plan.name)
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v138|largeModel/.test(JSON.stringify(localStorage))))
  await reload()
})

test('Tides carries plans across cloned boards and releases them when switching to Relay',async t=>{
  const ui=await prepare(t,'en',1)
  if(!ui)return
  const {page,model}=ui
  await page.evaluate(()=>{
    window.calls=[]
    window.copies=[]
    const carry=MV.v138Carry
    MV.v138Carry=(before,after)=>{
      window.copies.push([before.side,after?.side??null])
      carry(before,after)
    }
    for(const name of ['v138','v137b','v137'])MV[name+'Turn']=(s,m)=>{
      if(m!==MV[name+'Model'])throw Error('Unexpected model for '+name)
      window.calls.push(name)
      return name==='v137'?{next:()=>({kind:'end'})}:null
    }
    MV.ai=()=>({kind:'end'})
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),['v138','v137b','v137'])
  assert.deepEqual(await page.evaluate(()=>window.copies),[[0,1],[1,2],[2,3],[3,0]])
  await click(page,'autoplay')
  await model(1372).tap()
  assert.equal(await model(138).getAttribute('aria-pressed'),'false')
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===3&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),['v138','v137b','v137','v137b','v137'])
  assert.deepEqual(await page.evaluate(()=>window.copies),[[0,1],[1,2],[2,3],[3,0],[0,null]])
})
