import {chromium} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {victory,date,names} from './scenes.js'
import {newGame,advance,proceed} from './engine.js'
import {applyProposal,proposed,atVisit} from './advisor-itinerary.js'

const url=process.env.JIANGHAN_URL||new URL('../../release/江汉春秋.html',import.meta.url).href
const arg=k=>process.argv.find(x=>x.startsWith('--'+k+'='))?.split('=')[1]
const scenario=arg('scenario')||'standard',house=arg('player')
assert.ok(Object.hasOwn(names,scenario)&&(!house||/^F[1-6]$/.test(house)))
const dir=fileURLToPath(new URL('../../test-results-jianghan/v12/'+scenario+'-'+(house||'sample')+(arg('seed')!==undefined?'-'+Number(arg('seed')):'')+'/',import.meta.url))
await mkdir(dir,{recursive:true})
const selected=process.argv.find(x=>x.startsWith('--path='))?.slice(7)
const cases=[[1366,850,'zh','military','F3'],[390,844,'zh','politics','F1'],[320,660,'en','welfare','F4'],[844,390,'en','economy','F5']]
assert.ok(!selected||cases.some(c=>c[3]===selected))
const browser=await chromium.launch(process.env.JIANGHAN_BROWSER?{channel:process.env.JIANGHAN_BROWSER}:process.platform==='win32'?{channel:'chrome'}:{})
try{
for(const [width,height,lang,target,initial] of cases){
  if(selected&&selected!==target)continue
  const seed=arg('seed')===undefined?names[scenario][4]:Number(arg('seed'))
  const player=house||(selected==='politics'?'F6':initial)
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  page.on('dialog',d=>d.accept())
  page.setDefaultTimeout(15000)
  const get=sel=>page.locator(sel)
  const click=async a=>get('[data-act="'+a+'"]:visible').last().click()
  const check=async(name,shot=false)=>{
    assert.deepEqual(errors,[])
    if(await get('.council-plan header small').count()){
      const height=await get('.council-plan header small').evaluate(el=>el.offsetHeight)
      assert.ok(height<90,name+' date height '+height)
    }
    const excess=await get('.sheet-body').evaluate(el=>el.scrollWidth-el.clientWidth)
    if(excess>2){
      console.log(await get('.sheet-body').evaluate(el=>Array.from(el.querySelectorAll('*')).filter(item=>item.getBoundingClientRect().right>el.getBoundingClientRect().right+1).map(q=>[q.tagName,q.className,q.textContent.slice(0,50)])))
      await page.screenshot({path:dir+width+'-overflow.jpg',quality:92,animations:'disabled'})
    }
    assert.ok(excess<=2,name+' overflow '+excess)
    if(shot)await page.screenshot({path:dir+width+'-'+name+'.jpg',quality:92,animations:'disabled'})
  }
  await page.goto(url+'?lang='+lang)
  await click('new')
  await click('scenario:'+scenario)
  await click('house:'+player)
  if(arg('seed')!==undefined)await get('#world-seed').fill(String(seed))
  assert.equal(await get('#world-seed').inputValue(),String(seed))
  await click('begin')
  await click('tab:advisor')
  await click('ask:'+target)
  if(await get('[data-act="ask:track"]').count())await click('ask:track')
  await click('tab:itinerary')
  await click('manual')
  let s=newGame({player,lang,seed,scenario,manual:false})
  s.target=target
  const long=!!selected||process.argv.includes('--campaign')&&width===1366
  for(let i=1;i<=(long?120:3);i++){
    if(i>1)await click('tab:itinerary')
    let orders=[]
    const review=async(name,shoot)=>{
      await get('.council-plan').waitFor()
      const plan=proposed(s,orders)
      assert.deepEqual(await get('.council-plan li div').allTextContents(),plan.steps.map(x=>x.label))
      await check(name,shoot)
      if(name==='month'&&target==='politics'&&i===4)await check('first-spring',true)
      if(name==='month'&&target==='politics'&&plan.steps.some(({o})=>o.mission==='transfer'))await check('relief-'+i,true)
      if(name==='month'&&target==='politics'&&i%12===9)await check('ballot-'+i,true)
      if(name==='month'&&target==='politics'&&[22,34,36,39,42,44].includes(i))await check('race-'+i,true)
      if(!plan.steps.length)return
      const next=applyProposal(s,orders,plan)
      assert.ok(next)
      s=next.s
      orders=next.orders
      await click('itinerary:take')
    }
    if(long&&i%5===0)console.log('month',i)
    const initial=s
    await review('month',i===1)
    if(i===1){
      await click('itinerary:undo')
      s=initial
      orders=[]
      await review('again',false)
    }
    if(atVisit(s))await review('visit',i===1)
    await check('drafted')
    await click('tab:plan')
    assert.equal(await get('.sheet-body [data-act^="undo:"]').count(),orders.length)
    await check('order-list')
    if(i===1){
      await click('close')
      await click('tab:menu')
      await click('tab:saves')
      await click('save:1')
      await get('[data-act="load:1"]').waitFor()
      await page.reload()
      await click('load:current')
      await click('tab:plan')
      assert.equal(await get('.sheet-body [data-act^="undo:"]').count(),orders.length)
    }
    await click('advance')
    advance(s)
    while(s.phase==='asylum'){await click('asylum:no');proceed(s,false)}
    if(s.phase==='over'){
      await get('.interrupt .verdict').waitFor()
      const result=await get('.interrupt .verdict').textContent()
      assert.ok(result.includes(lang==='zh'?'功业既成':'Victory'))
      assert.ok(result.includes(victory(s,target))&&result.includes(date(s,s.result.month)))
      assert.equal(s.result.winner,player)
      assert.ok(s.result.paths.includes(target))
      console.log('Full campaign',scenario,player,seed,target,s.result.month)
      await page.screenshot({path:dir+width+'-won.jpg',quality:92})
      break
    }
    await get('[data-page="report"] .adv-month').waitFor()
    await check('next-month',i===1)
  }
  if(long)assert.equal(s.phase,'over')
  assert.deepEqual(errors,[])
  console.log(width,height,lang,target,'ok')
  await page.close()
}
}finally{await browser.close()}
