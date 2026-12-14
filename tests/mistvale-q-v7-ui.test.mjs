import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {click,offline,saved} from './mistvale-browser.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const run=(...args)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--sides','2',
  '--size','3','--difficulty','2','--seed','9123','--json','--v7',...args],{encoding:'utf8',maxBuffer:4*1024*1024})
const key='mistvale:expedition:v1'

test('V7 requires an independent balanced super trial with assisted heroes',()=>{
  for(const args of [[],['--super','--v5'],['--super','--v6'],['--super','--v8'],['--super','--company'],['--super','--q'],
    ['--super','--experimental'],['--super','--style','warden'],['--super','--heroes','full']]){
    const result=run(...args)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,/Choose one of .*--v7|Use --v7 with --super/)
  }
})

test('CLI plays a hard 33×25 expedition with the V7 controller and validates every action',()=>{
  const result=run('--super','--verify')
  assert.equal(result.status,0,result.stderr)
  const report=JSON.parse(result.stdout)
  assert.equal(report.qTrial,7)
  assert.equal(report.options.size,3)
  assert.equal(report.games.length,1)
  const game=report.games[0]
  assert.deepEqual([game.width,game.height,game.seed,game.difficulty],[33,25,9123,2])
  assert.ok(report.total.qControllers.v7>0)
  assert.ok(Object.keys(report.total.qPlans).length)
})

const cases=[
  {size:3,w:33,h:25,lang:'zh',mode:'war',seed:9123,sides:2,fog:'off',label:'巨型 33×25'},
  {size:4,w:41,h:31,lang:'en',mode:'city',seed:9124,sides:4,fog:'partial',label:'Giant 41×31'},
]

// Open the editor from a standard-size save so even the initial preview uses
// the known expedition seed. Resizing and reloading both exercise the real UI.
for(const spec of cases)test('mobile expedition editor and save round trip: '+spec.label,async t=>{
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  await page.evaluate(({seed,mode,sides,lang,fog})=>{
    const state=MV.createExpedition({length:1,mode,size:1,difficulty:2,sides,seed,fog})
    localStorage.setItem('mistvale:expedition:v1',JSON.stringify({
      version:1,landRules:2,atlas:state.atlas??3,state,initial:state,log:[],
    }))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },spec)
  await page.reload()
  await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,spec.seed)
  if(spec.size===3){
    await page.evaluate(()=>{
      const calls=window.fallbackChecks=[]
      MV.qTrial=7
      for(const key of ['v7Turn','v5Turn','companyTurn']){
        const original=MV[key]
        MV[key]=(...args)=>{
          calls.push([key,args[0].side])
          return original(...args)
        }
      }
    })
    await click(page,'autoplay')
    assert.equal(await page.locator('[data-do="largeMap"]').count(),0)
    await click(page,'auto:once')
    await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
    assert.deepEqual(await page.evaluate(()=>window.fallbackChecks),[['v7Turn',0],['v5Turn',0],['companyTurn',0]])
  }
  await click(page,'menu')
  await click(page,'random')
  const select=page.locator('dialog[open] select[name=size]')
  assert.equal(await select.inputValue(),'1')
  await select.selectOption(String(spec.size))
  assert.equal(await select.locator('option:checked').textContent(),spec.label)
  assert.equal(await page.locator('.preview-meta small').innerText(),spec.w+' × '+spec.h)
  assert.ok(await page.locator('dialog[open]').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  assert.ok(await select.evaluate(el=>el.offsetWidth<=el.parentElement.clientWidth))
  await click(page,'embark')
  await click(page,'confirm')
  await click(page,'close')
  const {state}=await saved(page,key)
  assert.deepEqual([state.config.size,state.config.seed,state.config.mode],[spec.size,spec.seed,spec.mode])
  await page.reload()
  await page.waitForFunction(size=>window.MV?.board?.s?.config?.size===size,spec.size)
  assert.deepEqual(await page.evaluate(()=>{
    const s=MV.board.s,map=MV.mapOf(s)
    return [map.w,map.h,MV.valid(s),!!MV.qTrial]
  }),[spec.w,spec.h,true,false])
  if(spec.size===3)return

  // Compare one complete blue turn on a foggy four-army map. The offline
  // game may yield while planning, the Node driver runs synchronously.
  const {M}=await import('../scripts/mistvale-v7-runtime.mjs')
  assert.ok(M.v7Model)
  const driver=M.v7Turn(state),commands=[]
  assert.ok(driver)
  while(state.phase==='playing'&&!state.side&&state.round===1){
    const cmd=driver.next(state)
    assert.ok(cmd&&M.act(state,cmd))
    commands.push(cmd)
    assert.ok(commands.length<=6*state.units.length+150)
  }
  assert.ok(commands.length)
  assert.equal(driver.next(state),null)
  assert.ok(await page.evaluate(()=>{
    const original=MV.v7Turn
    const report=window.v7Report={calls:[],commands:[]}
    MV.qTrial=7
    MV.v8Turn=()=>{throw Error('Explicit V7 must not run V8')}
    MV.v7Turn=async(s,model,search,running)=>{
      report.calls.push([s.side,search,running()])
      const turn=await original(s,model,search,running)
      if(!turn)return null
      return {next(current){
        const cmd=turn.next(current)
        report.commands.push(cmd)
        return cmd
      }}
    }
    return !!MV.v7Model
  }))
  await click(page,'autoplay')
  assert.equal(await page.getByRole('switch',{name:'Large map command'}).getAttribute('aria-checked'),'false')
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side||MV.board.s.phase!=='playing')
  const report=await page.evaluate(()=>JSON.parse(JSON.stringify(window.v7Report)))
  assert.deepEqual(report.calls,[[0,true,true]])
  assert.deepEqual(report.commands,JSON.parse(JSON.stringify(commands)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v7Model/.test(JSON.stringify(localStorage))))
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.config?.size===4)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
})
