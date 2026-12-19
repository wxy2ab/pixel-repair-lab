import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {offline} from './mistvale-browser.mjs'
import {read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {dir} from '../scripts/mistvale-evolution-decision-fit.mjs'

const evaluation=join(dir,'evaluation')
const panel=['combined-7-8','dev-7'].find(name=>existsSync(join(evaluation,name,'逐局决策.html')))
for(const mobile of [false,true]){
  test('offline paired decisions show exact filters, steps and terminal counts on '+(mobile?'phone':'desktop'),
    {skip:!panel&&'Development archives are optional'},async t=>{
      const page=await offline(t,mobile)
      if(!page)return
      const {stats:{all},indices}=read(join(evaluation,panel,'summary.json'))
      await page.goto(pathToFileURL(join(evaluation,panel,'逐局决策.html')).href)
      assert.equal(await page.locator('#headline').textContent(),all.arms.decision.wins+' / '+all.games)
      assert.equal(await page.locator('#match option').count(),all.games)
      assert.equal(await page.locator('#rates tr').count(),4)
      assert.equal(await page.locator('#finals tr').count(),3)
      const pair=all.pairs.decisionVsBase
      for(const [key,n] of Object.entries({gain:pair.gained,loss:pair.lost,touched:pair.changed,
        keep:all.games-pair.changed,same:pair.changed-pair.lost-pair.gained})){
        await page.selectOption('#status',key)
        assert.equal(await page.locator('#match option').count(),n)
      }
      await page.selectOption('#status','keep')
      await page.selectOption('#arm','hire')
      assert.ok(await page.locator('#empty').isVisible())
      await page.click('#reset')
      await page.selectOption('#players','4')
      assert.equal(await page.locator('#match option').count(),indices.length*48)
      await page.selectOption('#status','touched')
      await page.selectOption('#match','0')
      const first=await page.locator('#matchTitle').innerText()
      await page.click('#next')
      assert.notEqual(await page.locator('#matchTitle').innerText(),first)
      await page.click('#prev')
      assert.equal(await page.locator('#matchTitle').innerText(),first)
      const count=await page.locator('#steps button').count()
      assert.ok(count>0)
      await page.locator('#steps button').last().click()
      assert.equal(await page.locator('#steps button').last().getAttribute('aria-pressed'),'true')
      assert.doesNotMatch(await page.locator('body').innerText(),/undefined|NaN|Infinity/)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      t.diagnostic(panel)
    })
}
