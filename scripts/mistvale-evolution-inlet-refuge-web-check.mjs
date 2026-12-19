// In-sample regression only. The page receives the referee, initial board
// configuration and seat. All native commands stay on this side of the check.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {pack,file,cli} from './mistvale-evolution-inlet-refuge-web.mjs'
import {contest} from './mistvale-evolution-inlet-splice-timing-web-check.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {home,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const source='ac45e96d0cb703e371005ca702f2e08a2fdf9cadd9695a3bd3df4b93d69a88ea'
async function reference(){
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const j=4,seat=0,root=join(home,'refuge-all',source),plan=get(root,'plan')
  eq([plan.revision,plan.split],[source,'search'])
  let chain=digest(plan),seal
  for(let n=0;n<=j;n++){
    seal=get(root,'closed-'+n)
    eq([seal.j,seal.chain],[n,chain])
    chain=digest(seal)
  }
  const dir=join(root,'map-'+j),ticket=get(dir,'ticket'),rows=get(dir,'rows'),{m}=ticket
  eq([digest(ticket),digest(rows),ticket.j,ticket.chain,ticket.base],
    [seal.link,seal.rows,j,seal.chain,seal.source])
  const row=rows[seat],arm=row.arms.marksman
  eq([m.i,m.players,row.i,row.seat,row.b.win],[468004,3,m.i,seat,false])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  const q=verified(dir,seal.link,m,seat,'marksman')
  const {data,orders,observations}=q.one,target=terminal(data,seat)
  eq([q.link,q.receipt.repairs,data.repairs,observations,target,target.hash,target.win],
    [arm.link,0,[],[],arm.y,q.receipt.hash,true])
  eq([orders[seat].length,orders[seat][0],traceHash(data.trace)],[arm.count,arm.first,target.hash])
  return {m,seat,q,target,chain}
}

export function matchScript(){
  // The same referee harness drives an independent V13.12 for each opponent.
  const code=contest.toString()
  eq(code.split('globalThis.MistvaleTiming.opponent').length,2)
  return 'globalThis.refugeMatch='+code.replace('globalThis.MistvaleTiming.opponent','globalThis.MistvaleRefuge.opponent')
}
export function compare(one,actual,seat){
  const {data}=one
  eq([actual.combat,digest(actual.tiles)],[data.combat,data.terrain])
  eq(actual.trace.length,data.trace.length)
  for(const [i,a] of data.trace.entries())eq(actual.trace[i],a,'Command mismatch at '+i)
  eq(traceHash(actual.trace),data.hash)
  eq(actual.orders,one.orders)
  eq(actual.result,data.result)
  eq(actual.controlled,data.result.commands[seat])
  const changes=actual.orders[seat],attacks=[],byRound={}
  assert.ok(changes.length>0)
  for(const [k,events] of actual.orders.entries())if(k!==seat)eq(events,[])
  for(const {stage,style,why,round,offset,action} of changes){
    eq([stage,style,actual.trace[offset]],['command/column','marksman',[seat,round,action]])
    assert.ok(round>=4&&round<=6)
    byRound[round]=(byRound[round]??0)+1
    if(why==='strike'){
      eq(action.kind,'attack')
      attacks.push({round,offset,action})
    }
  }
  assert.ok(attacks.length)
  return {total:actual.trace.length,commands:actual.controlled,perSeat:actual.result.commands,
    hash:data.hash,orders:digest(actual.orders),changes:changes.length,byRound,attacks,result:digest(actual.result)}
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
  const bundle=await pack(verify),{m,seat,q,target,chain}=await reference()
  const {referee}=await import('./mistvale-evolution-inlet-stance-web-check.mjs')
  const script=referee()+'\n;'+matchScript(),browser=await launch()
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
    eq(await page.locator('meta[name="mistvale-refuge-policy"]').getAttribute('content'),bundle.manifest.policy)
    const installed=await page.evaluate(()=>[navigator.onLine,MV.v1312Model.version,MV.v1313Model.version,
      MV.v1313Model.weights.campaign])
    eq(installed,[false,'13.12','Refuge marksman',{style:'marksman'}])
    await page.addScriptTag({content:script})
    const actual=JSON.parse(await page.evaluate(opts=>globalThis.refugeMatch(opts),{config:m.config,seat}))
    eq([outside,errors],[[],[]])
    const report={revision,key:bundle.key,policy:bundle.manifest.policy,version:browser.version(),
      referee:sha(script),source,chain,archive:q.link,split:'search',inSample:true,i:m.i,seat,players:m.players,
      style:'marksman',opponent:'V13.12',...compare(q.one,actual,seat),target,offline:true,outside,errors}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(JSON.stringify(await check(cli())))
