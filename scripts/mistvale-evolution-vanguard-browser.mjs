// Paired offline checks. Only a public observation crosses into Chromium.
// Archived commands, expected orders and the active Node referee stay here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {setup,load} from './mistvale-evolution-routing-games.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {approval,roster} from './mistvale-evolution-vanguard.mjs'
import {start,lineage} from './mistvale-evolution-vanguard-live.mjs'
import {directory,exportTrial} from './mistvale-evolution-vanguard-export.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',...['vanguard-export',
  'vanguard','vanguard-live','entry-export','entry-policy','adaptive-driver','routing-games','known-forts']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])

// Mock checks do not need a fitted candidate or a training outcome.
export function fixtures(){
  const env=setup('search',0,true)
  return [1,9].map(i=>{
    const task=env.input.tasks.find(t=>t.i===i&&t.seat===0)
    const {data}=load(env,task),game=data.shared??data.base
    const offset=game.trace.findIndex(([k,r,a])=>!k&&r===1&&a.kind==='recruit')
    assert.ok(offset>=0)
    return {env,task,offset}
  })
}

async function cases(model){
  const {samples}=await import('./mistvale-evolution-vanguard-data.mjs')
  const chosen=new Map()
  for(let index=0;index<3&&chosen.size<2;index++){
    const env=setup('search',index,true),{rows,summary}=samples(index)
    const eligible=rows.filter(t=>t.offer&&t.seat===0)
      .sort((a,b)=>a.offer.offset-b.offer.offset||a.i-b.i)
    for(const r of eligible){
      const task=env.input.tasks[r.j]
      assert.deepEqual(task,{i:r.i,seat:r.seat,players:r.players})
      if(env.input.load(task).row.config.fog!=='off')continue
      const accepted=approval(model,r.offer.x)
      if(chosen.has(accepted))continue
      chosen.set(accepted,{env,task,offset:r.offer.offset,offer:r.offer,source:summary.hash})
      if(chosen.size===2)break
    }
  }
  assert.ok(chosen.size,'Missing unmasked search proposal')
  return [...chosen.values()]
}

function host(layout){
  const scenario=MV.scenarioMap
  MV.scenarioMap=v=>v.ffaId?layout:scenario(v)
  let last
  return async v=>{
    if(!v){
      MV.scenarioMap=scenario
      if(last)MV.v1313Carry(last,null)
      return null
    }
    if(navigator.onLine||v.config.seed!==0||v.side||v.seat||v.fog)throw Error('Invalid offline observation')
    if(last)MV.v1313Carry(last,v)
    last=v
    const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    return JSON.parse(JSON.stringify(driver.next(v)))
  }
}

async function compare(page,M,model,{env,task,offset,offer,source}){
  const {row,data}=load(env,task),base=data.shared??data.base
  const {row:{config,seat,terrain},pool}=env.input.load(task)
  assert.equal(seat,0)
  assert.equal(config.fog,'off')
  const [actor,tick,original]=base.trace[offset]
  assert.equal(actor,seat)
  assert.equal(original.kind,'recruit')
  const g=open(config)
  let runner
  try{
    const layout=M.mapOf(g.view()),orders=[],events=[]
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(base.terrain,terrain)
    assert.equal(g.s.rng>>>0,base.combat)
    runner=await page.evaluateHandle(host,layout)
    const player={memory:{},weights:pool.champion},choose=shared(env.config.policy)
    const begin=start(M,{memory:player.memory,notify:e=>events.push({index:orders.length,...e}),
      fallback:v=>adaptiveDriver(M,M.v1313Turn,v,player,choose)},model)
    let driver,round,decision
    async function step(){
      const v=g.view()
      v.config.seed=0
      const actual=await runner.evaluate((next,state)=>next(state),v)
      if(round!==v.round){round=v.round;driver=begin(v)}
      const expected=JSON.parse(JSON.stringify(driver.next(v)))
      assert.deepEqual(actual,expected,'Vanguard order mismatch '+task.i+'/'+orders.length)
      orders.push(expected)
      return expected
    }
    const observed=new Set()
    for(const [j,[k,r,a]] of base.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!observed.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        observed.add(k)
      }
      if(j===offset){
        const v=g.view()
        v.config.seed=0
        const proposal=roster(M,v,a)
        assert.equal(proposal.x.length,73)
        if(offer){
          assert.deepEqual(proposal.x,offer.x)
          assert.equal(proposal.after.type,offer.after.type)
          assert.equal(proposal.before.type,offer.before.type)
        }
        const accepted=approval(model,proposal.x)
        const ownOrder=orders.length,action=await step()
        assert.deepEqual(action,accepted?proposal.action:a)
        assert.equal(events.filter(e=>e.stage==='vanguard').length,+accepted)
        decision={accepted,ownOrder,original,proposal:proposal.action,action,x:digest(proposal.x)}
        g.act(action)
        break
      }
      if(k===seat)assert.deepEqual(await step(),a)
      g.act(structuredClone(a))
    }
    assert.ok(decision)
    while(g.s.phase==='playing'&&g.side===seat&&g.s.round===tick){
      assert.ok(orders.length-decision.ownOrder<512)
      g.act(await step())
    }
    if(g.s.phase==='playing')assert.equal(orders.at(-1).kind,'end')
    assert.equal(events.filter(e=>e.stage==='vanguard').length,+decision.accepted)
    for(const e of events)assert.deepEqual(e.action,orders[e.index])
    return {batch:env.config.index,i:task.i,seat,source:source??null,link:row.link,
      offset,round:tick,...decision,orders:orders.length,hash:digest(orders)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}

export async function exercise({folder,receipt,model,selected}){
  const cleanup=[],rows=[],M=runtime(),undo=installKnownForts(M)
  try{
    assert.equal(lineage.entry,receipt.entry)
    assert.equal(digest(model),receipt.vanguard)
    const page=await offline({after:f=>cleanup.push(f),skip:msg=>{throw Error(msg)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const name of ['Mistvale-Vanguard.html','Mistvale-Vanguard-FFA.html']){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-vanguard-model"]').getAttribute('content'),receipt.campaign)
      const campaign=await page.evaluate(()=>MV.v1313Model.weights.campaign)
      assert.equal(digest(campaign),receipt.campaign)
      assert.equal(digest(campaign.vanguard),receipt.vanguard)
      if(name.includes('FFA'))assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes),'string')
    }
    for(const sample of selected)rows.push(await compare(page,M,model,sample))
  }finally{
    undo()
    for(const clean of cleanup)await clean()
  }
  return rows
}

export async function browser({verify=false}={}){
  const {frozen}=await import('./mistvale-evolution-vanguard-fit.mjs')
  const {key,model}=frozen(),folder=directory(key)
  const receipt=exportTrial({key,model,verify},folder)
  const selected=await cases(model)
  const rows=await exercise({folder,receipt,model,selected})
  const summary={key,revision,receipt,rows,orders:rows.reduce((s,t)=>s+t.orders,0)}
  write(folder,'browser-'+revision,summary,verify)
  return {folder,summary}
}
if(import.meta.main){
  const {folder,summary}=await browser(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log(JSON.stringify({folder,revision,orders:summary.orders,rows:summary.rows}))
}
