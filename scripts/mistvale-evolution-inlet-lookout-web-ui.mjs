// Headless smoke test of the actual local opt-in and terminal dialog. Pass
// the content-addressed export key, e.g. --run <key> or --verify <key>.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {home} from './mistvale-evolution-inlet-lookout-web.mjs'

async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:['--disable-background-networking','--disable-component-update']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('Missing Chromium')
}
async function smoke(verify,key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const folder=join(home,key),manifest=get(folder,'manifest')
  assert.equal(digest(manifest),key)
  const path=join(folder,manifest.file)
  assert.equal(sha(readFileSync(path)),manifest.html)
  const browser=await launch(),external=[],errors=[]
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1380,height:960}})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.on('request',r=>{if(!/^(?:blob|data|file):/.test(r.url()))external.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(120000)
    await page.goto(pathToFileURL(path).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    await page.evaluate(()=>{
      const initial=MV.createExpedition({sides:2,race:5,seed:1344888927,mode:'war',size:3,richness:2,
        townLimits:{actions:1,trade:1,build:1,train:1,craft:1,project:1},difficulty:2,length:1,fog:'partial',victory:'leaders'})
      const state=structuredClone(initial)
      while(state.round<30)if(!MV.act(state,{kind:'end'}))throw Error('Invalid pass')
      if(state.side||state.phase!=='playing'||!MV.valid(state))throw Error('Invalid save')
      localStorage.setItem('mistvale:expedition:v1',JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial,state,log:[]}))
      localStorage.setItem('mistvale:mode','expedition')
      localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'zh',superPilot:true,quiet:true,heroMode:'assist'}))
    })
    await page.reload()
    await page.waitForFunction(()=>globalThis.MV?.board?.s?.round===30&&MV.board.scale>0)
    const click=key=>page.locator('[data-do="'+key+'"]:visible').first().click()
    const details=page.locator('details[data-lookout]')
    assert.deepEqual(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313]),[false,false])
    assert.equal(await details.count(),0)
    await click('autoplay')
    await click('largeMap')
    await click('largeModel:1313')
    assert.equal(await page.locator('[data-do="largeModel:1313"]').getAttribute('aria-pressed'),'true')
    await click('auto:all')
    await page.waitForFunction(()=>MV.board.s.phase!=='playing')
    const terminal=await page.evaluate(()=>({phase:MV.board.s.phase,round:MV.board.s.round}))
    console.log(terminal)
    await details.locator('summary').click()
    const text=await details.innerText()
    assert.match(text,/V13\.12/)
    assert.match(text,/第 31 回合/)
    assert.doesNotMatch(text,/缺少数据/)
    assert.match(text,/\d+\.\d%/)
    assert.deepEqual([external,errors],[[],[]])
    const revision=sha(readFileSync(new URL(import.meta.url)))
    const report={key,revision,chromium:browser.version(),terminal,text,offline:true,external,errors}
    save(folder,'ui-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    console.log(text)
  }finally{await browser.close()}
}
if(import.meta.main)await smoke(cli(),process.argv[3])
