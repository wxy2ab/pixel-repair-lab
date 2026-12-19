import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {comparison,render,report} from '../scripts/mistvale-evolution-fork-report.mjs'

const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const home=new URL('../training/mistvale/evolution/fork/7/',import.meta.url)
const real=existsSync(new URL('block-0.json',home))
const read=n=>JSON.parse(readFileSync(new URL(n+'.json',home),'utf8'))
const outcome=win=>({win:win===true,timeout:win==='timeout'})
function sample(i,original,hero,formation,players=3,mode='city',contact='clear'){
  const results={original:outcome(original),hero:outcome(hero)}
  if(formation!==null)results.formation=outcome(formation)
  return {i,players,cases:[{point:{kind:'purchase',context:{mode,contact}},results}]}
}
test('a hero-only comparison stays visible without changing the common denominator',()=>{
  const rows=[sample(0,true,false,true),sample(1,false,true,'timeout'),sample(2,false,true,null),
    sample(3,false,false,true,4),sample(4,true,true,true,3,'war'),sample(5,true,true,true,3,'city','pressure')]
  const view=comparison(rows,'purchase',3,'city','clear')
  assert.deepEqual(view.cases.map(t=>[t.i,t.paired]),[[0,true],[1,true],[2,false]])
  assert.equal(view.n,2)
  assert.deepEqual(view.scores.map(s=>[s.wins,s.defeats,s.timeouts,s.gained,s.lost]),
    [[1,1,0,0,0],[1,1,0,1,1],[1,0,1,0,0]])
  assert.deepEqual([view.gained,view.lost],[1,1])
  const empty=comparison(rows,'purchase',2)
  assert.equal(empty.n,0)
  assert.equal(empty.cases.length,0)
  assert.ok(empty.scores.every(s=>s.wins===0&&s.timeouts===0&&s.defeats===0))
})
test('partially issued advance plans keep their terminal result and do not change purchase statistics',()=>{
  const row=sample(1,false,true,null)
  row.cases.push({point:{kind:'advance',context:{mode:'war',contact:'contact'}},
    results:{original:outcome(false),duo:outcome(true),trio:{...outcome(false),complete:false}}})
  const view=comparison([row],'advance')
  assert.deepEqual([view.n,view.gained,view.lost],[1,0,1])
  assert.equal(view.scores[2].interrupted,1)
  assert.equal(comparison([row],'purchase').n,0)
  assert.equal(comparison([row],'advance',0,'city').n,0)
})
test('only complete, consecutive 32-map blocks bound to the correct configuration qualify',()=>{
  for(const count of [0,1.5,5,NaN])assert.throws(()=>report({count,verify:true}),/count/)
  const tasks=Array.from({length:128},(_,i)=>({i,players:2,seat:0})),config={group:'7',tasks}
  const original={hash:'a'.repeat(64),win:false,winner:1,timeout:false,rounds:10,losses:1,actions:100}
  const books=Array.from({length:4},(_,block)=>{
    const rows=tasks.slice(block*32,block*32+32).map(t=>({...t,original,race:0,cases:[]}))
    return {key:digest(config),block,rows,hash:digest(rows)}
  })
  assert.match(render(config,books),/128 张训练图/)
  assert.throws(()=>render(config,[books[1]]),/Nonconsecutive/)
  assert.throws(()=>render(config,[{...books[0],key:'bogus'}]),/configuration/)
  assert.throws(()=>render(config,[{...books[0],rows:books[0].rows.slice(1)}]),/Incomplete/)
  assert.throws(()=>render(config,[{...books[0],hash:'bogus'}]),/Changed/)
})
test('a changed purchase or mismatched original cannot silently replace the recorded fork',{skip:!real},()=>{
  const book=read('block-0'),config=read('config')
  const fork=book.rows[3].cases.find(c=>c.point.kind==='purchase')
  fork.point.options.hero[0].hero='other'
  book.hash=digest(book.rows)
  assert.throws(()=>render(config,[book]),/branch identity/)
  fork.point.options.hero[0].hero='odan'
  fork.results.original.win=true
  book.hash=digest(book.rows)
  assert.throws(()=>render(config,[book]),/deep-equal/)
})
test('offline page opens on the real paired purchase, switches plans and filters without network',{skip:!real,timeout:120000},async()=>{
  const config=read('config'),book=read('block-0'),html=render(config,[book])
  assert.equal(render(config,[book]),html)
  let browser
  for(const channel of [undefined,'chrome','msedge']){
    try{browser=await chromium.launch({channel});break}catch(error){if(channel==='msedge')throw error}
  }
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1280,height:860}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('request',request=>errors.push(request.url()))
    await page.setContent(html)
    const text=s=>page.locator(s).innerText()
    assert.deepEqual(errors,[])
    assert.match(await text('#at'),/#03.*第 14 回合/)
    assert.match(await text('.original .commands'),/森林游侠.*archer/)
    assert.match(await text('.hero .commands'),/奥丹.*odan/)
    assert.match(await text('.formation .commands'),/星火法师.*mage/)
    assert.deepEqual(await page.locator('#routes .badge').allTextContents(),['负','胜','胜'])
    assert.deepEqual(await page.locator('.result div:first-child b').allTextContents(),['40','28','34'])
    const menu=comparison(book.rows,'purchase')
    assert.equal(await page.locator('#body button').count(),menu.cases.length)
    assert.ok((await text('#eligible')).includes(String(menu.n)))
    await page.click('#kinds [data-kind="advance"]')
    assert.match(await text('#at'),/#03.*第 5 回合/)
    assert.match(await text('.original .commands'),/英雄会馆/)
    assert.equal(await page.locator('.duo .commands>div').count(),2)
    assert.equal(await page.locator('.trio .commands>div').count(),3)
    const partial=comparison(book.rows,'advance').cases.find(t=>!t.results.trio.complete)
    await page.click('#body [data-map="'+partial.i+'"]')
    assert.match(await text('.trio .commands'),/未执行/)
    for(const [key,value] of [['players','4'],['mode','city'],['contact','clear']])await page.selectOption('#'+key,value)
    assert.equal(await page.locator('#body button').count(),comparison(book.rows,'advance',4,'city','clear').cases.length)
    await page.click('#reset')
    await page.click('#kinds [data-kind="purchase"]')
    const only=menu.cases.find(t=>!t.paired)
    await page.click('#body [data-map="'+only.i+'"]')
    assert.match(await text('#routes .empty'),/未试走/)
    await page.click('#fullLabel')
    assert.equal(await page.locator('#allRows tr').count(),32)
    await page.click('#allRows [data-id="3"][data-kind="purchase"]')
    assert.match(await text('#at'),/#03.*第 14 回合/)
    await page.setViewportSize({width:360,height:760})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})
