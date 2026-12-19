// Run one full duel and two opening probes from the start. Both engines
// receive independent controllers. The Chromium fixture has no native trace.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {pack,file,cli} from './mistvale-evolution-inlet-scout-selector-web.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

const revision=sha(readFileSync(new URL(import.meta.url)))
const eq=assert.deepEqual
const plain=x=>JSON.parse(JSON.stringify(x))
export function contest(M,{open,play},make,{config,seat,partial}){
  const g=open(config)
  try{
    const view=g.view,combat=g.s.rng=g.s.rng>>>0,tiles=M.mapOf(view()).tiles
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=[],observations=[]
    const notify=t=>orders.push({...structuredClone(t),stage:'command/'+t.stage,offset:trace.length})
    const record=t=>observations.push({value:structuredClone(t),offset:trace.length})
    const players=config.races.map((_,k)=>make(M,k===seat,notify,record))
    const stop=Symbol(),act=g.act
    if(partial)g.act=a=>{
      const events=act(a)
      if(orders.length)throw stop
      return events
    }
    let result=null
    try{
      result=play(g,players,undefined,(v,k,a)=>{
        if(v.config.seed||v.side||v.seat!==k)throw Error('Invalid observer')
        trace.push([k,v.round,a])
      })
    }catch(e){if(e!==stop)throw e}
    if(partial&&(!orders.length||result))throw Error('Missing first intervention')
    return {combat,tiles,trace,orders,observations,result}
  }finally{g.dispose()}
}
export function pageDriver(M,controlled,notify,record){
  if(!controlled)return globalThis.MistvaleScoutSelector.opponent(M)
  const model={...M.v1313Model,memory:{}}
  let recorded=0
  return ()=>({next(v){
    const turn=M.v1313Turn(v,model)
    if(!turn)throw Error('Unsupported turn')
    while(recorded<turn.votes.length)record(turn.votes[recorded++])
    const a=turn.next(v)
    turn.changes.forEach(notify)
    return a
  }})
}
async function nativeGame(options,policy){
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
  const {protectedView}=await import('./mistvale-evolution-inlet-sight.mjs')
  const {checked}=await import('./mistvale-evolution-beacon-orders.mjs')
  const {controller}=await import('./mistvale-evolution-inlet-scout-live.mjs')
  const fixture=await import('./mistvale-v138-ffa.mjs')
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const make=(M,controlled,notify,record)=>{
      const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
      if(!controlled)return mask.wrap(base)
      const ctx={fallback:base,notify},start=controller(policy)(M,ctx,base,record)
      return mask.wrap(checked(M,ctx,start,()=>assert.fail('Invalid order')))
    }
    return plain(contest(M,fixture,make,options))
  }finally{mask.close();undo()}
}
export function compare(expected,actual,seat){
  eq(actual.combat,expected.combat)
  eq(actual.tiles,expected.tiles)
  eq(actual.trace.length,expected.trace.length)
  for(const [i,a] of expected.trace.entries())eq(actual.trace[i],a,'Command mismatch '+i)
  eq(actual.orders,expected.orders)
  eq(actual.observations,expected.observations)
  eq(actual.result,expected.result)
  for(const e of actual.orders)eq(actual.trace[e.offset],[seat,e.round,e.action])
  const votes=actual.observations.map(({offset,value:{round,k,s}})=>{
    eq(actual.trace[offset].slice(0,2),[seat,round])
    return {offset,round,k,quotes:Object.keys(s?.quotes??{})}
  })
  const hash=sha(actual.trace.map(a=>JSON.stringify(a)+'\n').join(''))
  return {hash,total:actual.trace.length,commands:actual.trace.filter(a=>a[0]===seat).length,
    changes:actual.orders.length,orders:digest(actual.orders),votes,observations:digest(actual.observations),
    result:actual.result?digest(actual.result):null}
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:[
      '--disable-component-update','--disable-background-networking','--renderer-process-limit=1']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No Chromium browser')
}
export async function check(verify=false){
  const bundle=await pack(verify)
  const {root}=await import('./mistvale-evolution-inlet-scout-fit.mjs')
  const {planFor,result}=await import('./mistvale-evolution-inlet-scout-learn.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const {referee}=await import('./mistvale-evolution-inlet-stance-web-check.mjs')
  const script=referee()+'\n;globalThis.scoutContest='+contest.toString()+
    '\n;globalThis.scoutDriver='+pageDriver.toString()
  console.log('frozen',bundle.key,bundle.receipt.expert)
  const browser=await launch(),cases=[]
  try{
    for(const [j,partial] of [[54,false],[4,true],[11,true]]){
      const seat=0,dir=join(root,'map-'+j),ticket=get(dir,'ticket'),{m}=ticket,rows=get(dir,'rows')
      assert.ok(ticket.k<=bundle.receipt.last&&m.config.seed>0&&m.config.seed<0x80000000)
      const seal=get(root,'closed-'+ticket.k)
      eq([seal.j,seal.key,seal.rows],[j,digest(ticket),digest(rows)])
      const options={config:m.config,seat,partial},policy=bundle.policies[m.players]
      const expected=await nativeGame(options,policy)
      eq(digest(expected.tiles),m.terrain)
      const row=rows[seat]
      const pick=planFor({policy,index:[],rankFirst:false},m.players,row,row.b.win)
      const ballots=expected.observations.map(t=>[t.value.round,t.value.k])
      eq(ballots,partial?[[4,pick.selected]]:[[4,'wait'],[5,pick.selected]])
      for(const {value} of expected.observations)
        eq([value.v,value.s],[row.v,value.round===4?row.opening:row.late])
      if(partial)eq(expected.orders[0],row.arms[pick.selected].first)
      const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
      try{
        const outside=[],errors=[]
        await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
        const page=await ctx.newPage()
        page.setDefaultTimeout(120000)
        page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
        page.on('pageerror',e=>errors.push(e.message))
        await page.goto(pathToFileURL(join(bundle.folder,file)).href)
        await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
        eq(await page.locator('meta[name="mistvale-scout-selector-policy"]').getAttribute('content'),bundle.manifest.policy)
        eq(await page.evaluate(()=>[navigator.onLine,MV.v1312Model.version,MV.v1313Model.version,
          MV.v1313Model.weights.campaign]),[false,'13.12','Scout selector',bundle.model])
        await page.addScriptTag({content:script})
        const actual=JSON.parse(await page.evaluate(opts=>JSON.stringify(globalThis.scoutContest(
          globalThis.MV,globalThis.stanceFixture,globalThis.scoutDriver,opts)),options))
        eq([outside,errors],[[],[]])
        const proof=compare(expected,actual,seat)
        const target=partial?null:terminal({...actual,hash:proof.hash},seat)
        if(!partial)eq(target,result(row,pick.selected))
        const entry={i:m.i,seat,players:m.players,partial,ticket:seal.key,...proof,target,outside,errors}
        console.log('matched',JSON.stringify(entry))
        cases.push(entry)
      }finally{await ctx.close()}
    }
    const report={revision,key:bundle.key,referee:sha(script),version:browser.version(),split:'search',
      inSample:true,opponent:'V13.12',offline:true,cases}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)await check(cli())
