// A sealed all-Shoal SEARCH trajectory supplies the reference prefix.
// Native and offline versions then make every decision in separate games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {packFrozen,file} from './mistvale-evolution-inlet-lance-delay-web.mjs'
import {delayPlayer} from './mistvale-evolution-inlet-lance-delay-live.mjs'
import {decide} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-panel.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {views} from './mistvale-evolution-inlet-shoal-window.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {referee,compare} from './mistvale-evolution-inlet-stance-web-check.mjs'
import {audit,runtime,game,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'

const eq=assert.deepEqual,proof=sha(readFileSync(new URL(import.meta.url)))
export function sample(rt,j,seat,policy){
  assert.ok(Number.isSafeInteger(j)&&j>=0&&j<96)
  const src=source(j),{m}=src,ref=control(src)
  eq(audit(rt,m,ref).repairs,0)
  assert.ok(m.seats.includes(seat)&&m.config.townLimits?.actions)
  const c=scene(m.config,seat),incumbent=ref.openings[seat]
  const before=first(rt.M,rt.mask,m,ref.data).get(seat)
  const later=views(rt.M,rt.mask,m,ref.data,[seat],[5]).get(seat+'/5')
  const input={c,x:before.x,incumbent,now:later.x},arm=decide(policy,input)
  assert.notEqual(arm,incumbent,'Expected an actual switch')
  const decisions=[]
  const adapter=(_build,p)=>(M,ctx,base,record)=>delayPlayer(M,ctx,base,e=>{
    if(e.stage==='routing'&&e.window==='delay')decisions.push(e)
    record(e)
  },rt.weights,p)
  const one=game(rt,m,seat,adapter,policy)
  eq(audit(rt,m,one,seat).repairs,0)
  eq(one.openings,ref.openings)
  eq(decisions,[{stage:'routing',window:'delay',round:5,arm,...input}])
  const off=divergence(ref.data,one.data,seat)
  assert.ok(off!==null&&off>=later.offset,'Expected a command change from R5 onwards')
  eq(digest(one.data.trace.slice(0,later.offset)),later.prefix)
  return {m,seat,one,stamp:src.stamp,decision:decisions[0],offset:later.offset,
    firstChange:off,previous:ref.data.trace[off][2],shoal:terminal(ref.data,seat)}
}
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
export async function check(verify=false,j=30,seat=1,last=9){
  const {key,manifest,folder,model}=await packFrozen(verify,last),base=original(),script=referee()
  const rt=runtime()
  let q
  try{q=sample(rt,j,seat,model)}finally{rt.close()}
  const {one,m,decision,offset,stamp,previous,shoal,firstChange}=q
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
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version]),[false,'Lance recruitment delay'])
    eq(await page.locator('meta[name="mistvale-lance-delay"]').getAttribute('content'),manifest.model)
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    const test=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([errors,outside],[[],[]])
    eq(test.decisions,[{seat,offset,event:JSON.parse(JSON.stringify(decision))}])
    const {changes,fires,...stats}=compare(one,test,seat)
    const {x,now,incumbent,arm}=decision
    const report={key,proof,stamp,fixture:sha(script),version:browser.version(),i:m.i,seat,
      ...stats,shoal,incumbent,arm,round:decision.round,offset,firstChange,
      changedRound:test.trace[firstChange][1],previous,action:test.trace[firstChange][2],
      fields:[Object.keys(x).length,Object.keys(now).length],decision:digest(decision),
      offline:true,errors,outside}
    save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(await check(cli(),...process.argv.slice(3).map(Number)))
