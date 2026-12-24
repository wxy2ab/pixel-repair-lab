// Offline check with real gestures, no save injection or clock control.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const file = new URL('../release/dragon-claw/index.html',import.meta.url)
const siege = process.argv.includes('--siege')
const phone = process.argv.includes('--phone')
const dir = new URL('screens/'+(siege?'siege':'counter')+(phone?'-phone':'')+'/',file)
await mkdir(dir,{recursive:true})
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'})
try {
  for (const red of [false,true]) {
    if(process.argv[2] && process.argv[2] !== (red?'red':'blue')) continue
    const viewport=phone?{width:844,height:390}:{width:1366,height:768}
    const page=await browser.newPage({offline:true,viewport,hasTouch:phone})
    const errors=[]
    page.on('request', r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.on('pageerror', e=>errors.push(e.message))
    page.setDefaultTimeout(90000)
    const shot=async name=>page.screenshot({path:fileURLToPath(new URL(name+'.jpg',dir)),quality:94})
    const clock=()=>page.locator('.dc-tug time').innerText()
    const key=k=>page.keyboard.press(k)
    const build=async (slot,name,attack=false)=>{
      await page.locator('.dc-site[aria-label="空地 '+slot+'"]').click()
      if(attack)await page.getByRole('tab',{name:'攻击'}).click()
      await page.getByRole('region',{name:'在这块地上建造'}).getByRole('button',{name:new RegExp('^'+name)}).click()
    }
    const lane=async slot=>{
      await page.locator('.dc-sites .dc-site:not(.dc-site-core)').nth(slot-1).click()
      await page.locator('.dc-lanes button').last().click()
      await key('Escape')
    }
    try {
      await page.goto(file.href)
      await page.locator('.dl-banner nav button').filter({hasText:red?'无尽远征':'自由对战'}).click()
      const fields=page.locator('.dl-form select')
      await fields.nth(0).selectOption(red?'1':'0')
      await fields.nth(1).selectOption('medium')
      if(!red)await fields.nth(4).selectOption('red-fort')
      if(siege&&!red)await fields.nth(2).selectOption('bridges')
      await page.locator('input[inputmode=numeric]').fill(red?'2026':siege?'8138':'8042')
      await page.locator('.dl-box .dl-gold').click()
      await page.locator('.dl-brief details summary').first().click()
      await shot(red?'red-plan':'blue-plan')
      if(siege&&!red){
        const hit=selector=>phone?page.locator(selector).tap():page.locator(selector).click()
        await hit('.dl-actions .dl-plain')
        await page.locator('.dc-purse').waitFor()
        await hit('[aria-label*="战斗速度"]')
        await hit('[aria-label*="战斗速度"]')
        await page.locator('.dl-signal[data-phase=siege]').waitFor({timeout:240000})
        await page.locator('.dc-siege-flags [data-mark=staging]').waitFor()
        console.log('Enemy prepared',await clock())
        await shot('warning')
        for(const mark of ['.dl-signal','.dc-siege-flags [data-mark=staging]']) {
          const box=await page.locator(mark).boundingBox()
          assert.ok(box && box.x>=0 && box.y>=0 && box.x+box.width<=viewport.width && box.y+box.height<=viewport.height)
        }
        await page.locator('.dl-signal[data-phase=push]').waitFor()
        await shot('push')
        await page.locator('.dc-army[data-own] .dc-effects').filter({hasText:/攻坚|集火/}).waitFor()
        await shot('response')
        await page.locator('[data-page=review]').waitFor({timeout:230000})
        await shot('blue-result')
        const result=await page.locator('.dl-grid').innerText()
        console.log(result)
        assert.match(result,/蓝 × 1\s+红 × 1/)
        assert.match(result,/军团攻破核心/)
        assert.match(result,/改建骨龙墓/)
        assert.deepEqual(errors,[])
        continue
      }
      await page.locator('.dl-actions .dl-gold').click()
      await page.locator('.dc-purse').waitFor()
      for (const k of red?['e','y','w','t']:['e','t','q','w']) await key(k)
      assert.equal(await page.locator('.dc-points b').innerText(),'0')
      if (!red) {
        await build(3,'苍狼骑营')
        await build(1,'苍狼骑营')
        await page.locator('.dl-signal[data-phase=watch]').waitFor()
        await shot('watch')
        await page.locator('.dl-signal[data-phase=counter]').waitFor()
        await page.waitForTimeout(500)
        await shot('intercept')
        await page.locator('[aria-label="暂停"]').click()
        const t=await clock()
        await page.locator('.dl-pause button:has-text("保存并返回")').click()
        await page.getByText('继续游戏',{exact:true}).first().waitFor()
        await page.reload()
        await page.locator('.dl-banner nav button').first().click()
        await page.locator('.dl-pause').waitFor()
        assert.equal(await clock(),t)
        await page.locator('.dl-signal[data-phase=counter]').waitFor()
        await page.locator('.dc-resume').click()
        await page.locator('.dl-signal[data-phase=counter]').waitFor({state:'hidden',timeout:60000})
        console.log('Guard restored at',t,'withdrew by',await clock())
      } else {
        for(const [slot,name] of [[3,'爆弹坊'],[1,'爆弹坊'],[2,'赤卫营'],[4,'火弩楼'],[5,'赤卫营']]){
          await build(slot,name)
          await lane(slot)
        }
        await key('f')
        await key('f')
        await build(6,'赤焰飞龙巢',true)
        console.log('Red column deployed',await clock())
        await shot('column')
        await page.getByRole('button',{name:'赤城核心 1 级'}).click()
        for(const level of [2,3,4]) {
          await page.locator('.dc-main').filter({hasText:'升到 '+level+' 级'}).click({timeout:80000})
        }
        await key('Escape')
        if(siege) {
          await page.locator('.dc-sites .dc-site:not(.dc-site-core)').nth(1).click()
          const order=page.locator('.dc-siege:enabled')
          await order.waitFor({timeout:120000})
          await page.locator('[aria-label="暂停"]').click()
          const purse=()=>page.locator('.dc-purse').innerText().then(s=>Number(s.match(/\d+/)[0]))
          const before=await purse()
          await shot('order')
          await order.click()
          const rally=page.locator('.dc-army[data-own] .dc-effects').filter({hasText:'备战'})
          await rally.waitFor()
          assert.equal(before-await purse(),140)
          const t=await clock(), status=await rally.innerText()
          await key('Escape')
          await page.locator('.dc-sheet').waitFor({state:'hidden',timeout:5000})
          await page.locator('.dl-pause button:has-text("保存并返回")').click()
          await page.getByText('继续游戏',{exact:true}).first().waitFor()
          await page.reload()
          await page.locator('.dl-banner nav button').first().click()
          await page.locator('.dl-pause').waitFor()
          assert.equal(await clock(),t)
          assert.equal(await rally.innerText(),status)
          console.log('Paid 140, saved and restored',t,status)
          await shot('restored')
          await page.locator('.dc-resume').click()
          await page.locator('.dc-army[data-own] .dc-effects').filter({hasText:/攻坚|集火/}).waitFor()
          await shot('attack')
        }
        await key('g')
        await page.locator('.dc-pilot[aria-pressed=true]').waitFor()
        console.log('Pilot',await clock())
        await shot('handoff')
        await page.locator('[data-page=review]').waitFor({timeout:320000})
        await shot('result')
        const result=await page.locator('.dl-grid').innerText()
        console.log(result.slice(0,350))
        assert.match(result,/敌方核心已陷落/)
        assert.match(result,/本次远征胜场 1/)
        if(siege) {
          assert.match(result,/军团攻破核心/)
          assert.match(result,/红 × [1-9]/)
        }
        await page.getByRole('button',{name:/整备军团/}).click()
        const options=await page.locator('.dl-routes').innerText()
        await page.reload()
        await page.getByRole('button',{name:/继续游戏/}).first().click()
        assert.equal(await page.locator('.dl-routes').innerText(),options)
        await page.locator('.dl-routes button').first().click()
        assert.match(await page.locator('.dl-head h1').innerText(),/远征 2/)
        assert.match(await page.locator('.dl-brief').innerText(),/60 龙晶/)
        const supply=await page.locator('.dl-resources[data-side="1"]').innerText()
        assert.match(supply,/420\s*10/)
        assert.match(await page.locator('.dl-key').first().innerText(),/#1766071664/)
        console.log('Convoy',supply)
        await shot('convoy')
      }
      assert.deepEqual(errors,[])
    } catch(e) {await shot(red?'red-debug':'blue-debug');throw e}
    finally {await page.close()}
  }
} finally {await browser.close()}
