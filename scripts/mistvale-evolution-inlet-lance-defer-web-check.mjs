// Use only closed SEARCH games to judge the independently running page.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {pack,file} from './mistvale-evolution-inlet-lance-defer-web.mjs'
import {sample as volleySample} from './mistvale-evolution-inlet-lance-web-check.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-panel.mjs'
import {root as windowRoot} from './mistvale-evolution-inlet-lance-window.mjs'
import {root,revision} from './mistvale-evolution-inlet-lance-defer-study.mjs'
import {opportunities} from './mistvale-evolution-inlet-lance-opportunity.mjs'
import {coupled} from './mistvale-evolution-inlet-lance-pincer.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {referee,compare} from './mistvale-evolution-inlet-stance-web-check.mjs'
import {audit,runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'

const eq=assert.deepEqual,proof=sha(readFileSync(new URL(import.meta.url)))
// Two evidence paths: a real defer rerun on a pincer, or the identical
// sealed volley game when no deferral applies. Chromium always plays live.
export function sample(rt,j,seat){
  const parent=windowRoot('volley','leaders'),plan=get(root,'plan'),upstream=get(parent,'plan')
  eq([plan.revision,plan.parent,upstream.split,upstream.rule,upstream.name],
    [revision,digest(upstream),'search','leaders','volley'])
  eq(plan.order,[26,...upstream.order.filter(k=>k!==26)])
  const i=plan.order.indexOf(j),p=upstream.order.indexOf(j)
  assert.ok(i>=0&&p>=0)
  let chain=digest(plan),s
  for(let k=0;k<=i;k++){
    s=get(root,'closed-'+k)
    eq([s.i,s.j,s.chain],[k,plan.order[k],chain])
    chain=digest(s)
  }
  const old=volleySample(j,seat),src=source(j),ref=control(src),{m}=src
  const seal=get(parent,'closed-'+p),d=join(root,'map-'+j),witness=digest(seal)
  eq([s.witness,old.m,seal.rows[seat]],[witness,m,old.row])
  const starts=opportunities(rt,m,ref,coupled),signal=starts[seat]
  const ticket=get(d,'ticket')
  eq(ticket,{i,j,m,chain:s.chain,witness,starts})
  const row=s.rows[seat],deferred=!!signal.event.pincer
  eq([row.seat,row.b,row.volley,row.issued],[seat,old.row.b,old.row.y,deferred])
  eq(signal.offset,old.row.trigger.offset)
  if(!deferred)eq(signal,old.row.trigger)
  const match=deferred?verified(d,digest(ticket),m,seat,'defer'):old
  const {one,link,receipt}=match
  eq([link,terminal(one.data,seat),divergence(ref.data,one.data,seat)],[row.link,row.y,row.off])
  eq(audit(rt,m,one,seat),receipt)
  eq(receipt.repairs,0)
  const events=one.orders[seat].filter(t=>t.stage==='command/lance')
  if(deferred){
    assert.ok(events.every(e=>e.round>signal.round))
    assert.ok(row.off===null||one.data.trace[row.off][1]>signal.round)
  }else eq(events,old.events)
  for(const e of events)eq(one.data.trace[e.offset],[seat,e.round,e.action])
  return {m,seat,one,row,link,events,deferred,signal,volleyLink:old.link}
}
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
    return JSON.stringify({combat,tiles,trace,orders,openings,result,controlled})
  }finally{g.dispose()}
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:['--disable-background-networking']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('Missing Chromium')
}
async function runCase(bundle,browser,rt,base,script,verify,j,seat){
  const {key,manifest,folder}=bundle
  const {one,m,row,link,events,deferred,signal,volleyLink}=sample(rt,j,seat)
  const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
  try{
    const errors=[],outside=[]
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    ctx.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
    const page=await ctx.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version]),[false,'Lance defer'])
    eq(await page.locator('meta[name="mistvale-lance-defer-policy"]').getAttribute('content'),manifest.policy)
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    const test=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([errors,outside],[[],[]])
    const {changes,fires,...stats}=compare(one,test,seat)
    eq(stats.terminal,row.y)
    const shots=events.filter(e=>e.why==='fire')
    const report={key,proof,link,volleyLink,fixture:sha(script),version:browser.version(),i:m.i,seat,
      ...stats,players:m.players,shoal:row.b,volley:row.volley,deferred,decisionRound:signal.round,
      detection:signal.offset,firstChange:row.off,events:events.length,fires:shots.length,
      firstFire:shots[0]?.round??null,offline:true,errors,outside}
    save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await ctx.close()}
}
export async function check(verify=false){
  const bundle=await pack(verify),base=original(),script=referee()
  const browser=await launch(),rt=runtime()
  try{
    const reports=[]
    for(const [j,seat] of [[26,0],[19,2]]){
      const r=await runCase(bundle,browser,rt,base,script,verify,j,seat)
      eq([r.deferred,r.shoal.win,r.volley.win,r.terminal.win],[j===26,j===26,j===19,true])
      reports.push(r)
      if(import.meta.main)console.log(JSON.stringify(r))
    }
    return reports
  }finally{rt.close();await browser.close()}
}
if(import.meta.main)await check(cli())
