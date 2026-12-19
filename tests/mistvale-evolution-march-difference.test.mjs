import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual} from 'node:util'
import {runInNewContext} from 'node:vm'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {firstDuty} from '../scripts/mistvale-evolution-duty-first.mjs'
import {trials as firstGames} from '../scripts/mistvale-evolution-duty-first-games.mjs'
import {model,target as firstPage,portable as firstReceipt}
  from '../scripts/mistvale-evolution-duty-first-export.mjs'
import {target as marchPage,portable as marchReceipt} from '../scripts/mistvale-evolution-march-export.mjs'
import {heroAdapter,target as ffaPage,portableFFA} from '../scripts/mistvale-evolution-march-ffa.mjs'
import {trained} from '../scripts/mistvale-evolution-march-fit.mjs'
import {offline} from './mistvale-browser.mjs'

// A paired dev fixture with a different rear AND escort destination.
// Never choose fixtures by the winner. Stop at the end of the first
// different turn, regardless of any later economic or combat decisions.
const group='dev-17'
const native={map:617,seat:3,round:13,offset:172,cut:45}
const heroCases=[{map:626,seat:0,round:14,offset:307,cut:83},
  {map:633,seat:1,round:10,offset:99,cut:30}]
function archived(trials,db,scene){
  const {map,seat,round,offset}=scene
  const job=db.jobs.find(t=>t.proof.row.i===map&&t.proof.row.seat===seat)
  assert.ok(job)
  const {row,data}=trials.unpack(job)
  assert.deepEqual(row,db.rows[job.j])
  assert.equal(job.proof.row.config.fog,'off')
  const edits=data.events.filter(e=>e.round===round)
  assert.deepEqual(edits.slice(0,2).map(e=>[e.offset,e.stage]),[[offset,'rear'],[offset+1,'guard']])
  return {proof:job.proof,data,scene,goal:edits[0].forecast.zones[0].foe}
}

// Replay only the other seats' commands. The tested side must produce
// every one of its own orders including the divergent turn, in order to
// reconstruct the controller's observation history and pending orders.
function observe(M,{proof,data,scene},controller,spec){
  const {round,seat}=scene
  const g=open(proof.row.config)
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    const views=[],orders=[],events=[],state={weights:proof.pool.champion,memory:{}}
    const choose=shared(spec.shared)
    const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,state,choose)
    const play=controller(M,{fallback,notify:e=>events.push(e)},spec.front)
    let current,driver,layout,cut
    for(const [k,r,expected] of data.trace){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(k!==seat){g.act(structuredClone(expected));continue}
      const v=g.view()
      layout??=M.mapOf(v)
      v.config.seed=0
      views.push(structuredClone(v))
      if(current!==r){
        current=r
        if(r===round)cut=orders.length
        driver=play(v)
      }
      const a=JSON.parse(JSON.stringify(driver.next(v)))
      assert.deepEqual(a,expected)
      orders.push(a)
      g.act(a)
      if(r===round&&a.kind==='end')break
    }
    assert.equal(cut,scene.cut)
    assert.ok(orders.length>=cut+4)
    assert.equal(orders.at(-1).kind,'end')
    const pair=events.filter(e=>e.round===round)
    assert.deepEqual(pair.slice(0,2).map(e=>e.stage),['rear','guard'])
    assert.deepEqual(pair.map(e=>e.action),orders.slice(cut,cut+pair.length))
    return {layout,views,orders,cut}
  }finally{g.dispose()}
}

async function browser(page,file,meta,hash,{layout,views},external=false){
  await page.goto(pathToFileURL(file).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  assert.equal(await page.locator('meta[name="'+meta+'"]').getAttribute('content'),hash)
  if(external)await page.addScriptTag({content:heroAdapter()})
  assert.equal(await page.evaluate(()=>!!MV.marchFfaHeroes),external||file===ffaPage)
  // Supply only the active seat's public board sequence and FFA layout.
  // No reference moves, duty events, goal positions or result are sent.
  return page.evaluate(async({layout,views})=>{
    const original=MV.scenarioMap
    MV.scenarioMap=v=>v.ffaId?layout:original(v)
    const orders=[]
    let last
    try{
      for(const v of views){
        if(last)MV.v1313Carry(last,v)
        last=v
        const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
        orders.push(driver.next(v))
      }
    return JSON.parse(JSON.stringify(orders))
    }finally{
      if(last)MV.v1313Carry(last,null)
      MV.scenarioMap=original
    }
  },{layout,views})
}

test('FFA hero bridge is idempotent, scoped to relative enemy heroes, and leaves movement and maps untouched',()=>{
  const unit={id:3,type:'archer',side:1,ffa:true}
  const MV={twilightType:type=>type==='archer',heroStats:u=>u,heroPower:u=>u.side,
    heroPassive:u=>u,gainHeroXP:u=>{u.hero={level:2}},moves:()=>[],scenarioMap:()=>null}
  const moves=MV.moves,map=MV.scenarioMap,script=heroAdapter()
  runInNewContext(script,{MV})
  const installed=MV.heroStats
  runInNewContext(script,{MV})
  assert.equal(MV.heroStats,installed)
  assert.equal(MV.moves,moves)
  assert.equal(MV.scenarioMap,map)
  const guest=MV.heroStats(unit)
  assert.equal(guest.side,0)
  assert.equal(guest.twilight,true)
  assert.equal(unit.side,1)
  assert.equal(unit.twilight,undefined)
  assert.equal(MV.heroPower(unit),0)
  assert.equal(MV.heroPassive({...unit,twilight:true}).twilight,undefined)
  for(const u of [{...unit,side:0},{...unit,ffa:false}])assert.equal(MV.heroStats(u),u)
  MV.gainHeroXP(unit)
  assert.equal(unit.hero.level,2)
})

test('offline March and First each reproduce their own different formation and full handoff in dev 17',
  {timeout:240000},async t=>{
    if(!existsSync(firstPage)||!existsSync(marchPage)||
      !existsSync(join(firstGames.dir,'first',group,'summary.json')))return t.skip('Missing dev 17 archives')
    const {player,trials}=await import('../scripts/mistvale-evolution-march-games.mjs')
    if(!existsSync(join(trials.dir,'march',group,'summary.json')))return t.skip('Missing March dev 17 archive')
    const f=firstGames.readTrial(group,'first'),m=trials.readTrial(group,'march')
    const first=archived(firstGames,f,native),march=archived(trials,m,native)
    assert.deepEqual(first.proof,march.proof)
    assert.deepEqual(first.data.trace.slice(0,native.offset),march.data.trace.slice(0,native.offset))
    assert.notDeepEqual(first.goal,march.goal)
    const M=runtime(),spec=model(),rank=trained()
    t.after(installKnownForts(M))
    assert.equal(firstReceipt({verify:true}).model,digest(spec))
    const receipt=marchReceipt(true)
    assert.equal(receipt.march,rank.seal.model)
    const a=observe(M,first,firstDuty,spec),b=observe(M,march,player,spec)
    // Each open() registers a distinct temporary handle for its layout.
    // Compare the layout itself and every other observation field.
    const common=f=>f.views.slice(0,f.cut+1).map(({ffaId,...v})=>v)
    assert.deepEqual(a.layout,b.layout)
    assert.deepEqual(common(a),common(b))
    assert.deepEqual(a.orders.slice(0,a.cut),b.orders.slice(0,b.cut))
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(90000)
    page.setDefaultNavigationTimeout(90000)
    const baseline=await browser(page,firstPage,'mistvale-duty-first-model',digest(spec),a)
    const hash=digest({...spec,march:rank.model})
    const route=await browser(page,marchPage,'mistvale-march-model',hash,b)
    assert.deepEqual(baseline,a.orders)
    assert.deepEqual(route,b.orders)
    assert.equal(route.findIndex((action,j)=>!isDeepStrictEqual(action,baseline[j])),a.cut)
    const move=(id,x,y)=>({kind:'move',id,x,y,z:0})
    assert.deepEqual(baseline.slice(a.cut,a.cut+2),[move(24,40,25),move(23,39,24)])
    assert.deepEqual(route.slice(b.cut,b.cut+2),[move(34,36,25),move(20,36,24)])
    assert.deepEqual(route[b.cut+2],{kind:'economy',op:'build',type:'sanctum'})
    assert.deepEqual(route.at(-2),move(34,37,26))
    assert.deepEqual(baseline.at(-2),move(24,40,27))
    t.diagnostic(JSON.stringify({group,...native,matched:[baseline.length,route.length],
      first:baseline.slice(a.cut,a.cut+2),march:route.slice(b.cut,b.cut+2)}))

    // Both original HTML players above ran without the FFA hero hooks.
    // Below, First receives only the arena's hero adapter externally.
    // March-FFA must have it already, with no code injected by this test.
    const adapted=portableFFA(true)
    assert.equal(adapted.original,receipt.html)
    assert.equal(adapted.march,receipt.march)
    for(const scene of heroCases){
      const before=archived(firstGames,f,scene),after=archived(trials,m,scene)
      assert.deepEqual(before.proof,after.proof)
      const old=observe(M,before,firstDuty,spec),current=observe(M,after,player,spec)
      assert.deepEqual(common(old),common(current))
      const turn=current.views[scene.cut]
      const foes=turn.units.filter(u=>u.side&&u.ffa&&u.hero)
      assert.ok(foes.length>0)
      const prior=await browser(page,firstPage,'mistvale-duty-first-model',digest(spec),old,true)
      const actual=await browser(page,ffaPage,'mistvale-march-model',hash,current)
      assert.deepEqual(prior,old.orders)
      assert.deepEqual(actual,current.orders)
      assert.equal(actual.findIndex((order,j)=>!isDeepStrictEqual(order,prior[j])),scene.cut)
      const ranks=await page.evaluate(units=>units.map(u=>{
        const {hp,mp,reach}=MV.stats(u)
        return [u.id,hp,mp,reach]
      }),foes)
      assert.deepEqual(ranks,foes.map(u=>{
        const {hp,mp,reach}=M.stats(u)
        return [u.id,hp,mp,reach]
      }))
      assert.deepEqual(actual.slice(scene.cut,scene.cut+2),scene.seat===0?
        [move(26,1,17),move(2,1,16)]:[move(12,7,3),move(8,8,4)])
      t.diagnostic(JSON.stringify({group,...scene,heroAdapter:true,matched:[prior.length,actual.length],
        heroes:foes.length,first:prior.slice(scene.cut,scene.cut+2),march:actual.slice(scene.cut,scene.cut+2)}))
    }
  })
