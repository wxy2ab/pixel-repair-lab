// Independent integrity check for the #105 candidate and real ordinary
// expedition entry point. All source boards are pre-existing training maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {home as archive} from './mistvale-evolution-estuary-series.mjs'
import {lookup} from './mistvale-evolution-estuary-choose.mjs'
import {pack,risk,options,validate} from './mistvale-evolution-estuary-port-core.mjs'
import {fixtures,readSources} from './mistvale-evolution-estuary-port-games.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-evolution-estuary-port-browser.mjs'])
export const fit='2ccec6c7e3bc94485a953bb39a239e3ec556f82560caef5983284dc998c44ce3'
const supplemental='3d72bca6681dc0bd64b73f669f60e9cddbceae9577e709366be44c217eb8f575'
const candidate='6294f47339fda5c3e0e0309b753a21915e92e8809a55be0a7c596df25e4bdff9'
const stamp='78de9fb569524e0b44c93991f8f0f9fcf4ac1eab203292068e4f210d6adbf197'
const bucket=c=>[c.sides,c.fog,c.size].join('/')
export function inputs(){
  const dir=join(archive,'fit',fit),plan=get(dir,'plan'),summary=get(dir,'summary')
  const input=get(dir,'model'),model=validate(input)
  assert.deepEqual([digest(plan),plan.split,plan.first,plan.last,plan.risk,plan.options],
    [fit,'search',94,105,risk().key,options])
  assert.deepEqual([summary.key,summary.n,summary.player,summary.searchModel,summary.tests],
    [fit,216,digest(input),digest(get(dir,'search')),digest(get(dir,'tests'))])
  const groups=readSources(),maps=groups.filter(g=>!g.shadow).flatMap(g=>g.maps)
  assert.deepEqual(maps.map(t=>[t.index,t.i,t.terrain]),plan.maps)
  assert.deepEqual(groups.find(g=>g.shadow).maps,maps.filter(t=>t.config.fog==='all'))
  assert.equal(plan.inputs.length,groups.length)
  for(const db of groups){
    const rows=get(db.dir,'rows'),hash=digest(rows)
    assert.equal(hash,get(db.dir,'summary').hash)
    assert.deepEqual(plan.inputs.find(t=>t[0]===db.key),[db.key,hash])
    const links=new Map(db.games.map(g=>[[g.i,g.seat,g.arm].join('/'),g.link]))
    for(const r of rows)for(const [k,link] of Object.entries(r.links)){
      assert.equal(links.get([r.i,k==='base'?null:r.seat,k].join('/')),link)
    }
  }
  assert.equal(new Set(maps.map(m=>m.terrain)).size,72)
  const available=new Map()
  for(const t of maps)if(!available.has(bucket(t.config)))available.set(bucket(t.config),t)
  assert.equal(available.size,17)
  const extra=get(join(archive,'series',supplemental),'plan')
  assert.deepEqual([digest(extra),extra.split],[supplemental,'search'])
  const older=extra.maps.find(t=>bucket(t.config)==='4/partial/3')
  assert.ok(older.index<94&&older.config.seed>0&&older.config.seed<0x80000000)
  available.set(bucket(older.config),older)
  assert.deepEqual([...available.keys()].sort(),Object.keys(model.policy).sort())
  for(const t of available.values()){
    const {config}=t
    assert.equal(lookup(config,model.policy),{off:'anchor',partial:'bank',all:'flank'}[config.fog])
  }
  return {input,plan,maps:[...available.values()]}
}

// The real game calls v1313Turn without an FFA identifier, then applies
// orders with M.act. No FFA trace, menu replacement or simulated opponent.
async function ordinary(bundle,maps){
  const cleanup=[],results=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:e=>{throw Error(e)}})
    page.setDefaultTimeout(120000)
    await page.goto(pathToFileURL(join(bundle.folder,bundle.receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(digest(await page.evaluate(()=>MV.v1312Model.weights)),digest(native().v1312Model.weights))
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),bundle.receipt.hash)
    for(const {config,index,i} of maps){
      const {route,commands}=await page.evaluate(async config=>{
        if(navigator.onLine)throw Error('Expected offline page')
        const M=globalThis.MV,{races,...scenario}=config
        const s=M.createExpedition({...scenario,race:races[0],length:1,difficulty:2,neutral:'off',frontier:'off'})
        if(s.ffaId||!M.v7Supported(s))throw Error('Unsupported ordinary map')
        const keys=['mapOf','scenarioMap','moves','wildAt','wildUnits']
        const saved=keys.map(k=>M[k])
        const turn=await M.v1313Turn(s,M.v1313Model,true,()=>true)
        const commands=[]
        for(let n=0;n<512;n++){
          const a=turn.next(s)
          if(keys.some((k,j)=>M[k]!==saved[j]))throw Error('Stale observer')
          if(!a||!M.act(s,a))throw Error('Illegal order '+JSON.stringify(a))
          commands.push(a)
          if(a.kind==='end')return {route:turn.route,commands}
        }
        throw Error('Unbounded turn')
      },config)
      assert.equal(route,lookup(config,bundle.weights.policy))
      assert.ok(commands.length>1&&commands.at(-1).kind==='end')
      results.push({index,i,bucket:bucket(config),route,commands:commands.length,hash:digest(commands)})
    }
  }finally{for(const close of cleanup)await close()}
  return results
}
export async function seal(verify=false){
  const {input,plan,maps}=inputs(),bundle=await pack(input,false,true)
  assert.deepEqual([bundle.key,bundle.receipt.demo,bundle.receipt.model],[candidate,false,digest(input)])
  const games=fixtures(bundle,true),browser=get(bundle.folder,'browser-'+stamp)
  assert.deepEqual([browser.bundle,browser.key,browser.requests,browser.rows.length],[candidate,games.key,0,games.games.length])
  let commands=0,exact=0
  for(const [i,r] of browser.rows.entries()){
    const trial=games.games[i]
    assert.deepEqual([r.arm,r.link,r.trace,r.stats,r.standalone],[trial.arm,trial.link,trial.game.data.hash,trial.stats,r.commands])
    assert.deepEqual(r.native,r.neutral)
    assert.deepEqual([r.native.first,r.native.matched,r.native.exact+r.native.rounding.length],[null,r.commands,r.commands])
    for(const row of r.native.rounding)for(const d of row.values){
      assert.ok(['hit','dead'].includes(d.k)&&Math.abs(d.expected-d.actual)<=Number.EPSILON)
    }
    commands+=r.commands
    exact+=r.native.exact
  }
  const openings=await ordinary(bundle,maps)
  const record={revision,candidate,fit,inputs:plan.inputs,sourcePlayer:digest(input),deploy:bundle.receipt.hash,
    training:[94,105],sourceMaps:plan.maps.length,sourceSeats:216,extraOpening:supplemental,
    replay:{cases:browser.rows.length,gamePlan:games.key,browser:stamp,hash:digest(browser),commands,exact},
    requests:0,openings,promotion:false}
  write(bundle.folder,'seal-'+revision,record,verify)
  console.log(revision,commands,exact,openings.length,openings.reduce((n,t)=>n+t.commands,0))
  return record
}
if(import.meta.main)await seal(process.argv.includes('--verify'))
