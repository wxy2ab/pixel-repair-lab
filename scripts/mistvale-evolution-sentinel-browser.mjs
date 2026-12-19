// The training archive stays on the Node side. The network-disabled page
// receives only public map geometry and one current visible board at a time.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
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
import {setup,unpack} from './mistvale-evolution-sentinel-trials.mjs'
import {candidate,exportTrial,pages} from './mistvale-evolution-sentinel-export.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['sentinel-export','sentinel-trials','sentinel-policy','sentinel-observe','pressure','known-forts','runtime']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])

// Check the masks after obtaining the seat-relative view from the real
// engine. Do not accept a raw board or infer the enemy's missing stock.
export function publicOnly(value){
  JSON.stringify(value,(k,x)=>{
    if(k==='seed'&&x!==0)throw Error('Unmasked seed')
    if(/^(?:rng|combat|labels?|trace|events|proof|winner|weights|memory|timing|opponentPool|checkpoint|outAt|replay)$/i.test(k))
      throw Error('Private field '+k)
    return x
  })
  return value
}
export function observation(M,v){
  assert.ok(!v.side&&!v.seat&&!v.fog&&v.ffaId&&v.config.fog==='off')
  assert.ok(!('rng' in v)&&!('rng' in (v.eco??{})))
  const s=M.v4Visible(v)
  const out={...s,seed:0,config:{...s.config,seed:0}}
  for(let i=1;i<out.gold.length;i++){
    assert.equal(out.gold[i],0)
    assert.ok(Object.values(out.eco.stocks[i]).every(t=>t===0))
    assert.ok(!out.commands[i].points&&!out.commands[i].used)
  }
  return publicOnly(out)
}
export function samples(){
  return [5,6,7].map(index=>{
    const db=setup(index)
    assert.equal(db.plan.alarm,candidate)
    const options=db.jobs.filter(t=>t.mode==='live'&&t.record.proof.row.seat===0&&
      t.record.proof.row.config.fog==='off'&&existsSync(t.file))
      .map(t=>({t,...unpack(t)})).filter(x=>!!x.row.event===(index!==6))
      .sort((a,b)=>a.row.j-b.row.j)
    assert.ok(options.length,'Missing public control or intervention for search-'+index)
    const {t,row,data}=options[0]
    return {index,key:db.key,job:t.record,row,data,until:data.events[0]?.round??t.pick[0].round}
  })
}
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
    if(navigator.onLine||v.config.seed!==0||v.seed!==0||v.side||v.seat||v.fog||'rng' in v)
      throw Error('Invalid Sentinel observation')
    if(last)MV.v1313Carry(last,v)
    last=v
    const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=driver.next(v)
    const lord=v.units.find(u=>!u.side&&u.type==='leader')
    const move=action?.kind==='move'&&action.id===lord?.id
    const proposal=move||action?.kind==='end'?MV.sentinelProposal(v):null
    return JSON.parse(JSON.stringify({action,proposal}))
  }
}
export function verifyProposal(result,event){
  assert.deepEqual(result.action,event.action)
  const {action,risk,gain,x}=event
  assert.deepEqual(result.proposal,{action,risk,gain,x})
  assert.equal(event.original.kind,'end')
  return digest(result.proposal)
}
export async function compare(page,M,{index,key,job,row,data,until}){
  const {config,seat,terrain}=job.proof.row
  const change=data.events[0],g=open(config)
  let runner
  try{
    const orders=[],seen=new Set()
    const first=observation(M,g.view()),layout=publicOnly(M.mapOf(first))
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,data.combat)
    runner=await page.evaluateHandle(host,layout)
    let proposal=null,returned=false,ends=0
    for(const [j,[k,r,a]]of data.trace.entries()){
      if(r>until)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      const v=g.view()
      v.config.seed=0
      if(!seen.has(k)){M.wildUnits(v);seen.add(k)}
      if(k===seat){
        const result=await runner.evaluate((next,state)=>next(state),observation(M,v))
        assert.deepEqual(result.action,a,'Sentinel command mismatch at '+index+'/'+row.j+'/'+j)
        if(change?.offset===j){
          assert.deepEqual(change.original,job.base.trace[j][2])
          proposal=verifyProposal(result,change)
        }
        if(change&&j===change.offset+1){
          assert.deepEqual(result.action,change.original)
          returned=true
        }
        if(!change&&result.action.kind==='end')assert.equal(result.proposal,null)
        ends+=+(result.action.kind==='end')
        orders.push(result.action)
      }
      g.act(structuredClone(a))
    }
    assert.equal(!!proposal,!!change)
    assert.equal(returned,!!change)
    assert.ok(orders.length&&ends>0)
    return {index,key,j:row.j,seat,players:config.races.length,link:row.link,until,proposal,
      returned,ends,count:orders.length,hash:digest(orders)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false}={}){
  const {folder,receipt}=exportTrial({verify})
  const cases=samples(),M=runtime(),undo=installKnownForts(M),cleanup=[],runs=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const name of pages){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      const hash=await page.locator('meta[name="mistvale-sentinel-model"]').getAttribute('content')
      assert.equal(hash,receipt.hash)
      const campaign=await page.evaluate(()=>MV.v1313Model.weights.campaign)
      assert.equal(digest(campaign),receipt.hash)
      assert.equal(await page.evaluate(()=>typeof MV.sentinelProposal),'function')
      assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes==='string'),name.includes('FFA'))
      const rows=[]
      for(const t of cases){
        const r=await compare(page,M,t)
        rows.push(r)
        console.log(name,r.index,r.j,r.count,!!r.proposal)
      }
      assert.ok(rows.some(t=>t.proposal)&&rows.some(t=>!t.proposal))
      runs.push({name,rows,orders:rows.reduce((a,t)=>a+t.count,0)})
    }
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={revision,receipt,runs,orders:runs.reduce((a,t)=>a+t.orders,0)}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision,orders:summary.orders}))
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
