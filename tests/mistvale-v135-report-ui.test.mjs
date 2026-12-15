import assert from 'node:assert/strict'
import test from 'node:test'
import {offline} from './mistvale-browser.mjs'
import {read} from '../scripts/arena-mistvale-v135.mjs'

test('V13.5 offline report keeps independent seats, past timeouts and baselines separate',async t=>{
  const p=await offline(t,true)
  if(!p)return
  p.setDefaultTimeout(60000)
  await p.goto(new URL('../release/Mistvale-V13.5.html',import.meta.url).href)
  const games={},refs={}
  for(const split of ['fresh','transfer','replay','head','war']){
    games[split]=read(split+'/final')
    refs[split]=read(['fresh','transfer'].includes(split)?split+'/v134':'../q-v134/ember/'+split)
  }
  await verify(p,games,refs)
})

async function verify(p,games,refs){
  const el=k=>p.locator(k)
  const click=(id,key)=>el('#'+id+' button[value="'+key+'"]').click()
  const within=async width=>{
    await p.setViewportSize({width,height:800})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=width)
    assert.equal(await p.evaluate(()=>document.querySelector('#chart').scrollWidth<=document.querySelector('#chart').clientWidth),true)
    assert.doesNotMatch(await el('body').innerText(),/undefined|NaN/)
  }
  const won=rows=>rows.filter(g=>g.result.winner===g.seat).length
  const rate=rows=>(Math.round(1000*won(rows)/rows.length)/10).toFixed(1)+'%'
  const matched=rows=>{
    const maps=Map.groupBy(rows,t=>t.config.seed)
    const sixths=rows.reduce((s,t)=>{
      const rivals=maps.get(t.config.seed).filter(r=>r.seat!==t.seat)
      return s+6*rivals.filter(r=>r.result.winner===t.seat).length/rivals.length
    },0)
    return (Math.round(1000*sixths/(6*rows.length))/10).toFixed(1)+'%'
  }
  const seats=rows=>Array.from({length:Math.max(...rows.map(t=>t.config.sides))},(_,i)=>rate(rows.filter(t=>t.seat===i)))
  const focus=(rows,n,r)=>rate(rows.filter(t=>t.config.sides===n&&t.config.races[t.seat]===r))
  assert.equal(await el('html').getAttribute('lang'),'zh-CN')
  assert.equal(await el('#chart .row:not(.head)').count(),6)
  await within(320)
  await click('tabs','seats')
  await click('comparison','prior')
  for(const key of ['fresh','transfer','head','war','replay']){
    await click(['fresh','transfer'].includes(key)?'new':'past',key)
    const rows=games[key]
    const summary=await el('#totals').innerText()
    assert.ok(summary.includes(won(rows)+'/'+rows.length))
    assert.ok(summary.includes(['transfer','war'].includes(key)?'V12.4':'V13.1'))
    assert.match(summary,/95%/)
    assert.equal(await el('#totals strong.blue').innerText(),matched(rows))
    assert.deepEqual(await el('#focus strong').allTextContents(),[focus(rows,4,4),focus(rows,2,1)])
    assert.deepEqual(await el('#chart .metric.gold b').allTextContents(),seats(rows))
    assert.deepEqual(await el('#chart .metric.blue b').allTextContents(),seats(refs[key]))
  }
  for(const [key,n] of [['three',3],['duel',2],['four',4]]){
    await click('sides',key)
    const rows=games.replay.filter(t=>t.config.sides===n)
    assert.deepEqual(await el('#chart .metric.gold b').allTextContents(),seats(rows))
    assert.equal(await el('#totals strong').first().innerText(),rate(rows))
  }
  await click('comparison','direct')
  await click('tabs','goals')
  await within(320)
  await click('tabs','limits')
  assert.ok(await el('#chart .row:not(.head)').count()>=3)
  const oldTimeout=new Set(read('../q-v133/head/final').filter(t=>t.result.reason==='timeout').map(t=>t.config.seed+'/'+t.seat))
  const cohorts=Map.groupBy(games.replay,(t,i)=>refs.replay[i].result.reason!=='timeout'?'other':
    oldTimeout.has(t.config.seed+'/'+t.seat)?'persistent':'added')
  await el('#examples').click()
  for(const [i,key] of ['persistent','added','other'].entries()){
    const rows=cohorts.get(key)
    assert.equal(rows.length,[98,28,198][i])
    const values=await el('#flow .split').nth(i).locator('.legend span').allTextContents()
    const lost=rows.filter(t=>t.result.winner!==null&&t.result.winner!==t.seat).length
    const timed=rows.filter(t=>t.result.reason==='timeout')
    assert.deepEqual(values.slice(0,3).map(s=>Number(s.split(' ').at(-1))),[won(rows),lost,timed.length])
    await el('#batch').selectOption(key)
    await el('#result').selectOption('timeout')
    assert.equal(await el('#which').innerText(),(timed.length?1:0)+' / '+timed.length)
    if(timed.length)assert.ok((await el('#example').innerText()).includes(String(timed[0].config.seed)))
  }
  await el('#result').selectOption('all')
  await el('#next').click()
  assert.equal(await el('#which').innerText(),'2 / 198')
  await el('#language').click()
  assert.equal(await el('html').getAttribute('lang'),'en')
  assert.equal(await el('#which').innerText(),'2 / 198')
  assert.ok((await el('#example').innerText()).includes('Seed '+cohorts.get('other')[1].config.seed))
  assert.match(await el('#headline').innerText(),/^Timeout replay .*V13\.5 .*V13\.1 .*4-way$/)
  await el('#back').click()
  assert.ok(await el('#back').isDisabled())
  await within(320)
  await within(1280)
}
