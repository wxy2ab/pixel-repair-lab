// Compare the offline complete trace to the sealed native SEARCH game
// already played with the selected move, including the SHOAL opponents.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {packFrozen,file} from './mistvale-evolution-inlet-lance-starling-web.mjs'
import {source} from './mistvale-evolution-inlet-lance-control.mjs'
import {read} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {route} from './mistvale-evolution-inlet-lance-starling-pairs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {root} from './mistvale-evolution-inlet-lance-starling-paired.mjs'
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
  const probe=get(root,'probe')
  eq(digest(probe),get(root,'summary').probe)
  const selected=probe.filter(t=>t.picks.keep!==t.picks.paid_agree)
  eq(selected.length,6)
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
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version]),[false,'Starling paired recruitment'])
    eq(await page.locator('meta[name="mistvale-lance-starling"]').getAttribute('content'),manifest.model)
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    const rows=[]
    for(const {idx,j,seat,picks,stamp} of selected){
      const {m}=source(j),r=read(idx),{view,results}=r,arm=route(model,view)
      eq([j,seat,stamp,m.terrain,arm],[r.j,r.seat,r.stamp,r.terrain,picks.paid_agree])
      const b=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
      const a=b.decisions[0]?.event
      eq([b.decisions.length,b.decisions[0]?.seat,a?.arm,a?.round,a?.incumbent],[1,seat,arm,5,picks.keep])
      eq(digest(b.tiles),m.terrain)
      const hash=traceHash(b.trace),y=terminal({...b,hash},seat)
      eq(y,results[arm])
      assert.ok(b.controlled>0)
      rows.push({j,seat,stamp,arm,hash,actions:y.actions,win:y.win,changed:hash!==results[picks.keep].hash})
      console.log(j,seat,arm,y.actions)
    }
    eq([errors,outside],[[],[]])
    const report={key,proof,fixture:sha(script),version:browser.version(),offline:true,errors,outside,rows}
    save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return {folder,key,games:rows.length,commands:rows.reduce((s,t)=>s+t.actions,0)}
  }finally{await browser.close()}
}
if(import.meta.main)console.log(await check(cli()))
