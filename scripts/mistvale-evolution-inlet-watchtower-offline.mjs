// Real file:// Chromium with network disabled. Rebuild every test state
// with legal actions. Only the closing order is played, then both pass.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {save,sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {fixture} from './mistvale-evolution-inlet-watchtower-web-check.mjs'
import {pack,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
export function probe(state,M=globalThis.MV,api=globalThis.MistvaleWatchtower){
  const commands=[],events=[],player=api.driver(M,e=>events.push(e))
  const act=a=>{if(!M.act(state,a))throw Error('Illegal game order '+JSON.stringify(a))}
  if(!M.valid(state))throw Error('Invalid starting board')
  for(let i=0;i<8&&state.phase==='playing'&&M.projectLevel(state,0)<3;i++){
    const {round}=state,turn=player(state),action=turn.next(state)
    commands.push({round,action})
    if(action.kind==='economy'&&['project','buy','sell'].includes(action.op))act(action)
    if(state.phase==='playing')act({kind:'end'})
    if(state.phase==='playing')act({kind:'end'})
  }
  return {commands,level:M.projectLevel(state,0),orders:events.filter(e=>e.stage==='watchtower-project').length}
}
async function launch(){
  const {chromium}=await import('@playwright/test')
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({headless:true,channel,args:['--disable-background-networking','--disable-component-update']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('Missing Chromium')
}
export async function check(verify){
  const {manifest,key,folder,js}=pack(true),file=join(folder,manifest.file)
  eq(sha(readFileSync(file)),manifest.html)
  const M=native(),api=sandbox(js)
  api.install(M)
  const {state}=fixture(M)
  const expected=JSON.parse(JSON.stringify(probe(structuredClone(state),M,api)))
  eq(expected.level,3)
  assert.ok(expected.orders>=3)
  const browser=await launch(),external=[],errors=[]
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1380,height:960}})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.on('request',r=>{if(!/^(?:blob|data|file):/.test(r.url()))external.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(60000)
    await page.goto(pathToFileURL(file).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-watchtower-policy"]').getAttribute('content'),manifest.policy)
    eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313]),[false,false])
    const actual=await page.evaluate(probe,state)
    eq(actual,expected)
    eq([external,errors],[[],[]])
    const report={revision,key,chromium:browser.version(),offline:true,external,errors,
      protocol:'Public city fixture. Test only economy closure with other actions passed.',actual}
    save(folder,'chromium-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    console.log(JSON.stringify(report))
  }finally{await browser.close()}
}
if(import.meta.main)await check(cli())
