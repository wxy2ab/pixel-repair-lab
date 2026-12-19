// Send only an open board and masked seat observations to the offline
// player. Expected commands and intervention offsets stay with Node.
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
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {exportTrial} from './mistvale-evolution-pressure-export.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',...['pressure-export',
  'pressure-games','pressure-policy','pressure','duty-trial'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function host(layout){
  const previous=MV.scenarioMap
  MV.scenarioMap=v=>v.ffaId?layout:previous(v)
  let last
  return async v=>{
    if(!v){
      MV.scenarioMap=previous
      if(last)MV.v1313Carry(last,null)
      return null
    }
    if(navigator.onLine||v.config.seed!==0||v.side||v.seat||v.fog)throw Error('Invalid observation')
    if(last)MV.v1313Carry(last,v)
    last=v
    const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    return JSON.parse(JSON.stringify(driver.next(v)))
  }
}
export async function compare(page,M,job){
  const {row,data}=trials.unpack(job),{config,seat,terrain}=job.proof.row
  const change=data.events[0],until=change?.round??3
  assert.equal(seat,0)
  assert.equal(config.fog,'off')
  let runner
  const g=open(config)
  try{
    const orders=[],seen=new Set()
    const layout=M.mapOf(g.view())
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,data.combat)
    runner=await page.evaluateHandle(host,layout)
    let altered=false,after=0
    for(const [j,[k,r,a]] of data.trace.entries()){
      if(r>until)break
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      const v=g.view()
      v.config.seed=0
      if(!seen.has(k)){M.wildUnits(v);seen.add(k)}
      if(k===seat){
        const actual=await runner.evaluate((next,state)=>next(state),v)
        assert.deepEqual(actual,a,'Command mismatch '+row.i+'/'+j)
        if(altered)after++
        if(change?.offset===j){
          assert.notDeepEqual(actual,job.base.trace[j][2])
          assert.deepEqual(actual,change.action)
          altered=true
        }
        orders.push(actual)
      }
      g.act(structuredClone(a))
    }
    assert.equal(altered,!!change)
    assert.ok(orders.length)
    return {i:row.i,link:row.link,until,altered,after,count:orders.length,hash:digest(orders)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false}={}){
  const {folder,receipt}=exportTrial({verify})
  const db=trials.readTrial('search-3','divert')
  const candidates=db.jobs.filter(j=>j.proof.row.seat===0&&j.proof.row.config.fog==='off')
  const edits=candidates.filter(t=>db.rows[t.j].x).sort((a,b)=>db.rows[a.j].round-db.rows[b.j].round)
  const quiet=candidates.find(t=>!db.rows[t.j].x)
  assert.ok(edits.length)
  const cleanup=[],rows=[],M=runtime(),undo=installKnownForts(M)
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:msg=>{throw Error(msg)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const name of ['Mistvale-Pressure.html','Mistvale-Pressure-FFA.html']){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      const hash=await page.locator('meta[name="mistvale-pressure-model"]').getAttribute('content')
      assert.equal(hash,receipt.hash)
      const campaign=await page.evaluate(()=>MV.v1313Model.weights.campaign)
      assert.equal(digest(campaign),receipt.hash)
      if(name.includes('FFA'))assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes),'string')
    }
    for(const job of [...edits.slice(0,2),quiet].filter(Boolean))rows.push(await compare(page,M,job))
    assert.ok(rows.some(r=>r.altered&&r.after>0))
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={revision,receipt,source:db.summary.hash,rows,orders:rows.reduce((n,t)=>n+t.count,0)}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision,orders:summary.orders,rows}))
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
