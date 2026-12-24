// A live, player-funded flight from a new profile, continuing the same attack from a save.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const file = new URL('../release/dragon-claw/index.html',import.meta.url)
const out = new URL('screens/flight/',file)
await mkdir(out,{recursive:true})
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'})
try {
  const page = await browser.newPage({offline:true,viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror', e=>errors.push(e.message))
  page.on('request', r=>{if(/^https?:/.test(r.url())) errors.push(r.url())})
  const shot=async name=>page.screenshot({path:fileURLToPath(new URL(name+'.jpg',out)),quality:93})
  const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first()
  const clock=()=>page.locator('.dc-tug time').innerText()
  await page.goto(file.href)
  await button('自由对战').click()
  const form=page.locator('.dl-form select')
  await form.nth(1).selectOption('easy')
  await form.nth(4).selectOption('red-sky')
  await page.locator('[inputmode=numeric]').fill('2026')
  await page.locator('.dl-box .dl-gold').click()
  await page.locator('.dl-actions .dl-gold').click()
  await button('空地 3').click()
  await page.getByRole('tab',{name:'攻击'}).click()
  await button(/^飞龙巢/).click()
  await button(/^飞龙巢 1 级/).waitFor()
  await page.keyboard.press('q')
  await page.keyboard.press('g')
  await page.locator('.dc-pilot[aria-pressed=true]').waitFor()
  await page.keyboard.press('f')
  for(let i=0;i<8;i++) {
    await page.waitForTimeout(1250)
    await shot('flight-'+i)
  }
  await page.keyboard.press('Space')
  await page.locator('.dl-pause').waitFor()
  const before=await clock()
  await button('保存并返回').click()
  await button('继续游戏').waitFor()
  await page.reload()
  await button('继续游戏').click()
  await page.locator('.dl-pause').waitFor()
  assert.equal(await clock(),before)
  await button(/^飞龙巢/).waitFor()
  await page.locator('.dc-pilot[aria-pressed=true]').waitFor()
  await page.locator('.dc-resume').click()
  await page.keyboard.press('f')
  for(let i=0;i<8&&await page.locator('.dc-canvas').count();i++){
    await page.waitForTimeout(2500)
    await shot('return-'+i)
  }
  await page.locator('[data-page=review]').waitFor({timeout:360000})
  await shot('outcome')
  console.log('Resumed',before,'Result',await page.locator('.dl-grid').innerText())
  await button('主菜单').click()
  await page.locator('.dl-links button:nth-child(2)').click()
  await page.locator('.dcx-list').waitFor()
  console.log('Codex', (await page.locator('.dcx-list').innerText()).slice(0,170))
  await shot('discoveries')
  assert.deepEqual(errors,[])
} finally {await browser.close()}
