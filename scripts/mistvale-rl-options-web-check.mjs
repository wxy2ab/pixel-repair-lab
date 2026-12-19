// Exercise the installed UI entry in offline Chromium. Only registered
// SEARCH opening configurations and the physical seat enter the page.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {original} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {save,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {referee,compare} from './mistvale-evolution-inlet-stance-web-check.mjs'
import {digest,get,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {mapAt} from './mistvale-rl-arena.mjs'
import {compete,frozen,replay} from './mistvale-rl-options-game.mjs'
import {file,title} from './mistvale-rl-options-web.mjs'

const folder=join(home,'../rl/options-release-v1/browser')
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:['--disable-background-networking','--disable-component-update']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No Chromium browser available')
}
function run({config,seat}){
  const M=globalThis.MV,{open,play}=globalThis.stanceFixture,g=open(config)
  try{
    const view=g.view,combat=g.s.rng=g.s.rng>>>0,tiles=M.mapOf(view()).tiles
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=config.races.map(()=>[]),openings=config.races.map(()=>null)
    const model={...M.v1313Model,memory:{}}
    let controlled=0,choice=null,delay=null
    const players=config.races.map((_,k)=>{
      const notify=t=>orders[k].push({...structuredClone(t),stage:'command/'+t.stage,offset:trace.length})
      const record=t=>{
        if(t.stage!=='routing')return
        if(t.window==='opening'){
          if(openings[k]!==null)throw Error('Repeated opening')
          openings[k]=t.arm
          if(k===seat)choice={seat:k,c:t.c,x:t.x,arm:t.arm,fallback:t.fallback}
        }
        if(k===seat&&t.window==='delay')
          delay={round:t.round,incumbent:t.incumbent,arm:t.arm,preview:!!t.projection}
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
    return JSON.stringify({combat,tiles,trace,orders,openings,result,controlled,choice,delay})
  }finally{g.dispose()}
}

export async function check(pairs,verify=false){
  const manifest=get(folder,'manifest'),model=frozen(),script=referee()
  eq([manifest.model,manifest.html,manifest.js,manifest.file,manifest.promotion],
    [digest(model),sha(readFileSync(join(folder,file))),sha(readFileSync(join(folder,'options.js'))),file,false])
  const maps=pairs.map(([j,seat])=>{
    const m=mapAt(j)
    assert.ok(m.seats.includes(seat)&&m.config.seed>0&&m.config.seed<0x80000000)
    return {m,seat}
  })
  const browser=await launch()
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    const outside=[],errors=[]
    ctx.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))outside.push(r.url())})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.setDefaultTimeout(120000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.v1313Model.version,MistvaleOptions.modelHash,
      typeof MistvaleOptions.decide,typeof globalThis.MistvaleShoal]),[false,title,manifest.model,'undefined','undefined'])
    eq(await page.locator('meta[name="mistvale-options-model"]').getAttribute('content'),manifest.model)
    // Add only the referee and opponents, after verifying the standalone page.
    await page.addScriptTag({content:original().kernel})
    await page.addScriptTag({content:script})
    const rt=runtime(),reports=[]
    try{
      for(const {m,seat} of maps){
        const one=compete(rt,m,model,seat)
        eq(replay(rt,m,model,seat,one).repairs,0)
        const test=JSON.parse(await page.evaluate(run,{config:m.config,seat}))
        eq([outside,errors],[[],[]])
        eq(test.choice,JSON.parse(JSON.stringify(one.choice)))
        const report={revision,bundle:digest(manifest),model:manifest.model,version:browser.version(),
          referee:sha(script),i:m.i,seat,players:m.players,...compare(one,test,seat),
          choice:digest(test.choice),fallback:test.choice.fallback,arm:test.choice.arm,delay:test.delay,
          retarget:test.orders[seat].filter(t=>t.stage==='command/rung').length,offline:true,outside,errors}
        const name='check-'+digest(report)+'.json'
        save(folder,name,JSON.stringify(report,null,2)+'\n',verify)
        console.log(JSON.stringify({name,...report}))
        reports.push(report)
      }
    }finally{rt.close()}
    return reports
  }finally{await browser.close()}
}
if(import.meta.main){
  const [mode,...pairs]=process.argv.slice(2)
  assert.ok(['--run','--verify'].includes(mode)&&pairs.length&&pairs.every(p=>/^\d+-\d+$/.test(p)),
    'Expected --run or --verify and SEARCH j-seat pairs')
  await check(pairs.map(p=>p.split('-').map(Number)),mode==='--verify')
}
