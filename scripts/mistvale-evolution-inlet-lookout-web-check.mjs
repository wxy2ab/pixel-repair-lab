// --run pilot / --verify pilot for the small fit. Replace pilot by model
// to check the later release. No validation or test matches are loaded.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {Script} from 'node:vm'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {save,sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {pack,original,sandbox,variant} from './mistvale-evolution-inlet-lookout-web.mjs'
import {gates,observe,trajectory} from './mistvale-evolution-inlet-lookout-state.mjs'
import {predict} from './mistvale-evolution-inlet-lookout-value.mjs'
const eq=assert.deepEqual
const plain=x=>JSON.parse(JSON.stringify(x))
const revision=sha(readFileSync(new URL(import.meta.url)))
const configs=[
  {sides:2,race:5,seed:1344888927,mode:'war',size:3,richness:2,
    townLimits:{actions:1,trade:1,build:1,train:1,craft:1,project:1}},
  {sides:3,race:2,seed:481157862,mode:'war',size:4,richness:2},
  {sides:4,race:3,seed:925914701,mode:'city',size:3,richness:3,project:'trade',buildings:2}
].flatMap(c=>['leaders','eliminate'].map((victory,i)=>({...c,difficulty:2,length:1,
  fog:['partial','all','off'][(c.sides+i-2)%3],victory})))

// These are noncompetitive fixtures. Each army passes so all evaluators
// see identical boards. Probe Shoal first orders without executing them.
export function exercise({config,gates},M=globalThis.MV,api=globalThis.MistvaleShoal){
  let v=M.createExpedition(config)
  const player=api.driver(M),orders=[],ui=api.review
  ui?.open(v)
  for(let i=0;i<360&&v.phase==='playing';i++){
    if(ui?.summary(v,(zh,en)=>en))throw Error('Premature review')
    if(!v.side&&(v.round===1||gates.includes(v.round))){
      const a=player(v).next(v)
      orders.push([v.round,player.choice(),a])
      if(ui){
        const live=M.v1313Turn(v)
        if('scores' in live||live.route!==player.choice())throw Error('Unexpected live report')
        M.v1313Turn(v)
      }
    }
    const next=structuredClone(v)
    if(!M.act(next,{kind:'end'}))throw Error('Invalid end order')
    if(ui){ui.carry(v,next);M.v1313Carry(v,next)}
    v=next
  }
  if(v.phase==='playing')throw Error('Missing terminal state')
  const summary=ui?.summary(v,(zh,en)=>en)
  return {orders,scores:player.scores?.(),summary,round:v.round}
}
async function fixtures(M,api,model){
  const {coverSight}=await import('./mistvale-evolution-inlet-sight.mjs')
  const {installDelta}=await import('./mistvale-evolution-delta-parity.mjs')
  const {observer}=await import('./mistvale-evolution-cairn-public.mjs')
  const {localView}=await import('./mistvale-evolution-cairn-port-fort.mjs')
  // Same local-board adapter as the original Shoal page. Native FFA
  // otherwise rejects even fully redacted local observations.
  const protect=new Script('('+observer.toString()+')').runInNewContext({
    installDelta:new Script('('+installDelta.toString().replace('||!live.ffaId','||!live.config')+')').runInNewContext()
  })
  const old=sandbox(original().kernel),cases=[]
  for(const config of configs){
    const expected=exercise({config,gates},M,old)
    const v=M.createExpedition(config),history=trajectory(),scores=[]
    while(v.phase==='playing'){
      if(!v.side&&gates.includes(v.round)){
        const mask=coverSight(M,protect(M))
        try{
          const live=localView(M,v)
          const x=mask.wrap(s=>({next:()=>observe(M,s)}))(live).next(live)
          scores.push({round:v.round,p:predict(model,history(x))})
        }finally{mask.close()}
      }
      assert.ok(M.act(v,{kind:'end'}))
    }
    const actual=plain(exercise({config,gates},M,api))
    assert.ok(scores.length>1)
    eq(actual.orders,plain(expected.orders))
    eq(actual.scores,scores)
    eq(actual.summary.split('<b>').length-1,scores.length)
    for(const {p} of scores)assert.ok(actual.summary.includes('>'+ (100*p).toFixed(1)+'%</b>'))
    cases.push({config,actual})
  }
  return cases
}
// Real, signed SEARCH trajectories. Compare every sampled physical seat
// with the original data extractor and the original Shoal dispatch.
async function replay(M,api,model){
  const {stages}=await import('./mistvale-evolution-inlet-polish.mjs')
  const {read}=await import('./mistvale-evolution-inlet-lookout-data.mjs')
  const {artifact}=await import('./mistvale-evolution-inlet-grid-snap.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const [stage]=stages(184,184),rows=read(184),old=sandbox(original().kernel),matches=[]
  for(const players of [2,3,4]){
    const map=stage.plan.maps.find(m=>m.players===players)
    const j=stage.rows.findIndex(t=>t.i===map.i)
    const {one,link}=artifact(stage,j,'base'),d=one.data
    const g=open(map.config),slots=map.seats.map(()=>[old.driver(M),api.driver(M)])
    const remnant=new Map(),orders=[]
    try{
      eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),d.repairs],[d.combat,map.terrain,[]])
      for(const [offset,[k,r,a]] of d.trace.entries()){
        eq([g.side,g.s.round],[k,r])
        const alive=g.s.units.some(u=>!u.side&&u.type==='leader')
        if(!alive&&remnant.get(k)!==r){g.remnantTurns[k]++;remnant.set(k,r)}
        const prev=d.trace[offset-1]
        if((r===1||gates.includes(r))&&(!prev||prev[0]!==k||prev[1]!==r)){
          const v=g.view()
          v.config.seed=0
          const actions=slots[k].map(player=>{
            const turn=player(v)
            return [player.choice(),alive&&(r===1||r===4)?turn.next(v):null]
          })
          eq(plain(actions[0]),plain(actions[1]))
          if(actions[0][1])orders.push([k,r,...actions[0]])
          eq(api.review.summary(v,()=>''),'')
        }
        assert.ok(g.act(a))
      }
      eq(g.result(),d.result)
      for(const seat of map.seats){
        const t=rows.find(t=>t.i===map.i&&t.seat===seat)
        eq(t.link,link)
        const scores=t.points.map(({x})=>({round:x.round,p:predict(model,x)}))
        eq(plain(slots[seat][1].scores()),scores)
        const own=orders.filter(t=>t[0]===seat)
        matches.push({players,i:map.i,seat,link,arm:own[0]?.[2],points:scores.length,
          probabilities:digest(scores),probes:own.length,actions:digest(own)})
      }
    }finally{g.dispose()}
  }
  assert.ok(matches.some(t=>t.arm&&t.arm!=='base'))
  return matches
}
async function launch(){
  const {chromium}=await import('@playwright/test')
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({headless:true,channel,args:['--disable-background-networking','--disable-component-update']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('Missing Chromium')
}
export async function offline(folder,manifest,cases){
  const file=join(folder,manifest.file)
  eq(sha(readFileSync(file)),manifest.html)
  const browser=await launch(),external=[],errors=[],logs=[]
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1380,height:960}})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.on('request',r=>{if(!/^(?:blob|data|file):/.test(r.url()))external.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(60000)
    await page.goto(pathToFileURL(file).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-lookout-model"]').getAttribute('content'),manifest.model)
    eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313,typeof MistvaleShoal.review.summary]),[false,false,'function'])
    for(const {config,actual} of cases){
      const result=await page.evaluate(exercise,{config,gates})
      eq(plain(result),actual)
      logs.push({players:config.sides,fog:config.fog,victory:config.victory,points:result.scores.length,
        probabilities:digest(result.scores),probes:result.orders.length,actions:digest(result.orders)})
    }
    eq([external,errors],[[],[]])
    return {chromium:browser.version(),offline:true,external,errors,logs}
  }finally{await browser.close()}
}
export async function check(verify,edition){
  const {manifest,key,folder,model,js}=await pack(true,edition)
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const M=native(),api=sandbox(js)
  api.install(M)
  const cases=await fixtures(M,api,model)
  console.log('VM',cases.map(c=>c.actual.scores.length))
  const matches=await replay(M,api,model)
  console.log('FFA',matches.map(t=>[t.i,t.seat,t.arm,t.points]))
  const browser=await offline(folder,manifest,cases)
  console.log('Chromium',browser.chromium,browser.logs.map(t=>t.points))
  const report={revision,key,matches,browser}
  save(folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
}
if(import.meta.main)await check(cli(),variant())
