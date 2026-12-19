// One in-sample regression in an offline browser, all seats from turn
// one. The signed native reference never crosses the browser boundary.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {trained,source,pack,file,cli,frozen} from './mistvale-evolution-inlet-splice-timing-web.mjs'
import {compare} from './mistvale-evolution-inlet-splice-web-check.mjs'
import {save,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
async function reference(){
  const {root}=await import('./mistvale-evolution-inlet-selfplay-loop.mjs')
  const {read,initial}=await import('./mistvale-evolution-inlet-ladder-source.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const {receipt}=frozen(),replay=get(source,'replay')
  const seat=2
  eq([replay.key,replay.i,replay.seat],[trained,468050,seat])
  let previous=initial()
  for(let j=0;j<50;j++){
    const seal=get(root,'closed-'+j)
    eq([seal.j,seal.chain],[j,previous])
    previous=digest(seal)
  }
  const last=read(50,previous),{m}=last
  eq([last.source,m.i,m.players],[receipt.source,replay.i,4])
  const {q,t}=last.traces[seat].find(({q})=>q.link===replay.link)
  const target=terminal(q.one.data,seat)
  eq([target,target.win,target.hash,q.receipt.repairs,q.one.data.repairs,q.one.observations],
    [replay.result,true,q.receipt.hash,0,[],[]])
  eq({offset:t.offset,k:t.k},replay.choice)
  return {m,seat,q,target}
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:[
      '--disable-component-update','--disable-background-networking','--renderer-process-limit=1']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No local Chromium')
}
// Match input is strictly limited to the referee's initial configuration
// and the physical seat number. No map identifier enters the controller.
export function contest({config,seat}){
  const M=globalThis.MV,{open,play}=globalThis.stanceFixture
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view,tiles=M.mapOf(view()).tiles
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=config.races.map(()=>[])
    const model={...M.v1313Model,memory:{}}
    let controlled=0
    const players=config.races.map((_,k)=>{
      if(k!==seat)return globalThis.MistvaleTiming.opponent(M)
      return ()=>({next(v){
        const turn=M.v1313Turn(v,model)
        if(!turn)throw Error('Unsupported turn')
        const action=turn.next(v)
        for(const t of turn.changes)
          orders[k].push({...structuredClone(t),stage:'command/'+t.stage,offset:trace.length})
        controlled++
        return action
      }})
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      if(v.config.seed||v.side||v.seat!==k)throw Error('Invalid public position')
      trace.push([k,v.round,a])
      if(!(trace.length%500))console.info('generated',trace.length)
    })
    return JSON.stringify({combat,tiles,trace,orders,result,controlled})
  }finally{g.dispose()}
}
export async function check(verify=false){
  const bundle=await pack(verify),{m,seat,q,target}=await reference()
  const {referee}=await import('./mistvale-evolution-inlet-stance-web-check.mjs')
  const script=referee(),browser=await launch()
  try{
    const outside=[],errors=[]
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.setDefaultTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',event=>{if(/^generated \d+$/.test(event.text()))console.log(event.text())})
    await page.goto(pathToFileURL(join(bundle.folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-timing-model"]').getAttribute('content'),bundle.manifest.student)
    const installed=await page.evaluate(()=>[navigator.onLine,MV.v1312Model.version,MV.v1313Model.version,
      MV.v1313Model.weights.campaign])
    eq(installed,[false,'13.12','Splice timing',bundle.model])
    await page.addScriptTag({content:script})
    const actual=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([outside,errors],[[],[]])
    const report={revision,key:bundle.key,student:bundle.manifest.student,version:browser.version(),
      referee:sha(script),archive:q.link,split:'search',inSample:true,i:m.i,seat,players:m.players,
      opponent:'V13.12',...compare(q.one,actual,seat),perSeat:actual.result.commands,
      target,offline:true,outside,errors}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(JSON.stringify(await check(cli())))
