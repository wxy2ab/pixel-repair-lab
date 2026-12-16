import assert from 'node:assert/strict'
import test from 'node:test'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click,saved} from './mistvale-browser.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const simulate=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','city',
  '--size','3','--sides','4','--fog','all','--town-actions','1','--town-trade','1',
  '--victory','eliminate','--json',...flags],{encoding:'utf8',windowsHide:true})
const key='mistvale:expedition:v1'

const engine=()=>import('../scripts/mistvale-v1311-runtime.mjs').then(r=>r.M)

test('Turn Synergy requires super autoplay, compatible settings and one controller',()=>{
  assert.match(simulate('--help').stdout,/--v1311[^\n]*V13\.11 Turn Synergy/)
  for(const flags of [[],['--super','--v1310'],['--super','--v131'],['--super','--v137b'],
    ['--super','--heroes','full'],['--super','--style','raider'],['--super','--company']]){
    const result=simulate('--v1311',...flags)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,/--v1311/)
  }
})

test('Turn Synergy validates a four-way fog match with a single town action and trade',async()=>{
  const M=await engine()
  const result=simulate('--super','--v1311','--verify','--seed','2027')
  assert.equal(result.status,0,result.stderr)
  const {qTrial,total}=JSON.parse(result.stdout)
  assert.equal(qTrial,1311)
  assert.ok(total.qControllers.v1311>0)
  assert.ok(Object.keys(total.qPlans).some(k=>M.v1311Names.includes(k)))
  const {byKind,bySkill,completed,stopped}=total.qAssists
  assert.ok(completed>0)
  assert.equal(byKind.buff+byKind.debuff,completed+stopped)
  for(const kind of ['buff','debuff']){
    const count=Object.entries(bySkill).reduce((sum,[id,n])=>sum+(M.skills[id].kind===kind?n:0),0)
    assert.equal(byKind[kind],count)
  }
})

// Both archers face counterfire. V13.10 opens with the shot in each case.
// The caster has no direct shot and can improve the exchange before it fires.
function encounter(M,kind){
  const s=M.createExpedition({sides:2,race:0,size:3,mode:'war',length:1,seed:131163,
    difficulty:2,victory:'eliminate'})
  s.units=s.units.filter(u=>u.type==='leader')
  Object.assign(s.units.find(u=>!u.side),{mp:0,acted:true})
  s.gold.fill(0)
  for(const stock of s.eco.stocks)for(const k in stock)stock[k]=0
  s.bag={}
  s.commands[0].points=0
  function add(type,y,side=0,branch=0){
    const u=Object.assign(M.spawn(s,{type,x:14,y,z:0,side}),{mp:0,branch})
    u.hp=M.stats(u).hp
    assert.ok(M.canStand(s,u,u))
    return u.id
  }
  const archer=add(kind==='buff'?'briarbow':'skybow',7)
  const caster=kind==='buff'?add('sunwing',5):add('rider',8,0,1)
  const foe=add(kind==='buff'?'thornbow':'archer',10,1)
  s.units.find(u=>u.id===foe).hp=kind==='buff'?14:24
  assert.ok(M.valid(s))
  return {s,archer,caster,foe}
}

async function prepare(t,lang,kind){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  const M=await engine(),{s,archer,caster,foe}=encounter(M,kind)
  const raw=JSON.stringify({version:1,landRules:2,atlas:s.atlas??3,initial:s,state:s,log:[]})
  await page.evaluate(({key,lang,raw})=>{
    localStorage.setItem(key,raw)
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{key,lang,raw})
  const reload=async()=>{
    await page.reload()
    await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===131163)
    assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  }
  await reload()
  await click(page,'autoplay')
  const model=id=>page.locator('[data-do="largeModel:'+id+'"]')
  const toggle=page.locator('[data-do="largeMap"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await model(11).getAttribute('aria-pressed'),'true')
  assert.equal((await model(1311).innerText()).trim(),lang==='zh'?'V13.11 单回合协同版':'V13.11 Turn Synergy')
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  assert.ok(await page.locator('#large-models .btn').evaluateAll(bs=>bs.length>=16&&bs.every(b=>
    b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)))
  await model(1310).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),1310)
  await model(1311).tap()
  assert.equal(await model(1310).getAttribute('aria-pressed'),'false')
  assert.equal(await page.evaluate(()=>MV.qTrial),1311)
  assert.equal(await model(1311).getAttribute('aria-pressed'),'true')
  return {M,page,model,reload,archer,caster,foe}
}

for(const [lang,kind,skill] of [['zh','buff','aim'],['en','debuff','mark']])
  test('Offline Turn Synergy matches Node for '+kind+' followed by an allied attack',async t=>{
    const ui=await prepare(t,lang,kind)
    if(!ui)return
    const {M,page,reload,archer,caster,foe}=ui
    const {state}=await saved(page,key)
    const unit=id=>state.units.find(u=>u.id===id)
    const exchange=()=>M.exchangeOdds(unit(archer),unit(foe),M.preview(state,archer,foe,0))
    const before=exchange(),sp=M.skillPoints(unit(caster))
    const baseline=structuredClone(state)
    const direct=M.v1310Turn(baseline).next(baseline)
    assert.equal(direct.kind,'attack')
    const turn=await M.v1311Turn(state),expected=[]
    while(!state.side&&state.round===1&&state.phase==='playing'){
      const a=turn.nextAsync?await turn.nextAsync(state,()=>true):turn.next(state)
      assert.ok(a&&M.act(state,a))
      if(!expected.length){
        assert.equal(M.skillPoints(unit(caster)),sp-M.skillCost(skill))
        const after=exchange()
        assert.ok(after.dealt>before.dealt&&after.taken<before.taken&&after.kill>before.kill)
      }
      expected.push(a)
      assert.ok(expected.length<30)
    }
    const [cast,hit]=expected
    assert.deepEqual([cast.kind,cast.skill,cast.id,cast.target],['skill',skill,caster,kind==='buff'?archer:foe])
    assert.deepEqual([hit.kind,hit.id,hit.target],['attack',archer,foe])
    assert.deepEqual(hit,direct)
    await page.evaluate(()=>{
      const decide=MV.v1311Turn
      window.orders=[]
      MV.v1311Turn=async(...args)=>{
        if(args[1]!==MV.v1311Model)throw Error('Unexpected Turn Synergy model')
        const driver=await decide(...args)
        return {async nextAsync(...params){
          const a=driver.nextAsync?await driver.nextAsync(...params):driver.next(params[0])
          window.orders.push(a)
          return a
        }}
      }
    })
    await click(page,'auto:once')
    await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
    assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
    assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v1311|largeModel/.test(JSON.stringify(localStorage))))
    await reload()
  })

test('Turn Synergy falls back to V13.10 and releases its memory on switching',async t=>{
  const ui=await prepare(t,'en','debuff')
  if(!ui)return
  const {page,model}=ui
  await page.evaluate(()=>{
    window.calls=[]
    window.copies=[]
    const carry=MV.v1311Carry
    MV.v1311Carry=(before,after)=>{
      window.copies.push([before.side,after?.side??null])
      carry(before,after)
    }
    for(const name of ['v1311','v1310','v139'])MV[name+'Turn']=(s,m)=>{
      if(m!==MV[name+'Model'])throw Error('Unexpected model for '+name)
      window.calls.push(name)
      return name==='v1310'?{next:()=>({kind:'end'})}:null
    }
    MV.ai=()=>({kind:'end'})
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),['v1311','v1310'])
  assert.deepEqual(await page.evaluate(()=>window.copies),[[0,1],[1,0]])
  await click(page,'autoplay')
  await model(1310).tap()
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===3&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),['v1311','v1310','v1310'])
  assert.deepEqual(await page.evaluate(()=>window.copies),[[0,1],[1,0],[0,null]])
})
