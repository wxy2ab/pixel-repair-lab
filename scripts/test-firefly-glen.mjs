// Run after npm run build:firefly-glen. No dev server, game globals, or network.
import { chromium, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { pack, preferences, unpack } from '../games/firefly-glen/archiveFormat.ts'
import { startStory, observeStory, continueStory } from '../games/firefly-glen/story.ts'
import { events } from '../games/firefly-glen/stamps.ts'
import { CHAPTERS } from '../src/web/minigames/firefly-glen/chapters.ts'
import { act, createGlen, step, FEATURES } from '../src/web/minigames/firefly-glen/glen.ts'
import { help } from '../src/web/minigames/firefly-glen/helper.ts'

const url = new URL('../release/firefly-glen/index.html',import.meta.url)
const folder = fileURLToPath(new URL('../test-results-glen-offline/',import.meta.url))
await mkdir(folder,{recursive:true})
const html = await readFile(url,'utf8')
assert.match(html,/third-party-licenses/)
assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+rel="stylesheet"/i)
// The optional 'detail' pass exercises the machine's GPU instead of forcing the software test renderer.
const hardware=process.argv.includes('detail') || process.argv.includes('grown')
const b = await chromium.launch({channel: process.env.PLAYWRIGHT_CHANNEL, args:hardware
  ? ['--enable-gpu',...(process.platform==='win32'?['--use-angle=d3d11']:[])]
  : ['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors = []
async function start(touch=false) {
  const p=await b.newPage({offline:true,viewport:touch?{width:390,height:844}:{width:1150,height:740},hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())})
  p.on('console',e=>{if(e.text().includes('Shader Error'))errors.push(e.text())})
  p.setDefaultTimeout(120000)
  await p.goto(url.href)
  return p
}
const btn=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'}).first()
const ready=p=>p.locator('.firefly-glen[data-ready=true]').waitFor()
async function shot(p,name) {
  await p.waitForTimeout(1400)
  await p.screenshot({path:folder+'/'+name+'.jpg',quality:93})
  console.log('Captured',name)
}
async function load(p,g,name) {
  const data=pack({mode:g.chapter?'story':'endless',name,g,album:[],views:[],kept:preferences()})
  unpack(data)
  await btn(p,'读取存档').click()
  await p.locator('input[type=file]').setInputFiles({name:'glen.json',mimeType:'application/json',buffer:Buffer.from(data)})
  await btn(p,'确认导入新档').click()
  await btn(p,'读取').click()
  await ready(p)
}

// This is a real six-year archive. Only the first breeze is done before handing the controls to the helper.
function sixYears() {
  let g=startStory(1)
  g.corners={}
  let flew=false
  for(let n=1;n<=50;n++) {
    for(let i=0;i<15000&&!g.won;i++) {
      step(g)
      const w=g.wishes.find(w=>w.open && w.def==='kite')
      if (!flew && w) flew=act(g,{type:'cast',kind:'breeze',who:w.who,x:w.x,z:w.z})
      else if(flew && g.t%30===0) help(g,{focus:true,sweep:6})
      if(g.events.length){observeStory(g,g.events);events(g,g.events.splice(0))}
    }
    assert.ok(g.won,'chapter '+n)
    if(n<50) g=continueStory(g)
  }
  return g
}
async function city() {
  // Deliberately placed on a festival evening. One previous summer visit for the replay check.
  const g=createGlen({...CHAPTERS[49].setup,chapter:0,day:3,season:2,hour:18.5,goals:[],extra:[],allow:undefined,plan:[],can:FEATURES})
  g.gods.met[1]=1
  const p=await start()
  await load(p,g,'月桂湾')
  await p.keyboard.press('Space')
  await p.locator('.fg-canvas').click({position:{x:434,y:310}})
  await shot(p,'festival')
  await p.keyboard.press('p')
  await btn(p,'小镇菜单').click()
  await btn(p,'回忆册').click()
  await btn(p,'照片').click()
  await p.getByPlaceholder('写一句题记').fill('桥下的灯，慢点走。')
  const download=p.waitForEvent('download')
  await btn(p,'导出明信片').click()
  const photo=await download
  await photo.saveAs(folder+'/postcard.jpg')
  assert.ok((await readFile(folder+'/postcard.jpg')).length>15000)
  await btn(p,'神明回放与相册').click()
  await btn(p,'夏神朱明').click()
  const before=await p.locator('.fg-clock b').textContent()
  await btn(p,'重温降临').click()
  await p.locator('[data-replay=true]').waitFor()
  await p.waitForTimeout(4300)
  await shot(p,'spirit')
  await p.keyboard.press('Escape')
  await p.locator('[data-replay=true]').waitFor({state:'hidden'})
  assert.equal(await p.locator('.fg-clock b').textContent(),before)
  await p.keyboard.press('Escape')
  await btn(p,'静静看').click()
  await btn(p,/收藏机位/).click()
  await btn(p,'隐藏界面').click()
  await shot(p,'no-ui')
  await p.keyboard.press('Escape')
  await btn(p,'回忆与机位').click()
  await expect(p.locator('.wind-pages')).toContainText('去看看')
  await p.close()
}
async function ending() {
  const g=sixYears()
  const p=await start()
  await load(p,g,'萤谷')
  await shot(p,'ending')
  await btn(p,'另存为无尽小镇').click()
  await btn(p.locator('dialog[open]'),'另存为无尽小镇').click()
  await p.locator('[data-phase=play][data-ready=true]').waitFor()
  await shot(p,'city')
  await btn(p,'小镇菜单').click()
  await btn(p,'回忆册').click()
  await p.getByLabel('按年份查看').selectOption('0')
  await p.getByText(/桂圆的风筝飞得比大树还高/).first().scrollIntoViewIfNeeded()
  await shot(p,'old-kite')
  const bench=p.locator('.wind-pages article').filter({hasText:'橘子'}).first()
  await bench.getByText('去旧址',{exact:false}).click()
  await p.locator('.fg-card[data-kind=mark]').waitFor()
  await shot(p,'bench')
  await p.keyboard.press('Escape')
  await btn(p,'小镇菜单').click()
  await btn(p,'保存并回到标题').click()
  await btn(p,'读取存档').click()
  await expect(p.locator('.fg-archive-row')).toHaveCount(2)
  await btn(p,'关闭').click()
  await btn(p,'故事绘本').click()
  await btn(p,/第一年/).click()
  await btn(p,/翻看这一年的往事/).click()
  assert.equal(await p.getByLabel('按年份查看').inputValue(),'0')
  await p.locator('.wind-pages article').filter({hasText:'橘子'}).first().getByText('去旧址',{exact:false}).click()
  await p.locator('.fg-card[data-kind=mark]').waitFor()
  await expect(p.locator('.fg-card[data-kind=mark]')).toContainText('听水长椅')
  await shot(p,'return')
  await p.close()
}
async function grown() {
  const data=unpack(await readFile(folder+'/grown-8142.json','utf8'))
  assert.ok(data.g.folk.length>90 && data.g.built.length>=66)
  await detail(data.g)
}
async function detail(archive) {
  for(const quality of ['high','low']) {
    const p=await start()
    await p.locator('.wind-valley[data-ready=true]').waitFor()
    await btn(p,'设置').click()
    await p.locator('.wind-settings select').filter({hasText:'精致'}).selectOption(quality)
    await btn(p,'好了').click()
    await p.locator('.wind-valley[data-ready=true]').waitFor()
    if(!archive && quality==='high') await shot(p,'cover-detail')
    // Same authored city, with no automatic player or repeated actions during the sample.
    const town=archive??createGlen({...CHAPTERS[49].setup,chapter:0,day:3,season:2,hour:18.5,goals:[],extra:[],allow:undefined,plan:[],can:FEATURES})
    await load(p,town,'月桂湾')
    await p.waitForTimeout(3600)
    const snapshot=await p.evaluate(async()=>{
      const c=document.querySelector('.fg-canvas'), gl=c.getContext('webgl2'), ext=gl.getExtension('WEBGL_debug_renderer_info')
      const times=[]
      for(let n=0;n<61;n++) times.push(await new Promise(resolve=>requestAnimationFrame(resolve)))
      const gaps=times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b)
      return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',surface:[c.width,c.height],rafHz:60000/(times[60]-times[0]),medianMs:gaps[29],p95ms:gaps[56],heap:performance.memory?.usedJSHeapSize}
    })
    console.log(quality,town.folk.length,snapshot)
    await shot(p,(archive?'grown-':'detail-')+quality)
    if (archive && quality==='high') {
      await btn(p,'静静看').click()
      await btn(p,'隐藏界面').click()
      await shot(p,'grown-watch')
    }
    await p.close()
  }
}
async function mobile() {
  const p=await start(true)
  await btn(p,'流畅').tap()
  await p.locator('.wind-valley[data-ready=true]').waitFor()
  await shot(p,'mobile')
  await btn(p,'故事绘本').tap()
  await btn(p,/第六年/).tap()
  await p.locator('.wind-land [data-ready=true]').waitFor()
  await shot(p,'book')
  await btn(p,'关闭').tap()
  await btn(p,'从第一阵风开始').tap()
  await ready(p)
  await p.getByText(/风筝还差/).waitFor()
  await shot(p,'touch')
  await p.locator('.wind-go').tap()
  await p.setViewportSize({width:844,height:390})
  await shot(p,'landscape')
  await p.close()
}
try{
  for(const name of (process.argv.length>2?process.argv.slice(2):['city','ending','mobile'])) {
    console.log(name)
    await ({city,ending,mobile,detail,grown}[name])()
  }
  assert.deepEqual(errors,[])
} catch(e) {
  for(const context of b.contexts())for(const page of context.pages()){console.log((await page.locator('body').innerText()).slice(-440));await shot(page,'error')}
  console.error(errors);throw e
} finally {await b.close()}
