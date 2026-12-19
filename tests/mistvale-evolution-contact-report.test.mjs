import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {prepare,report,render} from '../scripts/mistvale-evolution-contact-report.mjs'
import {offline} from './mistvale-browser.mjs'

function sample(mutate=()=>{}){
  const pos=x=>({x,y:0,z:0}),move=x=>({kind:'move',id:1,...pos(x)})
  const board={w:5,h:1,tiles:['....?'],units:[{id:1,side:0,...pos(0)},{id:2,side:1,...pos(3)}]}
  function tree(depth){
    return {depth,focus:{id:1,enemy:2},ranks:[1,2].map(x=>({
      original:x===1,action:move(x),n:1,side:1,partner:null,value:3-x,
      at:pos(x),target:pos(3),line:[{round:3,side:0,unit:pos(x)},{round:3,side:1,unit:pos(3)}]
    }))}
  }
  const point={offset:12,round:3,original:move(1),options:{reset:[move(1)],one:[move(2)],three:[move(2)],five:[move(2)]}}
  const proposal={board,point,trees:{one:tree(1),three:tree(3),five:tree(5)}}
  const results=Object.fromEntries(Object.keys(point.options).map(k=>[k,{win:k!=='reset',hash:k==='reset'?'b':'r'}]))
  const rows=[{id:'x',j:0,original:{win:false,hash:'a'},proposal,results},
    {id:'y',j:1,original:{win:true,hash:'f'},proposal:null,results:{}}]
  mutate(rows[0])
  const plan={group:'hard',tasks:[['x','a'],['y','f']]}
  return {rows,plan,summary:{plan:digest(plan),hash:digest(rows)}}
}

test('only matched positions enter the totals and repeated first moves count once',()=>{
  const data=prepare(sample())
  assert.equal(data.all,2)
  assert.equal(data.cases.length,1)
  assert.equal(data.unique,1)
  assert.equal(data.baseline,0)
  assert.equal(data.changed,0)
  assert.deepEqual(data.stats.five,{wins:1,gained:1,lost:0})
  const html=render({...data,name:'</script><img src="evil">'})
  assert.equal(html.match(/<\/script>/g).length,1)
  assert.doesNotMatch(html,/<img/i)
})

test('reject unknown cells, swapped observer, inconsistent projected steps and aliases',()=>{
  for(const change of [
    r=>r.proposal.trees.five.ranks[0].line[1].unit.x=4,
    r=>r.proposal.board.units[0].side=2,
    r=>r.proposal.trees.one.ranks[1].line[0].round++,
    r=>r.proposal.trees.three.ranks[0].target.x=2,
    r=>r.proposal.point.options.one[0].x=0,
    r=>r.results.three.hash='unexpected'
  ])assert.throws(()=>prepare(sample(change)))
  const bad=sample()
  bad.rows[0].original.win=true
  assert.throws(()=>prepare(bad))
})

const file=new URL('../training/mistvale/evolution/duels/多步接敌.html',import.meta.url)
test('offline hex viewer separates projected turns, tested aliases and untested candidate endpoints',
  {skip:!existsSync(file)&&'Optional archived cohort missing',timeout:90000},async t=>{
    const out=await report({verify:true})
    assert.deepEqual([out.all,out.offered,out.unique,out.changed],[73,66,87,18])
    const page=await offline(t)
    if(!page)return
    await page.goto(pathToFileURL(out.file).href)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    const text=id=>page.locator('#'+id).innerText()
    await page.selectOption('#filter','change')
    assert.equal(await page.locator('#scene option').count(),18)
    await page.fill('#q','2-67')
    assert.match(await text('headline'),/2-67.*第 6 回合.*261 步/)
    assert.match(await text('played'),/深度 3 \/ 深度 5.*负.*26 回合/)
    assert.match(await text('picked'),/\(29,2\)/)
    assert.equal(await page.locator('#path tr').count(),11)
    await page.click('[data-step="0"]')
    assert.match(await text('caption'),/原始局面/)
    assert.equal(await page.locator('#map [data-rank]').count(),6)
    await page.click('#forward')
    assert.match(await text('caption'),/我方协同/)
    await page.check('#whole')
    const transform=await page.locator('#map [data-info]').evaluateAll(els=>els.slice(0,2).map(e=>e.getAttribute('transform')))
    assert.deepEqual(transform,['translate(0,0)','translate(72,42)'])
    await page.selectOption('#depth','one')
    assert.match(await text('picked'),/\(27,2\)/)
    assert.match(await text('played'),/深度 1.*胜.*18 回合/)
    assert.match(await text('forecast'),/未接敌/)
    const spare=await page.locator('#candidate option').evaluateAll(opts=>opts.find(o=>o.textContent.includes('未实测')).value)
    await page.selectOption('#candidate',spare)
    assert.match(await text('played'),/仅有预测/)
    await page.selectOption('#zoom','3')
    await page.setViewportSize({width:360,height:860})
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    await page.selectOption('#filter','deep')
    assert.equal(await page.isVisible('#viewer'),false)
    await page.fill('#q','')
    await page.selectOption('#filter','')
    await page.uncheck('#whole')
    const count=await page.evaluate(()=>{
      const s=document.querySelector('#scene')
      for(let j=0;j<s.options.length;j++){
        s.value=String(j)
        s.dispatchEvent(new Event('change'))
        const text=document.querySelector('#viewer').textContent
        if(/undefined|NaN|Infinity/.test(text))throw Error('Invalid position '+j)
      }
      return s.options.length
    })
    assert.equal(count,66)
  })
