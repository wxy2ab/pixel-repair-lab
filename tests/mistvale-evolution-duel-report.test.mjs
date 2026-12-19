import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {readGames} from '../scripts/mistvale-evolution-duel-games.mjs'
import {readFollow} from '../scripts/mistvale-evolution-duel-follow.mjs'
import {panel,render,report} from '../scripts/mistvale-evolution-duel-report.mjs'
import {offline} from './mistvale-browser.mjs'

test('inline JSON cannot terminate the report script or fetch remote resources',()=>{
  const text=render({train:{s:'</script><img src="https://example.org">'}})
  assert.equal(text.match(/<\/script>/gi).length,1)
  assert.doesNotMatch(text,/<img/i)
  assert.match(text,/default-src 'none'/)
})

const release=new URL('../training/mistvale/evolution/duels/增益实战.html',import.meta.url)
const skip=!existsSync(release)&&'Optional tactical training report missing'
test('status evidence is paired by original book index and branch, including two casts on one seat',{skip},()=>{
  const g=readGames('train'),f=readFollow('train')
  const data=panel('train',g,f)
  assert.equal(data.cases.length,195)
  assert.equal(data.cases.filter(r=>Object.keys(r.casts).length).length,60)
  assert.equal(data.cases.flatMap(r=>Object.values(r.casts)).length,68)
  assert.deepEqual(Object.keys(data.cases[0].casts),['reset','matrix'])
  const corrupt=rows=>({...f,rows,summary:{...f.summary,hash:digest(rows)}})
  assert.throws(()=>panel('train',g,corrupt(f.rows.slice(1))),/Missing status/)
  assert.throws(()=>panel('train',g,corrupt([...f.rows,f.rows[0]])))
  assert.throws(()=>panel('train',g,corrupt([{...f.rows[0],link:f.rows[1].link},...f.rows.slice(1)])))
  assert.throws(()=>panel('test',g,f))
})

test('offline report separates controls, selected losses, status timelines and masked choices',
  {skip,timeout:90000},async t=>{
    const {file,counts}=report({verify:true})
    assert.deepEqual(counts,[['train',195],['test',65]])
    const p=await offline(t)
    if(!p)return
    await p.goto(pathToFileURL(file).href)
    assert.equal(await p.evaluate(()=>navigator.onLine),false)
    const detail=()=>p.locator('#detail').innerText()
    const size=()=>p.locator('#list option').count()
    assert.equal(await size(),195)
    assert.equal(await p.locator('.cast').count(),2)
    assert.match(await detail(),/第 13 回合 · 全局第 158 步/)
    assert.match(await detail(),/沿实战路径归因 \+4.46/)
    await p.locator('#query').fill('15/0')
    assert.equal(await size(),1)
    assert.match(await detail(),/施放「显形」 → 16 号/)
    await p.locator('#query').fill('')
    await p.selectOption('#flip','matrix/reset/1')
    assert.equal(await size(),24)
    await p.check('#mask')
    assert.equal(await size(),195)
    assert.ok(await p.isDisabled('#flip'))
    assert.doesNotMatch(await detail(),/终局|归因|翻胜|翻败/)
    assert.doesNotMatch(await p.locator('#list').textContent(),/胜|负/)
    await p.uncheck('#mask')
    await p.selectOption('#group','test')
    assert.equal(await size(),65)
    assert.match(await p.locator('#pool').innerText(),/73 场原败局/)
    await p.selectOption('#flip','matrix/reset/-1')
    assert.equal(await size(),2)
    await p.selectOption('#flip','matrix/original/-1')
    assert.equal(await size(),0)
    await p.selectOption('#flip','noExchange')
    assert.match(await detail(),/无相关交锋/)
    await p.selectOption('#flip','delayedOnly')
    assert.match(await detail(),/仅后续回合起效/)
    await p.setViewportSize({width:355,height:820})
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
    // Render every branch without simulating or requesting any new moves.
    for(const group of ['train','test']){
      await p.selectOption('#group',group)
      await p.selectOption('#flip','')
      const errors=await p.evaluate(()=>{
        const list=document.querySelector('#list'),detail=document.querySelector('#detail')
        return [...list.options].filter(o=>{
          list.value=o.value
          list.dispatchEvent(new Event('change'))
          return /undefined|NaN|Infinity/.test(detail.textContent)||!detail.querySelector('table')
        }).map(o=>o.value)
      })
      assert.deepEqual(errors,[])
    }
  })
