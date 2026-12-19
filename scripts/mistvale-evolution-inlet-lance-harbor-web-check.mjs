// A sealed all-Shoal SEARCH trajectory supplies the reference prefix.
// Native and offline versions then make every decision in separate games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {packFrozen,file} from './mistvale-evolution-inlet-lance-harbor-web.mjs'
import {harborPlayer} from './mistvale-evolution-inlet-lance-harbor-live.mjs'
import {projectMap} from './mistvale-evolution-inlet-lance-harbor-shadow.mjs'
import {decide} from './mistvale-evolution-inlet-lance-harbor-effect.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as arena,start} from './mistvale-evolution-inlet-lance-delay-arena.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {views} from './mistvale-evolution-inlet-shoal-window.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {referee,compare} from './mistvale-evolution-inlet-stance-web-check.mjs'
import {audit,runtime,game,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'

const eq=assert.deepEqual,proof=sha(readFileSync(new URL(import.meta.url)))
// Only consult the sealed alternative after the native controller finishes.
// No archive data enters the browser contest or prediction.
function confirm(j,{stamp,m},seat,arm,one){
  if(j<start)return null
  const sealed=get(arena,'closed-'+j),dir=join(arena,'map-'+j)
  const ticket=get(dir,'ticket'),rows=get(dir,'rows'),key=digest(ticket)
  eq([sealed.j,sealed.stamp,sealed.data.key,sealed.data.rows],[j,stamp,key,digest(rows)])
  eq([ticket.j,ticket.m,ticket.stamp],[j,m,stamp])
  const saved=verified(dir,key,m,seat,arm)
  eq([saved.link,saved.receipt.repairs,saved.one.delay.arm],
    [rows.rows[seat].trials.find(t=>t.arm===arm).link,0,arm])
  const {delay,...prior}=saved.one
  eq(digest(one),digest(prior))
  return saved.link
}
export function sample(rt,j,seat,policy){
  const src=source(j),{m}=src,ref=control(src)
  eq(audit(rt,m,ref).repairs,0)
  assert.ok(m.seats.includes(seat)&&m.config.townLimits?.actions)
  const c=scene(m.config,seat),incumbent=ref.openings[seat]
  const before=first(rt.M,rt.mask,m,ref.data).get(seat)
  const later=views(rt.M,rt.mask,m,ref.data,[seat],[5]).get(seat+'/5')
  const reference=projectMap(rt,m,ref.data,[seat]).get(seat)
  eq([reference.offset,reference.prefix],[later.offset,later.prefix])
  const projection=reference.x
  eq(Object.keys(projection).length,104)
  const input={c,x:before.x,incumbent,now:later.x},arm=decide(policy,input,projection)
  assert.notEqual(arm,incumbent,'Expected an actual switch')
  const decisions=[]
  const adapter=(_build,p)=>(M,ctx,base,record)=>harborPlayer(M,ctx,base,e=>{
    if(e.stage==='routing'&&e.window==='delay')decisions.push(e)
    record(e)
  },rt.weights,p)
  const one=game(rt,m,seat,adapter,policy)
  eq(audit(rt,m,one,seat).repairs,0)
  eq(one.openings,ref.openings)
  eq(decisions,[{stage:'routing',window:'delay',round:5,...input,arm,projection}])
  const off=divergence(ref.data,one.data,seat)
  assert.ok(off!==null&&off>=later.offset,'Expected a command change from R5 onwards')
  eq(digest(one.data.trace.slice(0,later.offset)),later.prefix)
  const archived=confirm(j,src,seat,arm,one)
  return {m,seat,one,archived,stamp:src.stamp,decision:decisions[0],offset:later.offset,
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
export async function check(verify=false,j=118,seat=2){
  const {key,manifest,folder,model}=await packFrozen(verify),base=original(),script=referee()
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
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version]),[false,'Lance recruitment preview'])
    eq(await page.locator('meta[name="mistvale-lance-harbor"]').getAttribute('content'),manifest.model)
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    const test=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([errors,outside],[[],[]])
    eq(test.decisions,[{seat,offset,event:JSON.parse(JSON.stringify(decision))}])
    const {changes,fires,...stats}=compare(one,test,seat)
    const {x,now,incumbent,arm,projection}=decision
    const report={key,proof,stamp,archived:q.archived,fixture:sha(script),version:browser.version(),i:m.i,seat,
      ...stats,shoal,incumbent,arm,round:decision.round,offset,firstChange,
      changedRound:test.trace[firstChange][1],previous,action:test.trace[firstChange][2],
      fields:[Object.keys(x).length,Object.keys(now).length,Object.keys(projection).length],
      policy:manifest.model,projection:digest(projection),decision:digest(decision),
      offline:true,errors,outside}
    save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(await check(cli(),...process.argv.slice(3).map(Number)))
