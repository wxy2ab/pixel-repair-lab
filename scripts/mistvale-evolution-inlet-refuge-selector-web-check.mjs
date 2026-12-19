// Run the same frozen controller twice, once with the native engine and
// once inside an offline page. No arm or archived command enters Chromium.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {pack,file,cli,dispatchSource} from './mistvale-evolution-inlet-refuge-selector-web.mjs'
import {contest} from './mistvale-evolution-inlet-splice-timing-web-check.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
export function fixture(){
  const code=contest.toString()
  eq(code.split('globalThis.MistvaleTiming.opponent').length,2)
  return 'globalThis.selectorMatch='+code.replace('globalThis.MistvaleTiming.opponent','globalThis.MistvaleRefugeSelector.opponent')
}
async function nativeMatch({model,receipt}){
  const {root}=await import('./mistvale-evolution-inlet-refuge-retry.mjs')
  const {select}=await import('./mistvale-evolution-inlet-refuge-retry-learn.mjs')
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
  const {protectedView}=await import('./mistvale-evolution-inlet-sight.mjs')
  const {game}=await import('./mistvale-evolution-estuary-series.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  // Position 53 contributes no rows. Position 54 was assigned its strategy
  // before playing and used exactly the model trained through position 52.
  const gap=get(root,'closed-53'),seal=get(root,'closed-54')
  eq([receipt.last,gap.chain,gap.k,gap.j,gap.key,gap.rows],[52,receipt.chain,53,52,null,digest([])])
  eq([seal.k,seal.j,seal.chain],[54,53,digest(gap)])
  const dir=join(root,'map-'+seal.j),ticket=get(dir,'ticket'),{m}=ticket,seat=0
  eq([digest(ticket),ticket.chain,ticket.k,ticket.j,digest(ticket.model),m.i,m.players],
    [seal.key,seal.chain,seal.k,seal.j,receipt.full,468053,4])
  assert.ok(!receipt.indices.includes(seal.j)&&m.config.seed>0&&m.config.seed<0x80000000)
  const job=ticket.jobs[seat],arm=select(model,job.v)
  eq([job.seat,job.live],[seat,arm])
  assert.notEqual(arm,'base')
  const src=dispatchSource().replaceAll("from './","from '"+new URL('.',import.meta.url).href)
  const {controller}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))
  const M=native(),restore=installKnownForts(M),mask=protectedView(M)
  let one
  try{one=game(M,mask,m,seat,controller(model))}
  finally{mask.close();restore()}
  // The recorded arm is an independent check after native play has ended.
  const rows=get(dir,'rows'),row=rows[seat],trial=row.arms[arm],target=terminal(one.data,seat)
  eq([digest(rows),row.live,trial.y,trial.count,one.data.repairs,one.observations],
    [seal.rows,arm,target,one.orders[seat].length,[],[]])
  assert.ok(trial.count>0)
  return {seat,m,one,target,arm,ticket:seal.key,archive:trial.link}
}

export function compare(one,actual,seat,arm){
  const {data}=one
  eq([actual.combat,digest(actual.tiles)],[data.combat,data.terrain])
  eq(actual.trace.length,data.trace.length)
  const trace=one.data.trace.map(a=>JSON.stringify(a))
  for(const [i,a] of actual.trace.entries())eq(JSON.stringify(a),trace[i],'Command mismatch at '+i)
  const hash=sha(actual.trace.map(a=>JSON.stringify(a)+'\n').join(''))
  eq(hash,data.hash)
  eq(actual.orders,JSON.parse(JSON.stringify(one.orders)))
  eq(actual.result,JSON.parse(JSON.stringify(data.result)))
  eq(actual.controlled,data.result.commands[seat])
  const active=actual.orders[seat],byRound={}
  assert.ok(active.length>0)
  for(const [k,events] of actual.orders.entries())if(k!==seat)eq(events,[])
  for(const e of active){
    const selected=e.stage==='command/column'?e.style:e.stage==='command/refuge'?e.why:
      e.stage==='command/vanguard'?'v'+e.index:null
    eq([selected,actual.trace[e.offset]],[arm,[seat,e.round,e.action]])
    byRound[e.round]=(byRound[e.round]??0)+1
  }
  return {hash,commands:actual.controlled,perSeat:actual.result.commands,total:actual.trace.length,
    events:active.length,byRound,orders:digest(actual.orders),result:digest(actual.result)}
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:[
      '--disable-component-update','--disable-background-networking','--renderer-process-limit=1']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No local Chromium')
}
export async function check(verify=false){
  const bundle=await pack(verify,52)
  console.log('frozen',bundle.key,bundle.receipt.weights)
  const {m,seat,one,arm,target,ticket,archive}=await nativeMatch(bundle)
  console.log('native',m.i,seat,arm,target.hash)
  const {referee}=await import('./mistvale-evolution-inlet-stance-web-check.mjs')
  const script=referee()+'\n;'+fixture(),browser=await launch()
  try{
    const outside=[],errors=[]
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.setDefaultTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(join(bundle.folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-refuge-selector"]').getAttribute('content'),bundle.receipt.weights)
    const installed=await page.evaluate(()=>[navigator.onLine,MV.v1312Model.version,MV.v1313Model.version,
      MV.v1313Model.weights.campaign])
    eq(installed,[false,'13.12','Refuge selector',bundle.model])
    await page.addScriptTag({content:script})
    const actual=JSON.parse(await page.evaluate(opts=>globalThis.selectorMatch(opts),{config:m.config,seat}))
    eq([outside,errors],[[],[]])
    const report={revision,key:bundle.key,weights:bundle.receipt.weights,version:browser.version(),
      referee:sha(script),ticket,archive,split:'search',trainingMap:false,i:m.i,seat,players:m.players,
      fog:m.config.fog,arm,opponent:'V13.12',...compare(one,actual,seat,arm),target,offline:true,outside,errors}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(JSON.stringify(await check(cli())))
