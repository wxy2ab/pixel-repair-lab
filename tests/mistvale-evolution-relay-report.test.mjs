import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chromium} from '@playwright/test'
import {arms} from '../scripts/mistvale-evolution-relay-policy.mjs'
import {distribution} from '../scripts/mistvale-evolution-relay-stats.mjs'
import {renderReport,verifyReport} from '../scripts/mistvale-evolution-relay-report.mjs'

const digest=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')

// Same map index in two stages, no two-player hard maps, and all hard
// baselines fail. Distinguish pairing from subtracting total wins.
function panel(group){
  const dev=group==='dev'
  const tasks=Array.from({length:dev?24:17},(_,k)=>{
    if(!dev)return {stage:k<9?4:5,i:k%9,origin:'synthetic'}
    const players=2+k%3
    return {stage:0,i:k,players,seat:Math.floor(k/3)%players}
  })
  const config={group,source:digest('version'),key:digest(group),tasks,arms}
  const games=tasks.flatMap(({stage,i,players:count,seat=1},k)=>arms.map((arm,j)=>{
    const win=dev?(k+j)%4===0:j===2&&k===9
    const timeout=!win&&(k+j)%4===1
    return {stage,i,players:count??3+k%2,seat,stream:0,arm,program:{base:arm},combat:k+100,hash:digest([k,j]),
      link:digest([arm,k]),win,timeout,alive:win||timeout,rounds:20+k+j,losses:2*k+j,
      actions:70+k+j,share:win?.7:.2}
  }))
  const summary={key:digest(config),actions:games.reduce((n,g)=>n+g.actions,0),report:distribution(games),games}
  return JSON.parse(JSON.stringify({config,summary}))
}
const archives={dev:panel('dev'),45:panel('45')}

test('deterministic in-memory offline report binds both inputs, including unplotted archive fields',()=>{
  const html=renderReport(archives)
  assert.equal(verifyReport(archives,html),digest(html))
  assert.throws(()=>verifyReport(archives,html+' '),/differs/)
  const copy=structuredClone(archives)
  copy.dev.summary.games[0].link=digest('different')
  assert.throws(()=>verifyReport(copy,html),/differs/)
  assert.doesNotMatch(html,/https?:|<script[^>]+src=|[A-Z]:\\/)
  assert.match(html,/default-src 'none'/)
  assert.ok(!html.includes(copy.dev.summary.games[1].hash))
  assert.ok(html.includes(digest(archives[45].summary)))
})

test('rejects unpaired seats and combat streams, stale statistics and incomplete archives',()=>{
  function reject(change,pattern){
    const copy=structuredClone(archives)
    change(copy.dev.summary,copy.dev.config,copy[45].summary)
    assert.throws(()=>renderReport(copy),pattern)
  }
  reject((s,c)=>c.tasks.reverse(),/configuration/)
  reject(s=>s.games.pop(),/Incomplete game list/)
  reject(s=>s.games[2].seat++,/Unpaired/)
  reject(s=>s.games[3].combat++,/Unpaired/)
  reject((s,c,h)=>h.games[1].stream++,/Unpaired/)
  reject(s=>s.actions++,/Action count/)
  reject(s=>s.report.byPlayers[4].arms.shared.wins++,/statistics/)
  reject(s=>s.report.all.vsBase.flank.lost++,/statistics/)
  reject((s,c,h)=>h.games[37].rounds++,/statistics/)
  reject(s=>s.games[0].program.extra='flank',/deep-equal/)
})

test('Chromium offline, filters, fixed-size chart, map drill-down and mobile navigation', {timeout:90000},async t=>{
  const channels=process.env.PLAYWRIGHT_CHANNEL?[process.env.PLAYWRIGHT_CHANNEL]:[undefined,'chrome','msedge']
  let browser
  for(const channel of channels){
    try{browser=await chromium.launch({channel});break}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  if(!browser)return t.skip('No local Chromium, Chrome or Edge')
  t.after(()=>browser.close())
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:880}})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>errors.push(r.url()))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.setContent(renderReport(archives))
  const count=selector=>page.locator(selector).count()
  const txt=selector=>page.locator(selector).innerText()
  const click=selector=>page.locator(selector).click()
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  assert.deepEqual(errors,[])
  assert.equal(await count('#scores button'),7)
  assert.equal(await count('#matrixRows tr'),24)
  assert.equal(await count('#matrixRows button[data-col]'),168)
  assert.match(await txt('#summary'),/168 局/)
  assert.match(await txt('#sample'),/固定一个席位/)
  assert.match(await txt('#scores [data-arm="1"]'),/6 \/ 12 \/ 6/)
  assert.equal(await txt('#scores [data-arm="1"] .up'),'+6')
  assert.equal(await txt('#scores [data-arm="1"] .down'),'−6')
  assert.match(await txt('#uncertainty'),/包含零/)
  await click('[data-n="4"]')
  assert.equal(await count('#matrixRows tr'),8)
  assert.equal(await txt('#boardTitle'),'开发图 #02')
  await click('#matrixRows [data-map="3"][data-col="4"]')
  assert.equal(await txt('#expert'),'机动侧翼')
  assert.equal(await txt('#boardTitle'),'开发图 #11')
  assert.equal(await txt('#seat'),'四方 · 第 4 席')
  assert.deepEqual(await page.locator('#details tr.current td').allTextContents(),['负','35','26','20.0%','85'])
  await click('[data-group="45"]')
  assert.equal(await count('#matrixRows tr'),17)
  assert.match(await txt('#sample'),/历史败局/)
  assert.ok(await page.isDisabled('[data-n="2"]'))
  assert.equal(await txt('#source'),digest(archives[45].summary))
  await page.selectOption('#chooseMap','9')
  assert.equal(await txt('#boardTitle'),'阶段 5 · #00')
  await click('#scores [data-arm="2"] strong')
  assert.equal(await txt('#details tr.current .chip'),'胜')
  assert.equal(await txt('#scores [data-arm="2"] .up'),'+1')
  assert.equal(await txt('#scores [data-arm="2"] .down'),'0')
  assert.equal(await txt('#counter'),'10 / 17')
  await page.setViewportSize({width:360,height:800})
  await click('#previous')
  assert.equal(await txt('#boardTitle'),'阶段 4 · #08')
  await click('#next')
  assert.equal(await txt('#boardTitle'),'阶段 5 · #00')
  await click('[data-n="3"]')
  assert.equal(await count('#matrixRows tr'),9)
  assert.ok(await page.isDisabled('#previous'))
  await page.selectOption('#chooseMap','8')
  assert.ok(await page.isDisabled('#next'))
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
  assert.deepEqual(errors,[])
})
