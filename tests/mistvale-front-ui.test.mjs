import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from '@playwright/test'

const entry=new URL('../games/mistvale/front.html',import.meta.url)
const bundle=new URL('../release/Mistvale-Front.html',import.meta.url)
const url=(process.env.MISTVALE_BUNDLE==='1'?bundle:entry).href
for(const [,file] of (await readFile(entry,'utf8')).matchAll(/<script src="([\w-]+\.js)"/g)){
  if(file==='terrain.js')break
  await import(new URL(file,entry))
}
const M=globalThis.MV
const stored=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('mistvale-front-v1')))

async function open(t,mobile=false){
  const channels=process.env.PLAYWRIGHT_CHANNEL?[process.env.PLAYWRIGHT_CHANNEL]:[undefined,'chrome','msedge']
  let browser
  for(const channel of channels){
    try{browser=await chromium.launch({channel});break}
    catch(error){if(!/executable doesn't exist|distribution .* is not found/i.test(error.message))throw error}
  }
  if(!browser)return t.skip('Install Chrome, Chromium or Edge to test offline play')
  const errors=[]
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[])})
  const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
    viewport:mobile?{width:320,height:660}:{width:1280,height:820}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',req=>errors.push(req.url().slice(0,70)))
  page.on('request',req=>{if(!/^(file|data|blob):/.test(req.url()))errors.push(req.url().slice(0,70))})
  page.setDefaultTimeout(15000)
  await page.goto(url)
  await page.locator('#cells [data-unit="1"]').waitFor()
  return page
}

async function noClipping(page){
  assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('button, dialog[open], #stats, #choice, aside, #chapter')]
    .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.tagName)),[])
}

for(const method of ['click','tap'])test(method+' through manual skills, moves, attacks, enemy turns, objectives and scenarios',async t=>{
  const page=await open(t,method==='tap')
  if(!page)return
  const press=selector=>page.locator(selector)[method]()
  await noClipping(page)
  if(method==='tap')await press('#language')
  await press('#guide')
  await noClipping(page)
  await press('#close')
  await press('#maps')
  await noClipping(page)
  const presets=await page.locator('button[data-seed]').evaluateAll(list=>list.map(el=>+el.dataset.seed))
  const cases=presets.map(id=>M.frontMap(id).frontMeta)
  for(const [key,count] of [['race',6],['terrain',6],['task',4]])assert.equal(new Set(cases.map(x=>x[key])).size,count)
  await press('[data-seed="21"]')
  await press('[data-skill="rally"]')
  await press('#cells [data-unit="3"][data-target]')
  await press('[data-cast]')
  await press('#cells [data-unit="3"]')
  await press('[data-x="6"][data-y="4"][data-cost]')
  await press('[data-go]')
  await press('#cells [data-unit="6"][data-target]')
  assert.match(await page.locator('[data-attack="0"]').textContent(),/反击|counter/i)
  await noClipping(page)
  await press('[data-attack="0"]')
  const prev=await stored(page)
  assert.deepEqual(prev.orders.map(a=>a.kind),['skill','move','attack'])
  await page.reload()
  assert.deepEqual(await stored(page),prev)
  assert.equal(await page.locator('#cells [data-unit="3"]').getAttribute('data-x'),'6')
  await page.selectOption('#speed','8')
  await press('#end')
  await page.locator('#layout[data-turn="2"][data-side="0"]').waitFor()
  await press('#strategy')
  assert.equal(await page.locator('#body .intent').count(),10)
  assert.equal(await page.locator('#body .intent.gold').count(),2)
  await noClipping(page)
  await press('#close')
  for(const [seed,sites] of [[21,1],[16,1],[38,5],[122,3]]){
    await press('#maps')
    await press('[data-seed="'+seed+'"]')
    await press('#objective')
    assert.equal(await page.locator('[data-site]').count(),sites)
    await noClipping(page)
    await press('[data-site="0"]')
    await press('#fit')
  }
  await press('#maps')
  await page.fill('#seed','0')
  await page.selectOption('#enemy','ordinary')
  await press('#newGame .primary')
  assert.equal((await stored(page)).seed,0)
  assert.equal((await stored(page)).enemy,'ordinary')
  await press('#in')
  assert.equal(await page.locator('#mini').isVisible(),true)
  await press('#center')
  await press('#mini')
  await press('#fit')
  assert.equal(await page.locator('#mini').isVisible(),false)
  assert.deepEqual((await stored(page)).orders,[])
  await noClipping(page)
})

function demonstration(seed){
  const {s}=M.makeFront(seed)
  const plans=[],orders=[]
  while(s.phase==='playing'){
    if(!s.side&&s.round>plans.length)plans.push(M.frontPlan(s))
    const a=M.frontAction(s,s.side?'line':plans.at(-1).style)
    assert.ok(orders.length<400&&M.act(s,a))
    orders.push(a)
  }
  return {phase:s.phase,plans,orders}
}

test('offline model demonstration matches real engine orders turn-by-turn, pausing for dialogs and promotion',async t=>{
  const page=await open(t)
  if(!page)return
  const expected=demonstration(16)
  assert.ok(expected.plans.some(p=>Object.values(p.scores).some(v=>v!==0)))
  await page.click('#step')
  await page.waitForTimeout(850)
  assert.deepEqual((await stored(page)).orders,expected.orders.slice(0,1))
  await page.click('#pilot')
  await page.click('#strategy')
  const stopped=await stored(page)
  await page.waitForTimeout(820)
  assert.deepEqual(await stored(page),stopped)
  await page.click('#close')
  await page.click('#pilot')
  await page.click('#hand')
  assert.equal((await stored(page)).demo,false)
  await page.selectOption('#speed','8')
  await page.click('#pilot')
  await page.locator('#restart').waitFor({timeout:30000})
  assert.equal(await page.locator('#layout').getAttribute('data-state'),expected.phase)
  assert.deepEqual((await stored(page)).orders,expected.orders)
  await page.click('#history')
  assert.deepEqual(await page.locator('#body .intent.gold span').allTextContents(),
    expected.plans.map(p=>({line:'均衡推进',spear:'集火斩首',screen:'护主拦截',wings:'分路夺点',rally:'收拢疗伤'}[p.style])).reverse())
  await noClipping(page)
  const index=expected.orders.findIndex(a=>a.kind==='promote')
  assert.ok(index>0)
  await page.evaluate(orders=>{
    const key='mistvale-front-v1'
    localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),orders,demo:true}))
  },expected.orders.slice(0,index))
  await page.reload()
  await page.click('#hand')
  const promotion=expected.orders[index]
  await page.click('[data-pick="'+promotion.id+'"]')
  assert.equal(await page.locator('[data-promote]').count(),2)
  await page.click('[data-promote="'+promotion.branch+'"]')
  assert.deepEqual((await stored(page)).orders.at(-1),promotion)
})

test('framed standalone file inherits the host locale and stays offline',async t=>{
  const page=await open(t,true)
  if(!page)return
  await page.evaluate(url=>{
    const frame=document.createElement('iframe')
    frame.name='front-en'
    frame.src=url
    document.body.replaceChildren(frame)
  },url)
  const inner=page.frameLocator('iframe')
  await inner.locator('#army [data-pick="1"]').waitFor()
  assert.equal(await inner.locator('html').getAttribute('lang'),'en')
  assert.match(await inner.locator('#objective').textContent(),/Defeat the red lord/)
})

test('two-finger pinch and one-finger pan move the camera without issuing an order',async t=>{
  const page=await open(t,true)
  if(!page)return
  const client=await page.context().newCDPSession(page)
  const rect=await page.locator('#field').boundingBox()
  const point=(id,x,y=0)=>({id,x:rect.x+rect.width/2+x,y:rect.y+rect.height/2+y})
  const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
  const camera=()=>page.locator('#world').evaluate(el=>el.style.transform)
  const initial=await camera()
  await touch('touchStart',point(0,-30),point(1,30))
  await touch('touchMove',point(0,-100),point(1,100))
  await touch('touchEnd')
  const zoomed=await camera()
  assert.notEqual(zoomed,initial)
  assert.equal(await page.locator('#mini').isVisible(),true)
  await touch('touchStart',point(0,20))
  await touch('touchMove',point(0,-60,30))
  await touch('touchEnd')
  assert.notEqual(await camera(),zoomed)
  assert.deepEqual((await stored(page)).orders,[])
  assert.equal(await page.locator('#commands.preview').count(),0)
  await client.detach()
  // The first tap after dragging must reach the control.
  await page.locator('#fit').tap()
  assert.equal(await camera(),initial)
  await page.locator('#in').press('Enter')
  assert.notEqual(await camera(),initial)
  await page.locator('#fit').press('Enter')
  assert.equal(await camera(),initial)
})
