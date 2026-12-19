// In-sample regression only. The page receives the referee, initial board
// configuration and seat. All native commands stay on this side of the check.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {pack,file,cli,spec} from './mistvale-evolution-inlet-scout-hunt-web.mjs'
import {contest} from './mistvale-evolution-inlet-splice-timing-web-check.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {home,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const source='e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659'
async function reference(){
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const root=join(home,'scout-relay',source),plan=get(root,'plan'),seal=get(root,'closed-0')
  const page=join(root,'page-0'),ticket=get(page,'ticket'),rows=get(page,'rows')
  eq([plan.revision,plan.split,plan.variants[22],seal.begin,seal.end],[source,'search',spec,0,72])
  const chain=digest(seal)
  eq([seal.chain,seal.key,seal.rows,ticket.chain,ticket.prev,ticket.begin,ticket.end],
    [digest(plan),digest(ticket),digest(rows),digest(plan),seal.prev,0,72])
  const seat=1,j=67,job=ticket.jobs.find(t=>t.j===j&&t.seat===seat),{m}=job
  const dir=join(page,'map-'+j),row=rows.find(t=>t.i===m.i&&t.seat===seat)
  const index=job.order.findIndex(v=>v.name===spec.name),trial=get(dir,'trial-'+seat+'-'+index)
  eq([m.i,m.players,m.config.fog,job.order[index],job.b.win,row.first],[468067,3,'all',spec,false,index])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  eq([trial,trial.name,trial.key,trial.i,trial.seat],[row.games[index],spec.name,seal.key,m.i,seat])
  assert.ok(row.games.slice(0,index).every(t=>!t.y.win))
  const q=verified(dir,seal.key,m,seat,spec.name)
  const {data,orders,observations}=q.one,target=terminal(data,seat)
  eq([q.link,q.receipt.repairs,data.repairs,observations,target,target.hash,target.win],
    [trial.link,0,[],[],trial.y,q.receipt.hash,true])
  eq([orders[seat].length,orders[seat].filter(e=>e.why==='strike'),traceHash(data.trace)],
    [trial.commands,trial.shots,target.hash])
  return {m,seat,q,target,chain}
}

export function matchScript(){
  // The same referee harness drives an independent V13.12 for each opponent.
  const code=contest.toString()
  eq(code.split('globalThis.MistvaleTiming.opponent').length,2)
  return 'globalThis.huntMatch='+code.replace('globalThis.MistvaleTiming.opponent','globalThis.MistvaleScoutHunt.opponent')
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
  for(const {stage,team,focus,why,round,offset,action} of changes){
    eq([stage,actual.trace[offset]],['command/hunt',[seat,round,action]])
    assert.ok(team.length<=3&&new Set(team).size===team.length)
    assert.ok(round>=spec.start&&round<=13)
    byRound[round]=(byRound[round]??0)+1
    if(why==='strike'){
      eq(action.kind,'attack')
      attacks.push({round,offset,action,team,focus})
    }
  }
  assert.ok(new Set(attacks.map(t=>t.focus)).size>=2)
  assert.ok(new Set(attacks.map(t=>t.team.join(','))).size>=2)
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
    eq(await page.locator('meta[name="mistvale-scout-hunt-policy"]').getAttribute('content'),bundle.manifest.policy)
    const installed=await page.evaluate(()=>[navigator.onLine,MV.v1312Model.version,MV.v1313Model.version,
      MV.v1313Model.weights.campaign])
    eq(installed,[false,'13.12','Scout hunt',spec])
    await page.addScriptTag({content:script})
    const actual=JSON.parse(await page.evaluate(opts=>globalThis.huntMatch(opts),{config:m.config,seat}))
    eq([outside,errors],[[],[]])
    const report={revision,key:bundle.key,policy:bundle.manifest.policy,version:browser.version(),
      referee:sha(script),source,chain,archive:q.link,split:'search',inSample:true,i:m.i,seat,players:m.players,
      spec,opponent:'V13.12',...compare(q.one,actual,seat),target,offline:true,outside,errors}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(JSON.stringify(await check(cli())))
