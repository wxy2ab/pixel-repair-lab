// Compare the offline complete trace to the sealed native SEARCH game
// already played with the selected move, including the SHOAL opponents.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {packFrozen,file} from './mistvale-evolution-inlet-lance-kestrel-web.mjs'
import {source} from './mistvale-evolution-inlet-lance-control.mjs'
import {read} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {opening,prepare,close} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {root} from './mistvale-evolution-inlet-lance-kestrel-relay.mjs'
import {cli,sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {referee} from './mistvale-evolution-inlet-stance-web-check.mjs'
const eq=assert.deepEqual,proof=sha(readFileSync(new URL(import.meta.url)))
function contest({config,seat}){
  const M=globalThis.MV,{open,play}=globalThis.stanceFixture,g=open(config)
  try{
    const view=g.view,combat=g.s.rng=g.s.rng>>>0,tiles=M.mapOf(view()).tiles
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const decisions=[],trace=[],orders=config.races.map(()=>[]),openings=config.races.map(()=>null)
    let controlled=0
    const model={...M.v1313Model,memory:{}}
    const players=config.races.map((_,k)=>{
      const notify=t=>orders[k].push({...structuredClone(t),stage:'command/'+t.stage,offset:trace.length})
      const record=t=>{
        if(t.stage!=='routing')return
        if(t.window==='opening')openings[k]=t.arm
        if(t.window==='delay')decisions.push({seat:k,offset:trace.length,event:t})
      }
      if(k!==seat)return globalThis.MistvaleShoal.driver(M,notify,record)
      return ()=>({next(v){
        const turn=M.v1313Turn(v,model),a=turn.next(v)
        turn.sentryVote.forEach(record)
        turn.sentryChange.forEach(notify)
        controlled++
        return a
      }})
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      if(v.config.seed||v.seat!==k||v.side!==0)throw Error('Invalid view')
      trace.push([k,v.round,a])
    })
    return JSON.stringify({combat,tiles,trace,orders,openings,result,controlled,decisions})
  }finally{g.dispose()}
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:['--disable-background-networking']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('Missing Chromium')
}
export async function check(verify=false){
  const {key,manifest,folder,model}=await packFrozen(verify,10),base=original(),script=referee()
  const probe=get(root,'transfer')
  eq(digest(probe),get(root,'through-10').transfer)
  // Exercise every real R5 switch and one example per distinct R1 plan.
  const selected=new Set(probe.cases.filter(t=>t.first!==t.arm))
  for(const key of ['foundry','caravan','line','guild','base'])
    selected.add(probe.cases.find(t=>t.first===key&&key!==t.previous))
  const eligible=[]
  for(const {idx,j,seat,stamp,arm,first} of probe.cases){
    const r=read(idx),v=r.view,k=model.active[v.c.n]
    const a=opening(model,v,prepare(model.map,v),k)
    eq([j,seat,stamp,first,arm],[r.j,r.seat,r.stamp,a,close(model,v,a,k)])
    eligible.push({idx,v,first,arm})
  }
  const browser=await launch()
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    const errors=[],outside=[]
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    ctx.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
    const page=await ctx.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version]),[false,'Kestrel opening and recruitment'])
    eq(await page.locator('meta[name="mistvale-lance-kestrel"]').getAttribute('content'),manifest.model)
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    const rows=[]
    for(const {idx,j,seat,previous,first,arm,stamp} of selected){
      const {m}=source(j),r=read(idx),{results}=r
      eq(m.terrain,r.terrain)
      const b=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
      eq(b.openings[seat],first)
      const a=b.decisions[0]?.event
      if(a)eq([b.decisions.length,b.decisions[0].seat,a.arm,a.round,a.prior],[1,seat,arm,5,first])
      else eq(arm,first)
      eq(digest(b.tiles),m.terrain)
      const hash=traceHash(b.trace),y=terminal({...b,hash},seat)
      eq(y,results[arm])
      assert.ok(b.controlled>0)
      rows.push({j,seat,stamp,first,arm,hash,actions:y.actions,win:y.win,changed:hash!==results[previous].hash})
      console.log(j,seat,arm,y.actions)
    }
    eq([errors,outside],[[],[]])
    const report={key,proof,fixture:sha(script),version:browser.version(),offline:true,checked:eligible.length,errors,outside,rows}
    save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return {folder,key,games:rows.length,commands:rows.reduce((s,t)=>s+t.actions,0)}
  }finally{await browser.close()}
}
if(import.meta.main)console.log(await check(cli()))
