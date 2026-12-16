import assert from 'node:assert/strict'
import test from 'node:test'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click,saved} from './mistvale-browser.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const simulate=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war',
  '--size','3','--sides','3','--fog','all','--town-actions','1','--town-trade','1','--json',...flags],
  {encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024})

test('Campaigner is opt-in and cannot be selected alongside a previous controller',()=>{
  for(const flags of [[],['--super','--v136b'],['--super','--v136'],['--super','--heroes','full'],['--super','--style','raider']]){
    const result=simulate('--v137',...flags)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,/--v137/)
  }
  assert.match(simulate('--help').stdout,/--v137[^\n]*V13\.7 Campaigner/)
})

test('The V13.7 CLI uses Campaigner and verifies its orders on a three-way full-fog map',async()=>{
  const {M}=await import('../scripts/mistvale-v137-runtime.mjs')
  const result=simulate('--super','--v137','--verify')
  assert.equal(result.status,0,result.stderr)
  const {qTrial,total}=JSON.parse(result.stdout)
  assert.equal(qTrial,137)
  assert.ok(total.qControllers.v137>0)
  assert.ok(Object.keys(total.qPlans).some(k=>M.v137Names.includes(k)))
})

test('Relay requires opt-in, rejects mixed controllers and verifies a full-fog game',()=>{
  for(const flags of [[],['--super','--v137'],['--super','--v136b'],['--super','--heroes','full']]){
    const failure=simulate('--v137b',...flags)
    assert.notEqual(failure.status,0)
    assert.match(failure.stderr,/--v137b/)
  }
  assert.match(simulate('--help').stdout,/--v137b[^\n]*V13\.7b Relay/)
  const game=simulate('--super','--v137b','--verify')
  assert.equal(game.status,0,game.stderr)
  const {qTrial,total}=JSON.parse(game.stdout)
  assert.equal(qTrial,1372)
  assert.ok(total.qControllers.v137b>0)
  assert.ok(total.qPlans.base>0)
})

const key='mistvale:expedition:v1'
const tide={sides:4,race:4,width:320,lang:'zh'}
const dusk={sides:2,race:1,width:390,lang:'en'}

async function prepare(t,{sides,race,width,lang},round){
  const {M}=await import('../scripts/mistvale-v137-runtime.mjs')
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
  const model=id=>page.locator('[data-do="largeModel:'+id+'"]')
  const toggle=page.locator('[data-do="largeMap"]')
  await click(page,'autoplay')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await model(11).getAttribute('aria-pressed'),'true')
  assert.equal((await model(137).innerText()).trim(),lang==='zh'?'V13.7 连携版':'V13.7 Campaigner')
  assert.equal((await model(1372).innerText()).trim(),lang==='zh'?'V13.7b 接力版':'V13.7b Relay')
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  assert.ok(await page.locator('#large-models .btn').evaluateAll(bs=>bs.length>=12&&bs.every(b=>
    b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)))
  await model(137).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),137)
  await toggle.tap()
  assert.ok(await page.locator('#large-models').isHidden())
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await toggle.tap()
  assert.equal(await model(11).getAttribute('aria-pressed'),'true')
  await model(1362).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),1362)
  await model(137).tap()
  assert.equal(await model(1362).getAttribute('aria-pressed'),'false')
  assert.equal(await model(137).getAttribute('aria-pressed'),'true')
  return {M,page,model,reload}
}

for(const fixture of [tide,dusk])test('Offline V13.7 agrees with Node in '+(fixture===tide?'a four-way Tidekin battle':'an undead duel'),async t=>{
  const ui=await prepare(t,fixture,18)
  if(!ui)return
  const {M,page,reload}=ui
  const {state}=await saved(page,key)
  assert.equal(state.round,18)
  const visible=M.v4Visible(state)
  assert.ok(visible.units.some(u=>u.side)&&visible.units.length<state.units.length)
  const driver=await M.v137Turn(state),expected=[]
  assert.equal(driver.plan.name,M.v137Names[driver.index])
  while(!state.side&&state.round===18&&state.phase==='playing'){
    const a=driver.nextAsync?await driver.nextAsync(state,()=>true):driver.next(state)
    assert.ok(a&&M.act(state,a))
    expected.push(a)
    assert.ok(expected.length<6*state.units.length+150)
  }
  await page.evaluate(()=>{
    const decide=MV.v137Turn
    window.orders=[]
    MV.v137Turn=async(...args)=>{
      if(args[1]!==MV.v137Model)throw Error('Unexpected V13.7 model')
      const turn=await decide(...args)
      window.plan=turn.plan.name
      return {async nextAsync(...params){
        const action=turn.nextAsync?await turn.nextAsync(...params):turn.next(params[0])
        window.orders.push(action)
        return action
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===19&&!MV.board.s.side||MV.board.s.phase!=='playing')
  assert.equal(await page.evaluate(()=>window.plan),driver.plan.name)
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v137|largeModel/.test(JSON.stringify(localStorage))))
  await reload()
})

test('A plan follows accepted orders through cloned boards, and changing controllers clears it',async t=>{
  const ui=await prepare(t,dusk,1)
  if(!ui)return
  const {page,model}=ui
  await page.evaluate(()=>{
    const decide=MV.v137Turn
    window.turns=[]
    MV.v137Select=()=> 'muster'
    MV.v137Turn=async(s,m,...args)=>{
      await decide(s,{...m,trace:t=>window.turns.push([t.round,t.start,t.plan])},...args)
      return {next:()=>({kind:'end'})}
    }
    MV.ai=()=>({kind:'end'})
  })
  for(let round=1;round<=3;round++){
    if(round>1)await click(page,'autoplay')
    if(round===3){
      await model(135).tap()
      await model(137).tap()
    }
    await click(page,'auto:once')
    await page.waitForFunction(n=>MV.board.s.round===n&&!MV.board.s.side,round+1)
  }
  assert.deepEqual(await page.evaluate(()=>window.turns),[[1,1,'muster'],[2,1,'muster'],[3,3,'muster']])
})

test('Relay keeps observations across cloned boards, clears them on switch and cancels pending work',async t=>{
  const ui=await prepare(t,{...dusk,width:320},19)
  if(!ui)return
  const {page,model}=ui
  await model(1372).tap()
  assert.equal(await model(1372).getAttribute('aria-pressed'),'true')
  assert.equal(await model(137).getAttribute('aria-pressed'),'false')
  assert.equal(await page.evaluate(()=>MV.qTrial),1372)
  await page.evaluate(()=>{
    const decide=MV.v137bTurn,features=MV.v137bFeatures
    window.turns=[]
    window.decisions=[]
    MV.v137bFeatures=(f,history,rules)=>{
      window.decisions.push([f.round,history.map(x=>x.round)])
      return features(f,history,rules)
    }
    MV.v137bTurn=async(s,m,...args)=>{
      if(m!==MV.v137bModel)throw Error('Unexpected Relay model')
      const turn=await decide(s,m,...args)
      window.turns.push([s.round,turn.plan.name])
      if(s.round!==21)return turn
      await new Promise(resolve=>{window.releaseDecision=resolve})
      window.cancelled=turn.next(s)===null
      return turn
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===20&&!MV.board.s.side)
  await click(page,'autoplay')
  await model(137).tap()
  await model(1372).tap()
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===21&&!MV.board.s.side)
  const before=await saved(page,key)
  await click(page,'autoplay')
  await click(page,'auto:all')
  await page.waitForFunction(()=>!!window.releaseDecision)
  assert.deepEqual(await page.evaluate(()=>window.decisions),[[21,[20]]])
  assert.deepEqual(await page.evaluate(()=>window.turns.slice(0,2)),[[19,'reserveCorps'],[20,'reserveCorps']])
  await click(page,'stop')
  await page.evaluate(()=>window.releaseDecision())
  await page.waitForFunction(()=>window.cancelled!==undefined)
  assert.equal(await page.evaluate(()=>window.cancelled),true)
  assert.deepEqual(await saved(page,key),before)
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v137|largeModel/.test(JSON.stringify(localStorage))))
})

test('Controller fallback follows release order, including the non-monotonic ID of V13.6b',async t=>{
  const ui=await prepare(t,{...tide,lang:'en'},1)
  if(!ui)return
  const {page,model}=ui
  await page.evaluate(()=>{
    for(const name of ['v137b','v137','v136b','v136','v135'])MV[name+'Turn']=(s,m)=>{
      if(m!==MV[name+'Model'])throw Error('Unexpected model for '+name)
      window.calls.push([name,s.side])
      return name==='v135'?{next:()=>({kind:'end'})}:null
    }
    MV.ai=()=>({kind:'end'})
  })
  await model(1372).tap()
  for(const [i,id] of [1372,137,1362,136].entries()){
    if(i){
      await click(page,'autoplay')
      await model(id).tap()
    }
    await page.evaluate(()=>{window.calls=[]})
    await click(page,'auto:once')
    await page.waitForFunction(round=>MV.board.s.round===round&&!MV.board.s.side,i+2)
    const expected=['v137b','v137','v136b','v136','v135'].slice(i).map(k=>[k,0])
    assert.deepEqual(await page.evaluate(()=>window.calls),expected)
  }
})
