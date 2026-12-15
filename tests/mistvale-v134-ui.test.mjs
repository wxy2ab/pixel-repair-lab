import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click,saved} from './mistvale-browser.mjs'
import {M} from '../scripts/mistvale-v134-release.mjs'

const key='mistvale:expedition:v1'
const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))

test('V13.4 CLI requires exclusive opt-in and reports its actual plans',()=>{
  const run=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--size','3',
    '--sides','2','--fog','partial','--town-actions','1','--town-trade','1','--v134','--json',...flags],
    {encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024})
  for(const flags of [[],['--super','--v133'],['--super','--heroes','full'],['--super','--style','raider']]){
    const result=run(...flags)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,/--v134/)
  }
  const result=run('--super','--verify')
  assert.equal(result.status,0,result.stderr)
  const {qTrial,total}=JSON.parse(result.stdout)
  assert.equal(qTrial,134)
  assert.ok(total.qControllers.v134>0)
  assert.ok(Object.keys(total.qPlans).some(name=>M.v134Names.includes(name)))
})

async function open(t,lang,round){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  // Reuse the V13.3 fog fixture so both controllers see the same partial contact.
  const initial=M.createExpedition({sides:3,size:3,mode:'city',length:1,seed:132025,race:4,
    difficulty:2,fog:'all',victory:'eliminate',townLimits:{actions:1,trade:1}})
  const state=structuredClone(initial)
  for(let n=0;state.round<round;n++){
    assert.ok(n<1200&&state.phase==='playing'&&M.act(state,M.ai(state)))
  }
  assert.ok(!state.side&&M.valid(state))
  const raw=JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial,state,log:[]})
  await page.evaluate(({key,raw,lang})=>{
    localStorage.setItem(key,raw)
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{key,raw,lang})
  const reload=async()=>{
    await page.reload()
    await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===132025)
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
  assert.equal((await button(134).innerText()).trim(),lang==='zh'?'V13.4 攻坚版':'V13.4 Siege')
  assert.ok(await button(134).evaluate(b=>{
    const style=getComputedStyle(b)
    return style.gridColumnStart==='1'&&style.gridColumnEnd==='-1'&&Math.abs(b.offsetWidth-b.parentElement.clientWidth)<=1
  }))
  for(const id of [11,12,13,131,132,133,134]){
    assert.ok(await button(id).evaluate(b=>b.offsetHeight>=44&&b.scrollHeight<=b.clientHeight+1&&b.scrollWidth<=b.clientWidth+1))
  }
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  await button(134).tap()
  await toggle.tap()
  assert.equal(await page.locator('#large-models').isHidden(),true)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await toggle.tap()
  assert.equal(await button(11).getAttribute('aria-pressed'),'true')
  await button(133).tap()
  await button(134).tap()
  assert.equal(await button(133).getAttribute('aria-pressed'),'false')
  assert.equal(await button(134).getAttribute('aria-pressed'),'true')
  assert.equal(await page.evaluate(()=>MV.qTrial),134)
  return {page,reload}
}

test('V13.4 offline Tidekin turn 20 follows Node and keeps model data out of saves',async t=>{
  const ui=await open(t,'zh',20)
  if(!ui)return
  const {page,reload}=ui
  const {state}=await saved(page,key)
  const visible=M.v4Visible(state)
  assert.ok(visible.units.some(u=>u.side)&&visible.units.length<state.units.length)
  const driver=await M.v134Turn(state),expected=[]
  assert.equal(driver.plan.name,M.v134Names[driver.index])
  while(!state.side&&state.round===20&&state.phase==='playing'){
    const action=driver.nextAsync?await driver.nextAsync(state,()=>true):driver.next(state)
    assert.ok(action&&M.act(state,action))
    expected.push(action)
    assert.ok(expected.length<6*state.units.length+150)
  }
  await page.evaluate(()=>{
    window.orders=[]
    const decide=MV.v134Turn
    MV.v134Turn=async(...args)=>{
      const turn=await decide(...args)
      if(args[1]!==MV.v134Model)throw Error('Unexpected V13.4 model')
      window.plan=turn.plan.name
      return {async nextAsync(...params){
        const action=turn.nextAsync?await turn.nextAsync(...params):turn.next(params[0])
        window.orders.push(action)
        return action
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===21&&!MV.board.s.side||MV.board.s.phase!=='playing')
  assert.equal(await page.evaluate(()=>window.plan),driver.plan.name)
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v134|largeModel/.test(JSON.stringify(localStorage))))
  await reload()
})

test('V13.4 declines to V13.3 then V13.2 on the player turn only',async t=>{
  const ui=await open(t,'en',1)
  if(!ui)return
  const {page}=ui
  await page.evaluate(()=>{
    window.calls=[]
    for(const name of ['v134','v133','v132','v131','v13'])MV[name+'Turn']=s=>{
      window.calls.push([name,s.side])
      return name==='v132'?{next:()=>({kind:'end'})}:null
    }
    MV.ai=()=>({kind:'end'})
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),[['v134',0],['v133',0],['v132',0]])
})
