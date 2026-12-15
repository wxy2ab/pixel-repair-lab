import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click,saved} from './mistvale-browser.mjs'
import {M} from '../scripts/mistvale-v132-runtime.mjs'

const key='mistvale:expedition:v1'
const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
test('V13.2 is opt-in, exclusive and distinguishable in CLI results',()=>{
  const run=(...flags)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--size','3',
    '--sides','2','--fog','partial','--town-actions','1','--town-trade','1','--v132','--json',...flags],
    {encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024})
  for(const flags of [[],['--super','--v131'],['--super','--heroes','full']]){
    const invalid=run(...flags)
    assert.notEqual(invalid.status,0)
    assert.match(invalid.stderr,/--v132/)
  }
  const ok=run('--super','--verify')
  assert.equal(ok.status,0,ok.stderr)
  const {qTrial,total}=JSON.parse(ok.stdout)
  assert.equal(qTrial,132)
  assert.ok(total.qControllers.v132>0)
  assert.ok(Object.keys(total.qPlans).some(name=>M.v132Names.includes(name)))
})

// Resume an ordinary expedition with an observed enemy and other forces
// still hidden. This exercises lookahead after contact, not just turn one.
async function open(t,lang){
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  const initial=M.createExpedition({sides:3,size:3,mode:'city',length:1,seed:132025,race:4,
    difficulty:2,fog:'all',victory:'eliminate',townLimits:{actions:1,trade:1}})
  const state=structuredClone(initial)
  for(let n=0;state.round<4;n++){
    assert.ok(n<300&&state.phase==='playing')
    assert.ok(M.act(state,M.ai(state)))
  }
  assert.equal(state.side,0)
  assert.ok(M.valid(state))
  const visible=M.v4Visible(state)
  assert.ok(visible.units.some(u=>u.side)&&visible.units.length<state.units.length)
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
  assert.equal(await page.evaluate(()=>MV.board.s.round),4)
  await click(page,'autoplay')
  const toggle=page.locator('[data-do="largeMap"]')
  const button=id=>page.locator('[data-do="largeModel:'+id+'"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await button(11).getAttribute('aria-pressed'),'true')
  assert.equal((await button(132).innerText()).trim(),lang==='zh'?'V13.2 预判版':'V13.2 Lookahead')
  for(const id of [11,12,13,131,132]){
    assert.ok(await button(id).evaluate(b=>b.offsetHeight>=44&&b.scrollHeight<=b.clientHeight+1&&b.scrollWidth<=b.clientWidth+1))
  }
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  await button(131).tap()
  await button(132).tap()
  assert.equal(await button(131).getAttribute('aria-pressed'),'false')
  assert.equal(await button(132).getAttribute('aria-pressed'),'true')
  assert.equal(await page.evaluate(()=>MV.qTrial),132)
  return {page,reload}
}

test('V13.2 offline phone turn after contact matches Node and leaves no model in the save',async t=>{
  const ui=await open(t,'zh')
  if(!ui)return
  const {page,reload}=ui
  const {state}=await saved(page,key)
  const expected=[],driver=M.v132Turn(state)
  assert.equal(driver.plan.name,M.v132Names[driver.index])
  while(!state.side&&state.round===4&&state.phase==='playing'){
    const a=driver.next(state)
    assert.ok(a&&M.act(state,a))
    expected.push(a)
    assert.ok(expected.length<6*state.units.length+150)
  }
  await page.evaluate(()=>{
    window.orders=[]
    const decide=MV.v132Turn
    MV.v132Turn=async(...args)=>{
      const turn=await decide(...args)
      return {next(s){
        const a=turn.next(s)
        window.orders.push(a)
        return a
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===5&&!MV.board.s.side||MV.board.s.phase!=='playing')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(expected)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v132|largeModel/.test(JSON.stringify(localStorage))))
  await reload()
})

test('An offline unclouded position actually issues the validated reserve move',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const state=M.createExpedition({seed:132072,sides:2,size:3,mode:'war',victory:'leaders',
    length:1,race:0,difficulty:2,fog:'off',townLimits:{actions:1,trade:1}})
  while(state.round<3){
    const turn=M.v132Turn(state)
    let a
    do{
      a=turn.next(state)
      assert.ok(M.act(state,a))
    }while(a.kind!=='end'&&state.phase==='playing'&&!state.side)
    while(state.side&&state.phase==='playing')assert.ok(M.act(state,M.ai(state)))
    assert.equal(state.phase,'playing')
  }
  assert.ok(M.valid(state))
  const result=await page.evaluate(s=>{
    const rollout=(v,newer)=>{
      const forecasts=[]
      const turn=newer?MV.v132Turn(v,{...MV.v132Model,track:t=>forecasts.push(t.gain)}):MV.v131Turn(v)
      const orders=[]
      for(let i=0;i<180;i++){
        const a=turn.next(v)
        if(!MV.act(v,a))throw Error('Invalid order')
        if(a.kind==='end')return {orders,forecasts}
        orders.push(a)
      }
      throw Error('No end of turn')
    }
    return [rollout(structuredClone(s),false),rollout(s,true)]
  },state)
  const [old,lookahead]=result
  assert.deepEqual(lookahead.orders.slice(0,old.orders.length),old.orders)
  assert.deepEqual(lookahead.orders.slice(old.orders.length),[{kind:'move',id:13,x:12,y:11,z:0}])
  assert.ok(lookahead.forecasts[0]>3)
})
test('V13.2 may decline in favor of V13.1 before the older controllers',async t=>{
  const ui=await open(t,'en')
  if(!ui)return
  const {page}=ui
  await page.evaluate(()=>{
    window.calls=[]
    for(const name of ['v132','v131','v13'])MV[name+'Turn']=s=>{
      window.calls.push([name,s.side])
      return name==='v132'?null:{next:()=>({kind:'end'})}
    }
    MV.ai=()=>({kind:'end'})
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===5&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>window.calls),[['v132',0],['v131',0]])
})
