import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {offline} from './mistvale-browser.mjs'
import {read,reference,path,won,timeout} from '../scripts/arena-mistvale-v136.mjs'

test('V13.6 matches, timeout transitions and cumulative search cases stay separate offline',async t=>{
  const p=await offline(t,true)
  if(!p)return
  p.setDefaultTimeout(90000)
  await p.goto(new URL('../release/Mistvale-V13.6.html',import.meta.url).href)
  const games={},refs={}
  for(const k of ['fresh','transfer','head','war','prior','replay']){
    games[k]=read(k+'/final')
    refs[k]=read(reference(k))
  }
  let pass=1
  while(existsSync(path('search/camp-'+(pass+1)+'.jsonl')))pass++
  await verify(p,games,refs,read('search/camp-'+pass))
})

async function verify(p,games,refs,cases){
  const el=s=>p.locator(s)
  const choose=(id,k)=>el('#'+id+' button[value="'+k+'"]').tap()
  const widths=async width=>{
    await p.setViewportSize({width,height:800})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=width)
    assert.doesNotMatch(await el('body').innerText(),/undefined|NaN/)
  }
  const pct=(a,n)=>(Math.round(1000*a/n)/10).toFixed(1)+'%'
  const status=x=>won(x)?'win':timeout(x)?'timeout':'loss'
  const matched=rows=>{
    const byMap=Map.groupBy(rows,x=>x.config.seed)
    const points=rows.reduce((n,t)=>{
      const opponents=byMap.get(t.config.seed).filter(g=>g.seat!==t.seat)
      return n+6*opponents.filter(g=>g.result.winner===t.seat).length/opponents.length
    },0)
    return pct(points,6*rows.length)
  }
  await widths(320)
  for(const key of ['fresh','transfer','head','war','replay','prior']){
    await el('#pool').selectOption(key)
    const rows=games[key],base=refs[key]
    const rates=await el('#totals strong').allTextContents()
    assert.deepEqual(rates.slice(0,2),[rows,base].map(xs=>pct(xs.filter(won).length,xs.length)))
    const matrix=Object.fromEntries(await el('#matrix button').evaluateAll(bs=>bs.map(b=>[b.value,Number(b.textContent)])))
    const counts={}
    for(const a of ['timeout','win','loss'])for(const b of ['win','loss','timeout']){
      counts[a+'-'+b]=rows.filter((t,i)=>status(t)===b&&status(base[i])===a).length
    }
    assert.deepEqual(matrix,counts)
    assert.deepEqual((await el('#legend b').allTextContents()).map(Number),['win','loss','timeout'].map(k=>counts['timeout-'+k]))
  }
  const rows=games.prior,base=refs.prior
  for(const k of ['win','loss','timeout']){
    const turns=rows.filter((t,i)=>timeout(base[i])&&status(t)===k)
    if(!turns.length)continue
    await choose('matrix','timeout-'+k)
    assert.equal(await el('#counter').innerText(),'1 / '+turns.length)
    if(turns.length>1)await el('#next').tap()
    assert.ok((await el('#seed').innerText()).includes(String(turns[turns.length>1?1:0].config.seed)))
  }
  await widths(320)
  await choose('views','match')
  assert.equal(await el('#matched strong.blue').innerText(),matched(rows))
  assert.equal(await el('#chart .entry:not(.head)').count(),6)
  await choose('groups','seat')
  for(const [k,n] of [['duel',2],['three',3],['four',4]]){
    await choose('sizes',k)
    const sample=rows.filter(t=>t.config.sides===n)
    assert.equal(await el('#chart .entry:not(.head)').count(),n)
    assert.equal(await el('#matched strong.blue').innerText(),matched(sample))
  }
  await choose('basis','previous')
  await choose('groups','goal')
  await el('#lang').tap()
  assert.equal(await el('html').getAttribute('lang'),'en')
  assert.match(await el('#chart').innerText(),/V13\.5/)
  await choose('groups','rules')
  await widths(320)
  await widths(1280)
  await choose('views','direct')
  const direct=read('direct/versus135')
  assert.ok(await el('#results').isHidden())
  assert.ok(await el('#training').isHidden())
  for(const [key,n] of [['all',0],['duel',2],['three',3],['four',4]]){
    await choose('duelSizes',key)
    const selected=direct.filter(x=>!n||x.config.sides===n)
    const wins=selected.filter(won).length,timeouts=selected.filter(timeout).length
    assert.equal(await el('#directTotals strong.gold').innerText(),pct(wins,selected.length))
    assert.equal(await el('#directTotals strong.blue').innerText(),matched(selected))
    assert.match(await el('#directTotals').innerText(),/95%/)
    assert.deepEqual((await el('#directResults b').allTextContents()).map(Number),
      [wins,selected.length-wins-timeouts,timeouts])
  }
  await widths(320)
  await choose('views','finish')
  assert.ok(await el('#results').isHidden())
  assert.ok(await el('#direct').isHidden())
  assert.ok(await el('#training').isHidden())
  assert.match(await el('#finish').innerText(),/V13\.6b/)
  const control=read('safety/safe'),prior=read('safety/base'),versus=read('safety/direct')
  assert.equal(control.length,432)
  for(const [key,n] of [['all',0],['duel',2],['three',3],['four',4]]){
    await el('#finishGroup').selectOption(key)
    const include=x=>!n||x.config.sides===n
    const a=control.filter(include),b=prior.filter(include),c=versus.filter(include)
    const rate=xs=>pct(xs.filter(won).length,xs.length)
    assert.deepEqual((await el('#finishControl strong').allTextContents()).slice(0,2),[rate(a),rate(b)])
    assert.deepEqual((await el('#finishDirect strong').allTextContents()).slice(0,2),[rate(c),matched(c)])
    const wins=c.filter(won).length,timeouts=c.filter(timeout).length
    assert.deepEqual((await el('#finishResults b').allTextContents()).map(Number),[wins,c.length-wins-timeouts,timeouts])
    assert.ok((await el('#finishChanges').innerText()).includes(b.filter(timeout).length+' → '+a.filter(timeout).length))
  }
  await widths(320)
  await el('#finishGroup').selectOption('tide4')
  await widths(1280)
  await choose('views','retry')
  const diagnostic=read('refine/replay-2')
  assert.ok(await el('#direct').isHidden())
  assert.match(await el('#training').innerText(),/excluded from training/)
  assert.deepEqual((await el('#searchTotals strong').allTextContents()).map(Number),[
    diagnostic.reduce((a,t)=>a+t.attempts.length,0),diagnostic.filter(x=>x.best.winner===x.seat).length,
    diagnostic.filter(x=>x.best.reason==='timeout').length])
  await choose('lessons','all')
  assert.equal(await el('#which').innerText(),'1 / 121')
  await el('#nextCase').tap()
  assert.ok((await el('#lessonSeed').innerText()).includes(String(diagnostic[1].config.seed)))
  await widths(320)
  await choose('views','search')
  assert.ok(await el('#results').isHidden())
  const rescued=cases.filter(x=>x.best.winner===x.seat&&x.initial.winner!==x.seat)
  const recover=rescued.filter(x=>x.initial.reason==='timeout').length
  assert.deepEqual((await el('#searchTotals strong').allTextContents()).map(Number),
    [cases.reduce((a,t)=>a+t.attempts.length,0),recover,rescued.length-recover])
  await choose('lessons','all')
  assert.equal(await el('#which').innerText(),'1 / '+cases.length)
  await el('#nextCase').tap()
  await widths(320)
  await el('#lang').tap()
  assert.ok((await el('#lessonSeed').innerText()).includes(String(cases[1].config.seed)))
  await choose('views','retry')
  assert.equal(await el('#which').innerText(),'2 / 121')
  await widths(320)
  await choose('views','direct')
  await widths(320)
  await choose('views','finish')
  assert.equal(await el('#finishGroup').inputValue(),'tide4')
  assert.match(await el('#finish').innerText(),/收尾版/)
  await el('#finishGroup').selectOption('dusk2')
  await widths(320)
  await choose('views','flow')
  assert.ok(await el('#finish').isHidden())
  assert.doesNotMatch(await el('#results').innerText(),/V13\.6b/)
  assert.ok(await el('#training').isHidden())
  await widths(320)
}
