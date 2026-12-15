import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {offline} from './mistvale-browser.mjs'

test('Offline siege report supports every filter and both timelines in both languages',async t=>{
  const p=await offline(t)
  if(!p)return
  const {head,replay}=JSON.parse(readFileSync(new URL('../training/mistvale/q-v134/release.json',import.meta.url)))
  await p.goto(new URL('../release/Mistvale-V13.4.html',import.meta.url).href)
  const group=(id,code)=>p.locator('#'+id+' button[value="'+code+'"]')
  const widthCheck=async width=>{
    const w=await p.evaluate(()=>document.documentElement.scrollWidth)
    assert.ok(w<=width,'Overflow at '+width+'px')
  }
  for(const width of [320,1280]){
    await p.setViewportSize({width,height:740})
    for(const lang of ['zh','en']){
      const current=await p.locator('html').getAttribute('lang')
      assert.equal(current.startsWith(lang),true)
      for(const s of await p.locator('#sides button').all()){
        await s.click()
        for(const tab of await p.locator('#tabs button').all()){
          await tab.click()
          assert.match(await p.locator('#chart').innerText(),/V13\.3/)
          assert.ok((await p.locator('#oldScore').innerText()).length>2)
          await widthCheck(width)
        }
      }
      for(const key of ['duel','three','four','race1','race4','one','fog','all']){
        await group('filters',key).click()
        const v=head.report[key]
        assert.ok((await p.locator('#direct').innerText()).includes(v.wins+'/'+v.games))
        assert.ok((await p.locator('#retro').innerText()).includes(replay.timeouts.timeouts+'/150'))
        await widthCheck(width)
      }
      for(const code of [0,1,2]){
        await group('examples',code).click()
        assert.ok((await p.locator('#traceId').innerText()).includes(['1057529048','1059793179','1056295353'][code]))
        const range=p.locator('#round134')
        await range.press('Home')
        assert.equal(await range.inputValue(),'1')
        assert.match(await p.locator('#oldTurn').innerText(),/V13\.3/)
        await range.press('End')
        assert.equal(await range.inputValue(),['55','56','63'][code])
        assert.match(await p.locator('#newTurn').innerText(),code===2?/HP/:/已结束|Finished/)
        await widthCheck(width)
      }
      for(const code of ['confirm','transfer','head','replay','war']){
        await group('variants',code).click()
        assert.match(await p.locator('#rival').innerText(),code==='war'||code==='transfer'?/V12\.4/:/V13\.1/)
        assert.equal(await p.locator('#forgeStats b').count(),4)
        await widthCheck(width)
      }
      await p.locator('#language').click()
    }
  }
})
