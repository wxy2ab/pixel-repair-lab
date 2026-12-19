// Compare all commands against a sealed SEARCH trace. The page receives
// the arena rules, configuration and seat only. Neither player is given
// the requested intervention or an archived command.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {pack,cli,file} from './mistvale-evolution-inlet-splice-web.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {save,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'

const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const plain=x=>JSON.parse(JSON.stringify(x))
async function scenario(){
  const {root}=await import('./mistvale-evolution-inlet-splice-lab.mjs')
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const seat=0,dir=join(root,'block-0','468004-0'),ticket=get(dir,'ticket'),row=get(dir,'row')
  const {m}=ticket
  eq([get(root,'plan').split,m.i,row.key,row.i,row.seat,ticket.job.seat,ticket.job.plan],
    ['search',468004,digest(ticket),468004,seat,seat,[]])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  const q=verified(dir,row.key,m,seat,'new-1')
  const target=terminal(q.one.data,seat)
  eq([q.receipt.repairs,q.link,target,target.win,target.hash,q.one.data.repairs,q.one.observations],
    [0,row.end.link,row.end.y,true,q.receipt.hash,[],[]])
  return {seat,m,q,target}
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,
      args:['--disable-component-update','--disable-background-networking']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('Chromium unavailable')
}
function contest({config,seat}){
  const M=globalThis.MV,{open,play}=globalThis.stanceFixture
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view,tiles=M.mapOf(view()).tiles
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=config.races.map(()=>[])
    const model={...M.v1313Model,memory:{}}
    let controlled=0
    const players=config.races.map((_,k)=>{
      if(k!==seat)return globalThis.MistvaleSplice.opponent(M)
      return ()=>({next(v){
        const turn=M.v1313Turn(v,model)
        if(!turn)throw Error('Unsupported student turn')
        const a=turn.next(v)
        for(const t of turn.changes){
          orders[k].push({...structuredClone(t),stage:'command/'+t.stage,offset:trace.length})
        }
        controlled++
        return a
      }})
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      if(v.config.seed||v.side||v.seat!==k)throw Error('Invalid observer position')
      trace.push([k,v.round,a])
    })
    return JSON.stringify({combat,tiles,trace,orders,controlled,result})
  }finally{g.dispose()}
}
export function compare(one,actual,seat){
  const {data}=one
  eq([actual.combat,digest(actual.tiles)],[data.combat,data.terrain])
  for(let i=0;i<Math.max(actual.trace.length,data.trace.length);i++)
    eq(actual.trace[i],plain(data.trace[i]??null),'Command mismatch at '+i)
  eq(actual.orders,plain(one.orders))
  eq(actual.result,plain(data.result))
  eq(actual.controlled,data.result.commands[seat])
  eq(actual.orders[seat].length,1)
  const [{stage,round,offset,why,action,event}]=actual.orders[seat]
  eq([stage,actual.trace[offset]],['command/watchtower',[seat,round,action]])
  return {commands:actual.controlled,total:actual.trace.length,hash:data.hash,
    change:{round,offset,why,prior:event.prior,action},orders:digest(actual.orders),result:digest(actual.result)}
}
export async function check(n=2,verify=false){
  const bundle=await pack(n,verify),{m,seat,q,target}=await scenario()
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
    await page.goto(pathToFileURL(join(bundle.folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-splice-model"]').getAttribute('content'),bundle.manifest.student)
    // Opt-in local autoplay uses the same memory after a board replacement.
    // Also exercise the local fog path, absent on the archived arena map.
    const smoke=await page.evaluate(()=>{
      const M=globalThis.MV
      const v=M.createExpedition({sides:2,race:3,seed:925914701,mode:'city',size:3,richness:3,
        project:'trade',buildings:2,difficulty:2,length:1,fog:'all',victory:'leaders'})
      const first=M.v1313Turn(v),a=first.next(v),after=structuredClone(v)
      if(!M.act(after,a))throw Error('Invalid local order')
      M.v1313Carry(v,after)
      const next=M.v1313Turn(after),b=next.next(after)
      if(!M.act(after,b))throw Error('Invalid second local order')
      M.v1313Carry(after)
      return [navigator.onLine,M.v1312Model.version,M.v1313Model.version,!!v.fog,first.next(v)===null]
    })
    eq(smoke,[false,'13.12','Splice student',true,true])
    await page.addScriptTag({content:script})
    const actual=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([outside,errors],[[],[]])
    const report={revision,key:bundle.key,student:bundle.manifest.student,version:browser.version(),
      referee:sha(script),archive:q.link,n,i:m.i,seat,players:m.players,opponent:'V13.12',
      ...compare(q.one,actual,seat),target,offline:true,localFogOrders:2,outside,errors}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main){
  const {verify,n}=cli()
  console.log(JSON.stringify(await check(n,verify)))
}
