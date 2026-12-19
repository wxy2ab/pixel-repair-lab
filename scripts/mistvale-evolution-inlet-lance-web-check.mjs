// Use only closed SEARCH games to judge the independently running page.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {pack,file} from './mistvale-evolution-inlet-lance-web.mjs'
import {plans} from './mistvale-evolution-inlet-lance-bank.mjs'
import {source,setup} from './mistvale-evolution-inlet-lance-panel.mjs'
import {root,revision} from './mistvale-evolution-inlet-lance-window.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {referee,compare} from './mistvale-evolution-inlet-stance-web-check.mjs'
import {audit,runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'

const eq=assert.deepEqual,proof=sha(readFileSync(new URL(import.meta.url)))
export function sample(j,seat){
  const name='volley',dir=root(name,'leaders'),d=join(dir,'map-'+j)
  const base=setup('convoy','leaders').plan,plan=get(dir,'plan')
  eq(plan,{...base,revision,name,settings:plans.volley,control:digest(base),spot:3})
  const {m,stamp}=source(j),i=plan.order.indexOf(j)
  let chain=digest(plan),s
  for(let k=0;k<=i;k++){
    s=get(dir,'closed-'+k)
    eq([s.i,s.j,s.chain],[k,plan.order[k],chain])
    chain=digest(s)
  }
  const ticket=get(d,'ticket')
  eq(ticket,{j,i,m,stamp,chain:s.chain,name})
  eq([s.key,s.stamp],[digest(ticket),stamp])
  const row=s.rows[seat],{one,link,receipt}=verified(d,s.key,m,seat,name)
  eq([row.seat,row.link,row.rerun,receipt.repairs],[seat,link,true,0])
  const events=one.orders[seat].filter(t=>t.stage==='command/lance')
  eq(events[0],{...row.trigger.event,stage:'command/lance',offset:row.trigger.offset})
  const shots=events.filter(t=>t.why==='fire')
  eq([events.length,shots.length,shots[0].round],[row.issued,row.fires,row.first])
  for(const t of events)eq(one.data.trace[t.offset],[seat,t.round,t.action])
  return {m,seat,one,receipt,row,events,link}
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
export async function check(verify,j=19,seat=2){
  const {key,manifest,folder}=await pack(verify),base=original(),script=referee()
  const {one,m,receipt,row,link,events}=sample(j,seat)
  const rt=runtime()
  try{eq(audit(rt,m,one,seat),receipt)}finally{rt.close()}
  const browser=await launch()
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    const page=await ctx.newPage(),errors=[],outside=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version]),[false,'Lance volley'])
    eq(await page.locator('meta[name="mistvale-lance-policy"]').getAttribute('content'),manifest.policy)
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    const test=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([errors,outside],[[],[]])
    const {changes,fires,...stats}=compare(one,test,seat)
    eq(stats.terminal,row.y)
    const report={key,proof,link,fixture:sha(script),version:browser.version(),i:m.i,seat,
      ...stats,events:events.length,fires:row.fires,firstFire:row.first,offline:true,errors,outside}
    save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(await check(cli(),Number(process.argv[3]??19),Number(process.argv[4]??2)))
