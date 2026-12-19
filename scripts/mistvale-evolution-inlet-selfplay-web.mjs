// Export only live, outcome-blind weights. Offline lab heads and the
// privileged choice of a future intervention point never enter the page.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {join} from 'node:path'
import {mkdirSync,readFileSync} from 'node:fs'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {save,sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {root} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {live} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {checkpoint} from './mistvale-evolution-inlet-selfplay-watch.mjs'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
function once(s,a,b){
  eq(s.split(a).length,2)
  return s.replace(a,()=>b)
}
export async function pack(verify,j){
  const n=checkpoint(root).closed
  assert.ok(Number.isInteger(j)&&j>=0&&j<n)
  const dir=join(root,'map-'+j),model=get(dir,'model'),ticket=get(dir,'ticket'),seal=get(root,'closed-'+j)
  eq([seal.model,seal.ticket],[digest(model),digest(ticket)])
  const {margin,live:w}=model
  assert.ok(w?.length===33&&w.every(Number.isFinite))
  const small={margin,live:w}
  const {outputFiles}=await build({stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:
    "import {player,live} from './mistvale-evolution-inlet-selfplay-policy.mjs';"+
    'const model='+JSON.stringify(small)+';'+
    'export const choose=(c,e)=>live(model,c,e);'+
    'export const start=(M,d,f,p)=>player((m,ctx,base)=>base,model)(M,d,f,p)'},
    bundle:true,platform:'browser',write:false,globalName:'strikePolicy',format:'iife',minify:true,target:'es2022'})
  const code=outputFiles[0].text
  assert.doesNotMatch(code,/node:|<\/script|process\.|\b(?:require|fetch|XMLHttpRequest|WebSocket|winner|outAt|rescue|refine|archive)\b/)
  const base=original()
  let js=once(base.kernel,'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);','let g=strikePolicy.start(t,d,f,p);')
  js=once(js,'Inlet Shoal trial','Self-play strike trial')
  js=once(js,'globalThis.MistvaleShoal=',code+'\nglobalThis.MistvaleStudent=')
  js=once(js,'decide:v=>{const c=shoalDeploy.observe(v);return c?shoalDeploy.pick(shoalWeights,c):"base"}',
    'decide:()=>"base",choose:strikePolicy.choose')
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleStudent.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('自训练 · 攻击选择','Self-play strike trial')")
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  const file='Mistvale-Selfplay.html',manifest={revision,j,source:seal.model,policy:digest(small),js:sha(js),html:sha(html),file,
    base:'V13.12',promotion:false,training:'SEARCH only',liveBytes:Buffer.byteLength(code)}
  const key=digest(manifest),folder=join(home,'../inlet-selfplay-web',key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'manifest.json':JSON.stringify(manifest,null,2)+'\n','policy.js':code}))
    save(folder,name,body,verify)
  const data=get(dir,'rows').flatMap(t=>t.events.map(event=>({c:ticket.m.config,event})))
  const api=sandbox(js,'MistvaleStudent'),expected=data.map(({c,event})=>live(small,c,event))
  eq(data.map(({c,event})=>api.choose(c,event)),expected)
  return {folder,key,file,data,expected}
}
export async function check(verify,j){
  const {folder,key,file,data,expected}=await pack(verify,j)
  const {chromium}=await import('@playwright/test')
  let browser
  for(const channel of [undefined,'chrome','msedge']){
    try{
      browser=await chromium.launch({headless:true,channel,args:['--disable-background-networking','--disable-component-update']})
      break
    }catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  if(!browser)throw Error('Missing Chromium')
  const external=[],errors=[]
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.on('request',r=>{if(!/^(?:blob|data|file):/.test(r.url()))external.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(60000)
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    const actual=await page.evaluate(data=>{
      const M=globalThis.MV,api=globalThis.MistvaleStudent
      const v=M.createExpedition({sides:2,race:3,seed:925914701,mode:'city',size:3,richness:3,
        project:'trade',buildings:2,difficulty:2,length:1,fog:'all',victory:'leaders'})
      const a=api.driver(M)(v).next(v)
      return {online:navigator.onLine,default:M.qTrial===1313,legal:!!M.act(v,a),decisions:data.map(({c,event})=>api.choose(c,event))}
    },data)
    eq(actual,{online:false,default:false,legal:true,decisions:expected})
    eq([external,errors],[[],[]])
    const report={key,chromium:browser.version(),choices:expected.length,offline:true,external,errors,actual}
    save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    console.log(folder,JSON.stringify(report))
  }finally{await browser.close()}
}
if(import.meta.main)await check(cli(),Number(process.argv[3]))
