// Replay the same table in the native engine and in the offline page.
// Only the map config and the controlled seat are sent to the page.
// All proposed commands and observed outcomes stay in the Node verifier.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {pack,file,through} from './mistvale-evolution-inlet-lance-osprey-web.mjs'
import {driver} from './mistvale-evolution-inlet-lance-osprey-live.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original} from './mistvale-evolution-inlet-watchtower-web.mjs'

const eq=assert.deepEqual,proof=sha(readFileSync(new URL(import.meta.url)))
const plain=x=>JSON.parse(JSON.stringify(x))
const fixtures=[[50,1,'focus'],[55,1,'evade'],[56,0,'escort']]
const first='command/osprey',second='command/osprey-second'
const relevant=t=>t.stage===first||t.stage===second

async function native({manifest,model}){
  const scan=await import('./mistvale-evolution-inlet-lance-osprey-scan.mjs')
  const {source,control}=await import('./mistvale-evolution-inlet-lance-control.mjs')
  const {runtime,game,audit,divergence}=await import('./mistvale-evolution-inlet-ladder-arena-game.mjs')
  eq(get(scan.root,'plan'),scan.plan)
  eq([scan.plan.split,scan.plan.from,scan.plan.up],['search',through,manifest.training.protocol])
  const matches=[],rt=runtime()
  try{
    let chain=digest(scan.plan)
    for(let j=through;j<=fixtures.at(-1)[0];j++){
      assert.ok(scan.sealed(j),'Missing sealed SEARCH trigger record '+j)
      const t=get(scan.root,'closed-'+j)
      eq([t.j,t.chain,t.group,t.net],[j,chain,through,digest(model.net)])
      chain=digest(t)
      const spec=fixtures.find(([id])=>id===j)
      if(!spec)continue
      const [,seat,kind]=spec,src=source(j),{m}=src,event=t.seats[seat].initiative
      eq([t.stamp,t.seats.length,event?.pick.kind],[src.stamp,m.players,kind])
      const ref=control(src),one=game(rt,m,seat,driver,model)
      const receipt=audit(rt,m,one,seat)
      eq([receipt.repairs,receipt.hash,one.openings],[0,one.data.hash,ref.openings])
      eq(divergence(ref.data,one.data,seat),event.offset)
      const h=one.orders[seat].find(t=>t.stage===first)
      eq([h.offset,h.round,h.kind,h.proposed,h.action],
        [event.offset,event.round,kind,event.proposed,event.pick.action])
      matches.push({j,m,seat,chain,one})
      console.log('native',j,seat,kind,one.data.trace.length)
    }
    eq(matches.length,fixtures.length)
    return matches
  }finally{rt.close()}
}

// The signed game's runtime runs every decision. Only the hot-seat
// referee and untouched Shoal opponents are supplied by the test fixture.
function contest({config,seat}){
  const M=globalThis.MV,{open,play}=globalThis.stanceFixture,g=open(config)
  try{
    const view=g.view,combat=g.s.rng=g.s.rng>>>0,tiles=M.mapOf(view()).tiles
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=config.races.map(()=>[]),openings=config.races.map(()=>null)
    let controlled=0
    const model={...M.v1313Model,memory:{}}
    const players=config.races.map((_,k)=>{
      const notify=t=>orders[k].push({...structuredClone(t),stage:'command/'+t.stage,offset:trace.length})
      const record=t=>{if(t.stage==='routing'&&t.window==='opening')openings[k]=t.arm}
      if(k!==seat)return globalThis.MistvaleShoal.driver(M,notify,record)
      return ()=>({next(v){
        const turn=M.v1313Turn(v,model)
        if(!turn)throw Error('Unsupported position at '+trace.length)
        const a=turn.next(v)
        turn.sentryVote.forEach(record)
        turn.sentryChange.forEach(notify)
        controlled++
        return a
      }})
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      if(v.config.seed||v.seat!==k||v.side!==0)throw Error('Unexpected public view')
      trace.push([k,v.round,a])
    })
    return JSON.stringify({combat,tiles,trace,orders,openings,result,controlled})
  }finally{g.dispose()}
}

export function compare(one,b,seat){
  const {data:d}=one
  eq([b.combat,digest(b.tiles),b.openings],[d.combat,d.terrain,one.openings])
  eq(b.trace.length,d.trace.length,'Different command count')
  const expected=plain(d.trace)
  for(const [j,t] of b.trace.entries())eq(t,expected[j],'Command mismatch at '+j)
  eq(b.result,plain(d.result))
  eq(b.orders.length,one.orders.length)
  assert.ok(b.controlled>0&&b.controlled<=d.result.commands[seat])
  for(const [k,list] of b.orders.entries()){
    const orders=plain(one.orders[k])
    eq(list.length,orders.length,'Unexpected notification count on seat '+k)
    for(const [i,t] of list.entries())eq(t,orders[i],'Notification mismatch on seat '+k+' at '+i)
    if(k!==seat)assert.ok(!list.some(relevant),'Another seat was changed')
  }
  const events=b.orders[seat].filter(relevant),changes=events.filter(t=>t.stage===first)
  assert.ok(changes.length>0&&changes.length<=3)
  for(const [i,e] of events.entries()){
    eq(e.arm,'initiative')
    eq(b.trace[e.offset],[seat,e.round,e.action])
    if(e.stage===second){
      const prev=events[i-1]
      assert.ok(prev?.stage===first&&prev.kind==='focus'&&prev.offset+1===e.offset)
      eq([e.action.kind,e.action.target,e.round],['attack',prev.action.target,prev.round])
      assert.ok(e.action.id!==prev.action.id&&prev.pool.includes(e.action.id))
    }
  }
  return {hash:d.hash,commands:b.trace.length,controlled:b.controlled,orders:digest(b.orders),
    result:digest(b.result),win:b.result.winner===seat,openings:b.openings,
    changes:changes.length,second:events.length-changes.length,
    events:events.map(({stage,round,offset,kind,proposed,action})=>({stage,round,offset,
      kind:kind??'second',proposed:proposed??null,action}))}
}

async function launch(){
  const {chromium}=await import('@playwright/test')
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:[
      '--disable-background-networking','--disable-component-update','--renderer-process-limit=1']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No Chromium browser available')
}
export async function check(verify=false){
  const bundle=await pack(verify),{folder,key,manifest}=bundle
  const matches=await native(bundle)
  const {referee}=await import('./mistvale-evolution-inlet-stance-web-check.mjs')
  const base=original(),script=referee(),browser=await launch()
  try{
    const outside=[],errors=[],rows=[]
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const url=pathToFileURL(join(folder,file)).href
    ctx.on('request',r=>{if(r.url()!==url&&!/^(blob|data):/.test(r.url()))outside.push(r.url())})
    const page=await ctx.newPage()
    page.setDefaultTimeout(120000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(url)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version]),[false,'Osprey commander trial'])
    eq(await page.locator('meta[name="mistvale-lance-osprey"]').getAttribute('content'),manifest.model)
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    for(const {j,m,seat,chain,one} of matches){
      const b=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
      const row=compare(one,b,seat)
      rows.push({j,i:m.i,players:m.players,seat,chain,...row})
      console.log('offline',j,seat,row.commands,row.changes,row.second)
    }
    eq([errors,outside],[[],[]])
    const report={key,proof,split:'search',model:manifest.model,fixture:sha(script),opponent:base.m.js,
      version:browser.version(),offline:true,errors,outside,rows}
    const receipt='check-'+digest(report)+'.json'
    save(folder,receipt,JSON.stringify(report,null,2)+'\n',verify)
    return {folder,key,receipt,games:rows.length,commands:rows.reduce((s,t)=>s+t.commands,0),
      controlled:rows.reduce((s,t)=>s+t.controlled,0),second:rows.reduce((s,t)=>s+t.second,0)}
  }finally{await browser.close()}
}
if(import.meta.main)console.log(await check(cli()))
