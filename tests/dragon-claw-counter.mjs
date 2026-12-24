// Offline check with real gestures, no save injection or clock control.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const file = new URL('../release/dragon-claw/index.html',import.meta.url)
const siege = process.argv.includes('--siege')
const rams = process.argv.includes('--rams')
const escort = process.argv.includes('--escort')
const city = process.argv.includes('--city')
const harvest = process.argv.includes('--harvest')
const meadow = process.argv.includes('--disruption')
const crossing = harvest || process.argv.includes('--crossing')
const overrun = process.argv.includes('--overrun')
const convoy = rams || escort || city || crossing
const phone = process.argv.includes('--phone')
const dir = new URL('screens/'+(meadow?'disruption':harvest?'harvest':overrun?'overrun':crossing?'crossing':city?'bastion':escort?'flank':rams?'muster':siege?'siege':'counter')+(phone?'-phone':'')+'/',file)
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
      const card=page.getByRole('region',{name:'在这块地上建造'}).getByRole('button',{name:new RegExp('^'+name)})
      if(rams && name==='攻城坊' && slot===1) {
        await card.scrollIntoViewIfNeeded()
        const text=await card.locator('.dc-gist').innerText()
        assert.match(text,/12\.8 秒/)
        assert.match(text,/补给 25%/)
        await shot('preview')
      }
      await card.click()
    }
    const lane=async slot=>{
      await page.locator('.dc-sites .dc-site:not(.dc-site-core)').nth(slot-1).click()
      const routes = page.locator('.dc-lanes button')
      await (crossing ? routes.nth(2) : routes.last()).click()
      await key('Escape')
    }
    try {
      await page.goto(file.href)
      await page.locator('.dl-banner nav button').filter({hasText:red&&!overrun?'无尽远征':'自由对战'}).click()
      const fields=page.locator('.dl-form select')
      await fields.nth(0).selectOption(red?'1':'0')
      await fields.nth(1).selectOption('medium')
      if(!red)await fields.nth(4).selectOption(meadow?'red-rush':city||harvest?'red-trade':'red-fort')
      if((meadow||siege||convoy)&&!red)await fields.nth(2).selectOption(city?'double':meadow||siege?'meadow':crossing&&phone?'fork':'bridges')
      if (overrun) {
        assert.ok(red, 'Run red --overrun for the late siege at the twin bridges')
        await fields.nth(2).selectOption('bridges')
        await fields.nth(4).selectOption('blue-sky')
      }
      const seed = meadow ? '8302' : harvest ? (phone?'8453':'8549') :
        overrun?'8275':red?'2026':city?'8261':siege?'8142':crossing&&!phone?'8138':'8042'
      await page.locator('input[inputmode=numeric]').fill(seed)
      await page.locator('.dl-box .dl-gold').click()
      await page.locator('.dl-brief details summary').first().click()
      if(crossing&&!red)assert.match(await page.locator('.dl-brief').innerText(), /步弩掩护/)
      if(harvest)assert.match(await page.locator('.dl-brief').innerText(),/城防司和熔岩炉/)
      await shot(red?'red-plan':'blue-plan')
      if (meadow) {
        assert.match(await page.locator('.dl-brief').innerText(),/直通战场/)
        await page.locator('.dl-actions .dl-plain').click()
        await page.locator('.dc-purse').waitFor()
        await key('f')
        await key('f')
        await page.getByText(/拆城伤害翻倍/).waitFor({timeout:480000})
        console.log('Meadow',await clock())
        const notice=page.getByText(/附近 \d+ 座设施停工/).first()
        await notice.waitFor({timeout:200000})
        console.log('Disrupted',await clock(),await notice.innerText())
        await shot('disrupted')
        await page.locator('[data-page=review]').waitFor({timeout:180000})
        await shot('review')
        const result=await page.locator('.dl-grid').innerText()
        assert.match(result,/军团攻破核心/)
        console.log(result.slice(0,220))
        assert.deepEqual(errors,[])
        continue
      }
      if (overrun) {
        await page.locator('.dl-actions .dl-plain').click()
        await page.locator('.dc-purse').waitFor()
        await key('f')
        await key('f')
        await page.waitForFunction(() => {
          const sizes = [...document.querySelectorAll('.dc-army p b')].map(el => Number(el.innerText.replaceAll(',','')))
          return sizes.length === 2 && Math.min(...sizes) >= 300 && sizes[0]+sizes[1] >= 1000
        }, null, {timeout:300000})
        console.log('Twin bridges',await clock(),await page.locator('.dc-army p b').allInnerTexts())
        await shot('mass')
        await page.getByText(/拆城伤害翻倍/).waitFor({timeout:420000})
        console.log('Late siege',await clock())
        await shot('overrun')
        await page.locator('[data-page=review]').waitFor()
        await shot('review')
        const result = await page.locator('.dl-grid').innerText()
        console.log(result)
        assert.match(result,/军团攻破核心/)
        assert.match(result,/我方核心被摧毁/)
        assert.match(result,/在场峰值 1432/)
        assert.deepEqual(errors,[])
        continue
      }
      if(siege&&!red){
        const hit=selector=>phone?page.locator(selector).tap():page.locator(selector).click()
        await hit('.dl-actions .dl-plain')
        await page.locator('.dc-purse').waitFor()
        await hit('[aria-label*="战斗速度"]')
        await hit('[aria-label*="战斗速度"]')
        await page.locator('.dc-army[data-own] .dc-effects').filter({hasText:/攻坚|集火/}).waitFor({timeout:300000})
        await shot('response')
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
        await page.locator('.dc-tug time em').filter({hasText:'会战动员'}).waitFor({timeout:300000})
        await page.waitForFunction(() => {
          const counts = [...document.querySelectorAll('.dc-army p b')].map(el => Number(el.innerText.replaceAll(',','')))
          return counts.length === 2 && Math.min(...counts) >= 300 && counts[0] + counts[1] >= 1000
        })
        console.log('Mobilized',await clock(),await page.locator('.dc-army p b').allInnerTexts())
        await shot('meadow')
        await page.locator('[data-page=review]').waitFor({timeout:480000})
        await shot('blue-result')
        const result=await page.locator('.dl-grid').innerText()
        console.log(result)
        assert.match(result,/蓝 × 2\s+红 × 4/)
        assert.match(result,/军团攻破核心/)
        assert.match(result,/改建陨星炮/)
        assert.deepEqual(errors,[])
        continue
      }
      await page.locator('.dl-actions .dl-gold').click()
      await page.locator('.dc-purse').waitFor()
      if ((city || crossing) && !red) await page.locator('[aria-label="暂停"]').click()
      if (convoy && !red) {
        await page.getByRole('button',{name:'龙爪核心 1 级'}).click()
        await page.locator('.dc-main').filter({hasText:'升到 2 级'}).click()
        await key('Escape')
      }
      for (const k of red||convoy?['e','y','w','t']:['e','t','q','w']) await key(k)
      assert.equal(await page.locator('.dc-points b').innerText(),'0')
      if (!red) {
        if (city || crossing) {
          for(const [site,unit] of [[3,'攻城坊'],[1,'龙爪兵营'],[2,'风弩营']]){
            await build(site,unit)
            await lane(site)
          }
          await page.locator('.dc-resume').click()
        } else if (escort) {
          await build(3,'攻城坊')
          await lane(3)
          await build(1,'苍狼骑营')
          await lane(1)
        } else if (rams) {
          await build(3,'攻城坊')
          await lane(3)
          await build(1,'攻城坊')
          await lane(1)
          await page.locator('.dc-sites .dc-site:not(.dc-site-core)').first().click()
          await page.getByText(/车队补给 25%/).waitFor()
          await shot('convoy')
          await key('Escape')
        } else {
          await build(3,'苍狼骑营')
          await build(1,'苍狼骑营')
        }
        await page.locator('.dl-signal[data-phase=watch]').waitFor()
        if(city) assert.equal(await page.locator('.dl-signal').getAttribute('data-gate'),'outer')
        if(crossing) {
          assert.match(await page.locator('.dl-signal').getAttribute('aria-label'),/步弩护车/)
          console.log(phone?'Three-way road':'Twin bridges','infantry sighted',await clock())
        }
        if(rams) assert.match(await page.locator('.dl-signal').getAttribute('aria-label'),/破城车队/)
        if(escort) {
          const signal=page.locator('.dl-signal[data-phase=watch]')
          assert.match(await signal.getAttribute('aria-label'),/狼骑护车/)
          await page.waitForFunction(()=> {
            const banner=document.querySelector('.dl-signal[data-phase=watch]')
            return banner && Number(getComputedStyle(banner).opacity) >= .99
          },null,{timeout:5000})
        }
        await shot('watch')
        await page.locator('.dl-signal[data-phase=counter]').waitFor()
        await page.waitForTimeout(500)
        const riders=async()=>{
          await build(4,'龙爪兵营')
          await lane(4)
          await build(5,'苍狼骑营')
          await lane(5)
          console.log('Riders sent',await clock())
        }
        if(crossing) {
          const flag = await page.locator('.dl-signal').boundingBox()
          assert.ok(flag && flag.x>=0 && flag.y>=0 && flag.x+flag.width<=viewport.width && flag.y+flag.height<=viewport.height)
          await shot('guard')
          // Jin Sui may already have repelled the first convoy by the time
          // the stable is affordable. Checkpoint the actual interception.
          if (!harvest || !phone) await riders()
        }
        if(city) {
          const flag = page.locator('.dl-signal')
          assert.equal(await flag.getAttribute('data-gate'),'outer')
          const outer = await flag.boundingBox()
          await shot('outer')
          await build(4,'龙爪兵营')
          await lane(4)
          await page.locator('.dl-signal[data-gate=inner]').waitFor({timeout:45000})
          assert.match(await flag.getAttribute('aria-label'),/转守内门/)
          const inner = await flag.boundingBox()
          assert.ok(inner && outer && inner.x > outer.x && inner.y > outer.y)
          console.log('Guards moved to the lower inner gate at',await clock())
        }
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
        if(city)assert.equal(await page.locator('.dl-signal').getAttribute('data-gate'),'inner')
        await page.locator('.dc-resume').click()
        if (harvest && phone) {
          await riders()
          await build(6,'风弩营')
          await lane(6)
          await key('g')
          await page.locator('.dc-pilot[aria-pressed=true]').waitFor()
        }
        if (crossing) {
          await key('f')
          await key('f')
        }
        await page.locator('.dl-signal[data-phase=counter]').waitFor({state:'hidden',timeout:crossing||escort?180000:60000})
        console.log('Guard restored at',t,'withdrew by',await clock())
        if (harvest && phone) {
          // On the fork the lead can change hands before a furnace is affordable.
          // The review must retain the interception across the save, even
          // if the battle ends before either army can order an assault.
          await page.locator('[data-page=review]').waitFor({timeout:360000})
          const result=await page.locator('.dl-grid').innerText()
          console.log(result)
          assert.match(result,/军团攻破核心/)
          assert.match(result,/步弩护车[\s\S]*调新兵拦截[\s\S]*撤防/)
          await shot('review')
        } else if (harvest) {
          const furnace=page.getByText(/金穗建成熔岩炉/).first()
          await furnace.waitFor({timeout:120000})
          console.log('Giants deployed',await clock(),await furnace.innerText())
          await shot('furnace')
          await page.locator('.dl-signal[data-phase=siege]').waitFor({timeout:140000})
          console.log('Counterattack',await clock(),await page.locator('.dl-signal').getAttribute('aria-label'))
          await shot('assault')
        }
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
