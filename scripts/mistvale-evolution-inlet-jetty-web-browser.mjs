import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {save,sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {file,pack} from './mistvale-evolution-inlet-jetty-web.mjs'
import {route} from './mistvale-evolution-inlet-jetty-duel.mjs'
const verify=cli()
const {manifest,key,folder}=await pack(true)
const {chromium}=await import('@playwright/test')
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const configs=[
  {sides:2,race:5,seed:1344888927,mode:'war',size:3,richness:2,townLimits:{actions:1,trade:1,build:1,train:1,craft:1,project:1}},
  {sides:3,race:2,seed:481157862,mode:'war',size:4,richness:2},
  {sides:4,race:3,seed:925914701,mode:'city',size:3,richness:3,project:'trade',buildings:2}
].map(c=>({...c,difficulty:2,length:1,fog:'partial',victory:'leaders'}))
async function start(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({headless:true,channel,args:['--disable-background-networking','--disable-component-update']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('Missing Chromium')
}
async function exercise(page,config){
  await page.evaluate(config=>{
    const state=MV.createExpedition(config)
    localStorage.setItem('mistvale:expedition:v1',JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial:state,state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'zh',superPilot:true,quiet:true,heroMode:'assist'}))
  },config)
  await page.reload()
  await page.waitForFunction(seed=>globalThis.MV?.board?.s?.config?.seed===seed,config.seed)
  const click=key=>page.locator('[data-do="'+key+'"]:visible').first().click()
  eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313,typeof MistvaleJetty?.driver]),[false,false,'function'])
  await click('autoplay')
  const toggle=page.locator('[data-do="largeMap"]')
  eq(await toggle.getAttribute('aria-checked'),'false')
  await toggle.click()
  const button=page.locator('[data-do="largeModel:1313"]')
  eq((await button.innerText()).trim(),'双人主将诊断版')
  await button.click()
  eq(await button.getAttribute('aria-pressed'),'true')
  const setup=await page.evaluate(()=>{
    const turn=MV.v1313Turn,s=MV.board.s
    globalThis.calls=[]
    MV.v1313Turn=async(...args)=>{
      if(args[1]!==MV.v1313Model)throw Error('Wrong autoplay model')
      const driver=await turn(...args)
      if(!driver)throw Error('Declined autoplay')
      const next=driver.next.bind(driver)
      driver.next=v=>{
        const action=next(v)
        calls.push({round:v.round,action,arm:driver.route,
          routing:driver.sentryVote.filter(e=>e.stage==='routing')})
        return action
      }
      return driver
    }
    return {trial:MV.qTrial,seat:s.seat??null,sides:s.config.sides,round:s.round}
  })
  eq([setup.trial,setup.sides,setup.round],[1313,config.sides,1])
  await click('auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  const calls=await page.evaluate(()=>globalThis.calls)
  const routes=calls.flatMap(c=>c.routing)
  const result={...setup,orders:calls.length,valid:await page.evaluate(()=>MV.valid(MV.board.s)),route:calls[0]?.arm??null,
    first:calls[0]?.action,last:calls.at(-1)?.action.kind,choices:routes.length,
    hash:digest(calls)}
  assert.ok(calls.length>1&&calls.every(c=>c.round===1&&c.action&&c.arm===result.route))
  eq([result.valid,result.last],[true,'end'])
  eq([result.route,result.choices],[route(config),1])
  return result
}

const html=join(folder,file)
eq([digest(manifest),sha(readFileSync(html))],[key,manifest.html])
const browser=await start(),logs=[],errors=[],external=[]
try{
  const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1380,height:960}})
  await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
  const page=await ctx.newPage()
  page.on('request',r=>{if(!/^(?:blob|file|data):/.test(r.url()))external.push(r.url())})
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(60000)
  await page.goto(pathToFileURL(html).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  eq(await page.locator('meta[name="mistvale-jetty-model"]').getAttribute('content'),manifest.hash)
  eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),manifest.hash)
  for(const c of [...configs,{...configs[0],fog:'off'},{...configs[0],victory:'eliminate'}]){
    const r=await exercise(page,c)
    logs.push({...r,victory:c.victory,fog:c.fog})
    console.log(r.sides,r.route,r.orders)
  }
  eq([external,errors],[[],[]])
  const report={revision,key,chromium:browser.version(),offline:true,requests:external.length,errors,logs}
  save(folder,'browser-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
}finally{await browser.close()}
