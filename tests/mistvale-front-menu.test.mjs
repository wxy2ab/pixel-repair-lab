import test from 'node:test'
import assert from 'node:assert/strict'
import {offline,click,saved} from './mistvale-browser.mjs'

for(const mobile of [false,true])test('main menu launches an isolated offline legion trial '+(mobile?'320px EN':'desktop ZH'),async t=>{
  const page=await offline(t,mobile)
  if(!page)return
  if(mobile){
    await page.setViewportSize({width:320,height:660})
    await page.evaluate(()=>localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'en',heroMode:'full'})))
    await page.reload()
    await page.waitForFunction(()=>window.MV?.board?.s&&MV.board.scale>0)
  }
  const state=()=>page.evaluate(()=>JSON.stringify(MV.board.s))
  const before=await state(),campaign=await saved(page)
  const trial=page.frameLocator('#modal.legion iframe')
  async function launch(){
    await click(page,'menu')
    await click(page,'legion')
    await trial.locator('#cells [data-unit="1"]').waitFor()
    assert.match(await trial.locator('html').getAttribute('lang'),mobile?/^en/:/^zh/)
    assert.ok(await trial.locator('html').evaluate(el=>el.scrollWidth<=innerWidth+1&&!!window.MV.frontPolicy.network))
    assert.ok(await page.locator('#modal.legion iframe').evaluate(el=>el.clientWidth>=innerWidth-10&&el.clientHeight>=innerHeight-80))
  }
  await launch()
  const orders=()=>trial.locator('html').evaluate(()=>JSON.parse(localStorage.getItem('mistvale-front-v1')).orders)
  await trial.locator('#step')[mobile?'tap':'click']()
  const first=await orders()
  assert.equal(first.length,1)
  await click(page,'close')
  assert.equal(await page.locator('#modal iframe').count(),0)
  await launch()
  assert.deepEqual(await orders(),first)
  await click(page,'close')
  assert.equal(await state(),before)
  assert.deepEqual(await saved(page),campaign)
})
