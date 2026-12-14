import test from 'node:test'
import assert from 'node:assert/strict'
import { offline, click, saved } from './mistvale-browser.mjs'

const shortcut = '#commandbar [data-do=autoplay]'
const ready = page => page.waitForFunction(() => window.MV?.board?.s && MV.board.scale > 0 &&
  !MV.board.effect && document.querySelector('#commandbar [data-do=autoplay]:enabled'))
const resource = key => '#resources [data-do=' + key + ']'

// Native touch generates a click. Count one activation, regardless of the
// input device, even if the sprite is the actual target of the tap.
for (const press of ['click','tap']) test('villages ×12 then gold ×2 switches the pilot by '+press, async t => {
  const mobile = press==='tap'
  const page = await offline(t,mobile)
  if (!page) return
  if (mobile) {
    await page.setViewportSize({width:320,height:660})
    await page.evaluate(() => localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'en',heroMode:'full'})))
    await page.reload()
    await ready(page)
  }
  const village = page.locator('#resources .ic.home'), gold = page.locator('#resources .ic.gold')
  const title = on => mobile ? (on?'Super Autoplay':'Autoplay') : (on?'超级AI托管':'AI 托管')
  const label = async on => assert.equal(await page.locator(shortcut).getAttribute('aria-label'),title(on))
  const state = await saved(page)
  await label(false)
  for (let i=0;i<12;i++) await village[press]()
  await gold[press]()
  await label(false)
  await gold[press]()
  await label(true)
  assert.match(await page.locator('#notice').textContent(),mobile?/Super Autoplay/:/超级AI托管/)
  assert.equal(await page.locator('dialog[open]').count(),0)
  assert.deepEqual(await saved(page),state)
  assert.deepEqual(await page.evaluate(()=>MV.board.s),state.state)
  // The last two presses belong to the pilot switch only.
  await repeat(page,'gold',9)
  assert.deepEqual(await saved(page),state)
  await page.reload()
  await ready(page)
  await label(true)
  await page.locator(shortcut)[press]()
  assert.equal(await page.locator('#heading').textContent(),title(true))
  assert.equal(await page.locator('dialog .chosen[data-do^="heroMode:"]').getAttribute('data-do'),
    mobile?'heroMode:full':'heroMode:assist')
  assert.ok(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
  await page.locator('[data-do=normalPilot]')[press]()
  assert.equal(await page.locator('#heading').textContent(),title(false))
  assert.equal(await page.locator('[data-do=normalPilot]').count(),0)
  await click(page,'close')
  await page.reload()
  await ready(page)
  await label(false)
  assert.deepEqual(await saved(page),state)
})

async function repeat(page,key,count) {
  await page.locator(resource(key)).evaluate((button,n)=>{
    for(let i=0;i<n;i++)button.click()
  },count)
}
async function toggle(page,n=12) {
  await repeat(page,'villages',n)
  await repeat(page,'gold',2)
}

test('partial, overlong and interrupted gestures do not unlock or spend a move', async t => {
  const page = await offline(t)
  if (!page) return
  const start = await saved(page)
  const enabled = () => page.locator(shortcut).evaluate(el=>el.classList.contains('super-pilot'))
  await toggle(page,11)
  assert.equal(await enabled(),false)
  await toggle(page,13)
  assert.equal(await enabled(),false)
  await repeat(page,'villages',12)
  await repeat(page,'gold',1)
  await click(page,'grid')
  await repeat(page,'gold',1)
  assert.equal(await enabled(),false)
  await repeat(page,'villages',6)
  await page.locator('#resources .resource').first().click()
  await toggle(page,6)
  assert.equal(await enabled(),false)
  // A real move can still be undone after changing the local pilot.
  const point = await page.evaluate(()=>{
    const b=MV.board, p=b.moves[0], tile=MV.center(p.x,p.y)
    const rect=b.el.getBoundingClientRect()
    return [rect.left+b.x+tile.x*b.scale,rect.top+b.y+tile.y*b.scale]
  })
  await page.mouse.click(...point)
  await ready(page)
  assert.notDeepEqual(await saved(page),start)
  await toggle(page)
  assert.equal(await enabled(),true)
  await page.keyboard.press('u')
  assert.deepEqual(await saved(page),start)
  assert.equal(await enabled(),true)
  await toggle(page)
  assert.equal(await enabled(),false)
  assert.deepEqual(await saved(page),start)
  await repeat(page,'gold',11)
  assert.equal((await saved(page)).state.gold[0],start.state.gold[0]+99999)
})

test('the suggestion, single step, one round and continuous modes use the selected player pilot only', async t => {
  const page = await offline(t)
  if (!page) return
  await page.evaluate(()=>{
    const ai=MV.ai
    window.orders=[]
    MV.ai=(s,prefs)=>{
      window.orders.push({side:s.side,prefs})
      return ai(s,prefs)
    }
  })
  await click(page,'autoplay')
  assert.deepEqual(await page.evaluate(()=>window.orders.at(-1).prefs),
    {style:'balanced',heroMode:'assist',focus:0})
  await click(page,'close')
  await toggle(page)
  await click(page,'autoplay')
  await click(page,'heroMode:manual')
  const expected={style:'balanced',heroMode:'manual',focus:0,super:true}
  const reason=await page.evaluate(prefs=>MV.superPlan(MV.board.s,prefs).reason.zh,expected)
  assert.ok(reason)
  assert.equal(await page.locator('.pilot-reason').textContent(),reason)
  await page.evaluate(()=>window.orders.length=0)
  await click(page,'suggestion')
  await ready(page)
  assert.deepEqual(await page.evaluate(()=>window.orders[0].prefs),expected)
  await click(page,'autoplay')
  await page.evaluate(()=>window.orders.length=0)
  await click(page,'auto:once')
  await ready(page)
  const choices=await page.evaluate(()=>window.orders)
  assert.ok(choices.some(c=>!c.side))
  assert.ok(choices.some(c=>c.side))
  for (const c of choices) assert.deepEqual(c.prefs,c.side?undefined:expected)
  await click(page,'autoplay')
  await page.evaluate(()=>window.orders.length=0)
  await click(page,'auto:all')
  await page.waitForFunction(()=>window.orders.length>0)
  await page.keyboard.press('Escape')
  await ready(page)
  assert.deepEqual(await page.evaluate(()=>window.orders[0].prefs),expected)
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)))
})

test('the offline browser evaluates the search and combat models and the budget gate without network or save changes',async t=>{
  const page=await offline(t,true)
  if(!page)return
  await ready(page)
  const state=await saved(page)
  const check=await page.evaluate(()=>{
    const M=window.MV
    const config={seed:2026,race:0,sides:2,mode:'war',size:0,difficulty:1}
    const s=M.createExpedition(config),orders={style:'balanced',focus:0,heroMode:'assist',super:true,experimental:true}
    const q=M.ai(s,{...orders,super:false}),route=M.superInvestment(s,orders,q)
    const x=M.budgetFeatures(s,q,route??{})
    let battles=0,plans=0,steps=0,ranked=0
    const duel=M.duelBonus,budget=M.fieldBudget,student=M.searchBonus
    M.searchBonus=(...args)=>{const value=student(...args);if(Number.isFinite(value)&&value!==0)ranked++;return value}
    M.duelBonus=(...args)=>{battles++;return duel(...args)}
    M.fieldBudget=(...args)=>{plans++;return budget(...args)}
    try{
      while(s.phase==='playing'&&s.round<=4&&steps++<250&&(!plans||!battles)){
        const a=M.ai(s,s.side?undefined:orders)
        if(!M.act(s,a))throw Error('Invalid browser command')
      }
    }finally{M.fieldBudget=budget;M.duelBonus=duel;M.searchBonus=student}
    return {plans,battles,ranked,valid:M.valid(s),fitted:x.length===M.budgetWeights.length&&M.duelModel.weights.length>0&&M.campaignPolicy.classic.length===12}
  })
  assert.ok(check.plans>0&&check.battles>0&&check.ranked>0&&check.valid&&check.fitted,JSON.stringify(check))
  assert.deepEqual(await saved(page),state)
})

