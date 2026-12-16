import assert from 'node:assert/strict'
import test from 'node:test'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {click,offline,saved} from './mistvale-browser.mjs'

const engine=()=>import('../scripts/mistvale-v1312-runtime.mjs').then(m=>m.M)
const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const simulate=(...options)=>spawnSync(process.execPath,[cli,...options],{encoding:'utf8',windowsHide:true})
const key='mistvale:expedition:v1'

test('Offline support report filters the original losses and fits small screens in both languages',async t=>{
  const page=await offline(t,true)
  if(!page)return
  await page.goto(new URL('../release/Mistvale-V13.12.html',import.meta.url).href)
  for(const lang of ['zh','en']){
    const root=page.locator('main:visible')
    assert.equal(await root.getAttribute('lang'),lang)
    for(const width of [320,390,1200]){
      await page.setViewportSize({width,height:740})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    assert.equal(await root.locator('article:visible').count(),39)
    await root.locator('[data-key=kind]').selectOption('buff')
    assert.equal(await root.locator('output').textContent(),'16 / 39')
    await root.locator('[data-key=kind]').selectOption('')
    await root.locator('[data-key=main]').selectOption('caster')
    assert.equal(await root.locator('article:visible').count(),21)
    assert.ok(!/NaN|undefined/.test(await root.textContent()))
    await page.locator('#lang').tap()
  }
})

test('Offensive Support requires opt-in, a single version and compatible settings',()=>{
  assert.match(simulate('--help').stdout,/--v1312[^\n]*V13\.12 Offensive Support/)
  for(const flags of [[],['--super','--v1311'],['--super','--v131'],['--super','--v137b'],
    ['--super','--heroes','full'],['--super','--style','raider'],['--super','--company']]){
    const result=simulate('--v1312',...flags)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,/--v1312/)
  }
})

test('Four-way fog matches account for each extra cast separately from the opening plan',async()=>{
  const M=await engine()
  const result=simulate('--super','--v1312','--verify','--json','--suite','random','--mode','city',
    '--size','3','--sides','4','--fog','all','--town-actions','1','--town-trade','1',
    '--victory','eliminate','--seed','2027')
  assert.equal(result.status,0,result.stderr)
  const {qTrial,total,games}=JSON.parse(result.stdout)
  assert.equal(qTrial,1312)
  assert.ok(total.qControllers.v1312>0)
  assert.ok(Object.keys(total.qPlans).some(k=>M.v1312Names.includes(k)))
  const {byKind,bySkill,completed,stopped}=total.qAssists
  assert.deepEqual(total.qAssists,games[0].metrics.qAssists)
  assert.equal(byKind.buff+byKind.debuff,completed+stopped)
  assert.ok(completed+stopped<=games[0].rounds)
  for(const kind of ['buff','debuff']){
    const casts=Object.entries(bySkill).filter(([id])=>M.skills[id].kind===kind)
    assert.equal(byKind[kind],casts.reduce((n,[,count])=>n+count,0))
    for(const [id,count] of casts)assert.ok(total.skills.player[id]>=count)
  }
})

// Both lanes start on open terrain with an allied caster in range. The
// learned policy may legally keep the direct shot. Neither outcome nor
// the decision to spend SP is hard-coded to a particular combat seed.
function lane(M,kind){
  const s=M.createExpedition({sides:2,race:0,size:3,mode:'war',length:1,seed:131163,
    difficulty:2,victory:'eliminate'})
  s.units=s.units.filter(u=>u.type==='leader')
  Object.assign(s.units.find(u=>!u.side),{mp:0,acted:true})
  s.gold.fill(0)
  for(const stock of s.eco.stocks)for(const k in stock)stock[k]=0
  s.bag={}
  s.commands[0].points=0
  function place(type,y,side=0,branch=0){
    const u=Object.assign(M.spawn(s,{type,x:14,y,z:0,side}),{mp:0,branch})
    u.hp=M.stats(u).hp
    assert.ok(M.canStand(s,u,u))
    return u
  }
  const buff=kind==='buff'
  place(buff?'briarbow':'skybow',7)
  if(buff)place('sunwing',5)
  else place('rider',8,0,1)
  place(buff?'thornbow':'archer',10,1).hp=buff?14:24
  assert.ok(M.valid(s))
  return s
}

async function prepare(t,lang,kind){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  const M=await engine(),s=lane(M,kind)
  const raw=JSON.stringify({version:1,landRules:2,atlas:s.atlas??3,initial:s,state:s,log:[]})
  await page.evaluate(({key,lang,raw})=>{
    localStorage.setItem(key,raw)
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{key,lang,raw})
  const reload=async()=>{
    await page.reload()
    await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,s.config.seed)
    assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  }
  await reload()
  await click(page,'autoplay')
  const model=id=>page.locator('[data-do="largeModel:'+id+'"]')
  const toggle=page.locator('[data-do="largeMap"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await model(11).getAttribute('aria-pressed'),'true')
  assert.equal((await model(1312).innerText()).trim(),lang==='zh'?'V13.12 进攻协同版':'V13.12 Offensive Support')
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  assert.ok(await page.locator('#large-models .btn').evaluateAll(bs=>bs.length>=17&&bs.every(b=>
    b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)))
  await model(1311).tap()
  await model(1312).tap()
  assert.equal(await model(1311).getAttribute('aria-pressed'),'false')
  assert.equal(await page.evaluate(()=>MV.qTrial),1312)
  assert.equal(await model(1312).getAttribute('aria-pressed'),'true')
  return {M,page,model,reload}
}

for(const [lang,kind] of [['zh','buff'],['en','debuff']]){
  test('Offline Offensive Support agrees with Node when evaluating a '+kind,async t=>{
    const ui=await prepare(t,lang,kind)
    if(!ui)return
    const {M,page,reload}=ui,{state}=await saved(page,key)
    const expected=[],decisions=[]
    const model=M.v1312Model
    assert.ok(model.weights)
    // Make movement available on a private copy. The support cast still
    // helps the same strike, but the caster now has a legal alternative.
    const direct=M.v1310Turn(structuredClone(state)).next(state)
    const [stationary,mobile]=await page.evaluate(action=>{
      const board=structuredClone(MV.board.s)
      const option=()=>MV.v1312Options(board,action)[0]
      const current=option()
      const caster=board.units.find(u=>u.id===current.cast.id)
      caster.mp=MV.stats(caster).mp
      return [current,option()]
    },direct)
    assert.equal(stationary.kind,kind)
    assert.deepEqual(mobile.cast,stationary.cast)
    assert.equal(mobile.x.net,stationary.x.net)
    assert.ok(mobile.x.mobileCost>stationary.x.mobileCost)
    assert.equal(mobile.x.altWalk,1)
    const pilot=await M.v1312Turn(state,{...model,assist(rows){
      const i=M.v1312Pick(rows,model.weights)
      decisions.push({index:expected.length,rows,i})
      return i
    }})
    while(!state.side&&state.round===1&&state.phase==='playing'){
      const a=pilot.nextAsync?await pilot.nextAsync(state,()=>true):pilot.next(state)
      assert.ok(a&&M.act(state,a))
      expected.push(a)
      assert.ok(expected.length<30)
    }
    assert.ok(decisions.some(d=>d.rows.some(p=>p.kind===kind)))
    assert.deepEqual(decisions[0].rows[0].x,stationary.x)
    assert.ok(decisions.filter(d=>d.i>=0).length<=1)
    for(const {index,rows,i} of decisions){
      if(i>=0)assert.deepEqual(expected[index],rows[i].cast)
      assert.deepEqual(expected[index+Number(i>=0)],rows[0].attack)
    }
    await page.evaluate(()=>{
      const decide=MV.v1312Turn
      window.orders=[]
      MV.v1312Turn=async(...args)=>{
        if(args[1]!==MV.v1312Model)throw Error('Unexpected Offensive Support model')
        const pilot=await decide(...args)
        return {async nextAsync(...params){
          const a=pilot.nextAsync?await pilot.nextAsync(...params):pilot.next(params[0])
          window.orders.push(a)
          return a
        }}
      }
    })
    await click(page,'auto:once')
    await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
    assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
    assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v1312|largeModel/.test(JSON.stringify(localStorage))))
    await reload()
  })
}

test('Offensive Support falls back to V13.11 and clears memory on switching',async t=>{
  const ui=await prepare(t,'en','debuff')
  if(!ui)return
  const {page,model}=ui
  await page.evaluate(()=>{
    window.calls=[]
    window.copies=[]
    const carry=MV.v1312Carry
    MV.v1312Carry=(before,after)=>{
      window.copies.push([before.side,after?.side??null])
      carry(before,after)
    }
    for(const name of ['v1312','v1311','v1310'])MV[name+'Turn']=(s,m)=>{
      if(m!==MV[name+'Model'])throw Error('Unexpected model for '+name)
      window.calls.push(name)
      return name==='v1311'?{next:()=>({kind:'end'})}:null
    }
    MV.ai=()=>({kind:'end'})
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),['v1312','v1311'])
  assert.deepEqual(await page.evaluate(()=>window.copies),[[0,1],[1,0]])
  await click(page,'autoplay')
  await model(1311).tap()
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===3&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),['v1312','v1311','v1311'])
  assert.deepEqual(await page.evaluate(()=>window.copies),[[0,1],[1,0],[0,null]])
})
