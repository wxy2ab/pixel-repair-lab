import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {chromium} from '@playwright/test'

const entry=new URL('../games/mistvale/arena.html',import.meta.url)
const bundle=new URL('../release/Mistvale-Arena.html',import.meta.url)
for(const [,path] of (await readFile(entry,'utf8')).matchAll(/<script src="([\w-]+\.js)"/g)){
  if(!['terrain.js','arena.js'].includes(path))await import(new URL(path,entry))
}
const M=globalThis.MV,A=M.arena
const end={kind:'end'}
const bow={kind:'attack',id:2,target:3,attack:0}
const firstTry=[{...bow,target:4},{kind:'move',id:1,x:4,y:3},end,bow,end,bow,end,bow]

test('every trial mirrors the terrain and teams, and both blue runs face the same controller',()=>{
  assert.equal(A.maps.length,6)
  const original=M.ai
  const calls=[]
  M.ai=(s,orders)=>{
    calls.push({side:s.side,orders,first:s.round===1&&calls.length===0?structuredClone(s):null})
    return original(s,orders)
  }
  try{
    for(const [index,map] of A.maps.entries()){
      const start=A.start(index)
      assert.ok(map.tiles.every(row=>row.length===map.w&&row===[...row].reverse().join('')))
      const own=start.units.filter(u=>!u.side)
      assert.ok(own.length>=2&&own.length<=4)
      for(const u of own){
        const v=start.units.find(v=>v.side&&v.x===map.w-u.x-1&&v.y===u.y)
        assert.deepEqual(M.stats(u),M.stats(v))
        assert.deepEqual(M.abilities(u),M.abilities(v))
        assert.ok(M.canStand(start,u,u))
      }
      calls.length=0
      const {s,orders}=A.benchmark(index)
      assert.deepEqual(calls[0].first,start)
      assert.equal(calls[0].side,0)
      assert.ok(calls.every(call=>call.side?call.orders===undefined:call.orders?.super===true))
      assert.deepEqual(A.replay(index,orders),s)
      assert.notEqual(s.phase,'playing')
      assert.ok(s.round<=map.limit)
    }
  }finally{M.ai=original}
})

test('rebuild anonymous paired scores from commands, reject invalid, edited or incomplete reports',()=>{
  const player=A.replay(0,firstTry)
  assert.equal(player.phase,'won')
  const pair=A.pair(0,firstTry)
  const data=A.report([pair])
  assert.ok(A.verify(structuredClone(data)))
  assert.equal(A.verify({...data,pairs:[{...pair,player:{...pair.player,hp:1}}]}),false)
  assert.equal(A.verify({...data,pairs:[{...pair,orders:firstTry.slice(0,1)}]}),false)
  assert.equal(A.verify({...data,pairs:[{...pair,orders:[{kind:'recruit'}]}]}),false)
  assert.equal(A.verify({...data,pairs:[{...pair,aiOrders:[]}]}),false)
  assert.equal(A.compare({win:false,round:2},{win:false,round:6}),0)
  assert.equal(A.compare({win:true,round:5,hp:30},{win:true,round:5,hp:29}),1)
  assert.equal(A.compare({win:true,round:6,hp:90},{win:true,round:5,hp:29}),-1)
})

async function open(t,mobile){
  const channels=process.env.PLAYWRIGHT_CHANNEL?[process.env.PLAYWRIGHT_CHANNEL]:[undefined,'chrome','msedge']
  let browser
  for(const channel of channels){
    try{browser=await chromium.launch({channel});break}
    catch(error){if(!/executable doesn't exist|distribution .* is not found/i.test(error.message))throw error}
  }
  if(!browser)return t.skip('Install Chrome, Edge or Chromium for offline arena tests')
  const errors=[]
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[])})
  const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
    viewport:mobile?{width:320,height:660}:{width:1280,height:820}})
  page.setDefaultTimeout(15000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',req=>errors.push(req.url().slice(0,70)))
  page.on('request',req=>{if(!/^(file|data|blob):/.test(req.url()))errors.push(req.url().slice(0,70))})
  await page.goto(process.env.MISTVALE_BUNDLE==='1'?bundle.href:entry.href)
  await page.locator('#cells [data-unit="4"]').waitFor()
  return page
}
async function noClipping(page){
  assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open], button, #pick, #detail, aside')]
    .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.tagName)),[])
}

for(const method of ['click','tap'])test(method+' through an offline paired battle, restore and export the exact transcript',async t=>{
  const mobile=method==='tap',page=await open(t,mobile)
  if(!page)return
  const press=selector=>page.locator(selector)[method]()
  const stored=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),A.version)
  if(mobile)await press('#language')
  await press('#rules')
  await noClipping(page)
  await press('[data-close]')
  assert.equal(await page.locator('[data-do=autoplay], [data-do=undo], [data-do=gold]').count(),0)
  await press('[data-unit="4"]')
  assert.match(await page.locator('[data-attack="0"]').textContent(),/反击|Counter/)
  assert.match(await page.locator('[data-attack="0"]').textContent(),/%/)
  await noClipping(page)
  await press('[data-attack="0"]')
  assert.deepEqual((await stored()).active,firstTry.slice(0,1))
  await press('[data-x="4"][data-y="3"]')
  await press('[data-go]')
  await page.keyboard.press('u')
  await page.reload()
  assert.deepEqual((await stored()).active,firstTry.slice(0,2))
  assert.equal(await page.locator('[data-unit="1"]').getAttribute('data-x'),'4')
  await page.evaluate(()=>{
    const call=MV.ai
    window.pilotCalls=0
    MV.ai=(s,orders)=>{
      if(orders?.super)window.pilotCalls++
      return call(s,orders)
    }
  })
  for(let i=0;i<3;i++){
    await press('#end')
    await page.locator('#end:enabled').waitFor()
    assert.equal(await page.evaluate(()=>window.pilotCalls),0)
    await press('[data-unit="3"]')
    await press('[data-attack="0"]')
  }
  await page.locator('dialog[open] [data-export]').waitFor()
  assert.ok(await page.evaluate(()=>window.pilotCalls)>0)
  const final=await stored()
  assert.deepEqual(final.finished,[firstTry])
  assert.deepEqual(final.active,[])
  await noClipping(page)
  const [download]=await Promise.all([page.waitForEvent('download'),press('[data-export]')])
  const report=JSON.parse(await readFile(await download.path(),'utf8'))
  assert.deepEqual(report,A.report([A.pair(0,firstTry)]))
  assert.ok(A.verify(report))
  if(!mobile){
    const verifier=fileURLToPath(new URL('../scripts/package-mistvale-arena.mjs',import.meta.url))
    const output=execFileSync(process.execPath,[verifier,'--verify',await download.path()],{encoding:'utf8'})
    assert.deepEqual(JSON.parse(output),{accepted:1,rejected:0,pairedTrials:report.tally})
  }
  await press('[data-next]')
  assert.match(await page.locator('#sequence').textContent(),/02/)
  await page.reload()
  assert.match(await page.locator('#sequence').textContent(),/02/)
  await press('#records')
  await noClipping(page)
})

test('mobile skill targeting, legal casts and resumed skill expenditure',async t=>{
  const page=await open(t,true)
  if(!page)return
  await page.tap('[data-skill=mark]')
  await page.tap('[data-castable][data-unit="4"]')
  await page.tap('[data-cast]')
  const orders=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).active,A.version)
  assert.deepEqual(orders,[{kind:'skill',id:2,skill:'mark',target:4}])
  await page.reload()
  await page.tap('[data-unit="2"]')
  assert.match(await page.locator('#detail').textContent(),/4\/6/)
  assert.equal(await page.locator('[data-skill=mark]').count(),0)
  await noClipping(page)
})
