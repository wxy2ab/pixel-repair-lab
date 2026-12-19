// Compare the offline complete trace to the sealed native SEARCH game
// already played with the selected move, including the SHOAL opponents.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {pack,file} from './mistvale-evolution-inlet-lance-merlin-web.mjs'
import {source} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as school,weights} from './mistvale-evolution-inlet-lance-merlin-school.mjs'
import {root,from,signed} from './mistvale-evolution-inlet-lance-merlin-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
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
        if(t.stage==='merlin')decisions.push({seat:k,offset:trace.length,event:t})
        if(t.stage!=='routing')return
        if(t.window==='opening')openings[k]=t.arm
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
export async function check(verify=false,n=3){
  assert.ok(Number.isInteger(n)&&n>0&&n<=24)
  const net=weights(from),training={through:from,stamp:digest(get(school,'through-'+from)),arm:'follow'}
  const selected=[]
  let chain=digest(get(root,'plan'))
  for(let j=from;j<from+n;j++){
    assert.ok(signed(j),'Pending SEARCH receipt '+j)
    const s=get(root,'closed-'+j),t=get(join(root,'map-'+j),'ticket'),{m,stamp}=source(j)
    eq([s.j,s.key,s.stamp,s.chain,t.chain,t.net,t.seat,t.i],[j,digest(t),stamp,chain,chain,digest(net),s.record.seat,m.i])
    chain=digest(s)
    selected.push({j,m,chain,record:s.record})
  }
  const {folder,key,manifest}=await pack({arm:'follow',net},verify,training),base=original(),script=referee()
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
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version]),[false,'Merlin tactical trial'])
    eq(await page.locator('meta[name="mistvale-lance-merlin"]').getAttribute('content'),manifest.model)
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    const rows=[]
    for(const {j,m,chain,record:r} of selected){
      const {seat}=r
      const b=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
      eq(digest(b.tiles),m.terrain)
      const hash=traceHash(b.trace),y=terminal({...b,hash},seat)
      eq(y,r.results[r.selections.follow])
      assert.ok(b.controlled>0)
      const events=b.orders[seat].filter(t=>t.stage==='command/merlin')
      const commands=xs=>xs.map(t=>[t.round,t.offset,t.proposed,t.action])
      eq(commands(events),commands(r.trials.follow?.events??[]))
      eq(b.decisions.length,events.length)
      rows.push({j,seat,chain,hash,actions:y.actions,win:y.win,changes:events.length})
      console.log(j,seat,y.actions,events.length)
    }
    assert.ok(rows.some(t=>t.changes>0))
    eq([errors,outside],[[],[]])
    const report={key,proof,fixture:sha(script),version:browser.version(),offline:true,checked:rows.length,errors,outside,rows}
    save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return {folder,key,games:rows.length,commands:rows.reduce((s,t)=>s+t.actions,0)}
  }finally{await browser.close()}
}
if(import.meta.main)console.log(await check(cli(),Number(process.argv[3]??3)))
