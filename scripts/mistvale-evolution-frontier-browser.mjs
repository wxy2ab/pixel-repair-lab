// Development-only parity check. Chromium receives one public view at a
// time. Only the offline Node verifier advances opponents' recorded orders.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {folder as arena,prepare} from './mistvale-evolution-frontier-arena.mjs'
import {load,inspect} from './mistvale-evolution-frontier-arena-control.mjs'
import {publicOnly,observation} from './mistvale-evolution-sentinel-browser.mjs'
import {reserve,exportTrial,pages} from './mistvale-evolution-frontier-export.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['frontier-export','frontier-arena','frontier-arena-control','frontier-policy','known-forts',
    'sentinel-browser','runtime','rendezvous-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const plan='9b10a40a35cae5d5ea4779d58e23672b4823edb79c428583794fb90d815e5aad'

export function visible(M,v){
  const s=observation(M,v)
  assert.equal(s.commands.length,s.gold.length)
  for(const command of s.commands.slice(1))assert.deepEqual(command,{points:0,used:false})
  for(const key of ['history','orders','moves','log','logs','actions','enemies','decisions','observations']){
    assert.ok(!(key in s),'Unexpected command history '+key)
  }
  return s
}
export function samples(){
  const db=prepare(true)
  assert.equal(db.id,plan)
  assert.deepEqual(read(join(arena,'plan.json')),db.plan)
  assert.deepEqual(db.plan.policy,reserve)
  // Control, same-unit redirect, then successive redirects through a
  // complete intervention window. No final scores enter the selection.
  return [[1118,8],[1124,19],[1163,12]].map(([i,until])=>{
    const t=db.jobs.find(t=>t.task.i===i&&t.task.seat===0)
    assert.ok(t.repeat)
    const env=db.envs.find(e=>e.index===t.index)
    const {proof,data:base,row}=load(env,env.jobs[t.j])
    assert.equal(proof.row.config.fog,'off')
    const {data,link}=packed(t.file)
    assert.equal(link,digest([t.key,proof,data]))
    assert.deepEqual(inspect(proof,data),check({proof,base},data))
    const first=data.events[0]
    assert.equal(!!first,t.applied)
    if(first){
      assert.deepEqual(base.trace[first.offset],[0,first.round,first.original])
      assert.notDeepEqual(first.original,first.action)
      assert.ok(first.round<until&&data.events.at(-1).round<=until)
    }
    return {index:t.index,i,link,control:row.link,proof,data,until}
  })
}

// This function is serialized to the disconnected page. No event list,
// opponent command, opponent controller, private seed or terminal is passed.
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
      throw Error('Invalid public observation')
    if(last)MV.v1313Carry(last,v)
    last=v
    const moves=MV.moves
    const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=driver.next(v)
    if(moves!==MV.moves)throw Error('Leaked reserve movement filter')
    return JSON.parse(JSON.stringify({action,event:driver.frontierChange}))
  }
}

export function compareOrder(actual,expected,event,offset){
  assert.deepEqual(actual.action,expected,'Different order at '+offset)
  if(!event){assert.equal(actual.event,null);return}
  assert.equal(event.offset,offset)
  assert.equal(event.stage,'frontier')
  assert.deepEqual(event.action,expected)
  assert.notDeepEqual(event.action,event.original)
  assert.deepEqual({...actual.event,offset},event,'Different deployment decision at '+offset)
}
export async function compare(page,M,{index,i,link,control,proof,data,until}){
  const {config,seat,terrain}=proof.row
  assert.equal(seat,0)
  const g=open(config)
  let runner
  try{
    const events=new Map(data.events.map(t=>[t.offset,t])),seen=new Set(),orders=[],changes=[]
    const layout=publicOnly(M.mapOf(visible(M,g.view())))
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,data.combat)
    runner=await page.evaluateHandle(host,layout)
    let ends=0
    for(const [offset,[k,r,a]] of data.trace.entries()){
      if(r>until)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat){
        const v=visible(M,g.view())
        const out=await runner.evaluate((next,frame)=>next(frame),v)
        const event=events.get(offset)
        compareOrder(out,a,event,offset)
        if(event)changes.push({...out.event,offset})
        orders.push(out.action)
        ends+=+(a.kind==='end')
      }
      g.act(structuredClone(a))
    }
    assert.deepEqual(changes,data.events)
    assert.equal(ends,until)
    return {index,i,seat,players:config.races.length,link,control,until,ends,count:orders.length,
      hash:digest(orders),changes}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false}={}){
  const {folder,receipt}=exportTrial({verify}),cases=samples()
  const M=runtime(),undo=installKnownForts(M),cleanup=[],runs=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const name of pages){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-frontier-model"]').getAttribute('content'),receipt.hash)
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
      assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes==='string'),name.includes('FFA'))
      const rows=[]
      for(const t of cases){
        const r=await compare(page,M,t)
        assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes),'string')
        rows.push(r)
        console.log(name,r.index,r.i,r.count,r.changes.length)
      }
      assert.ok(rows.some(t=>!t.changes.length)&&rows.some(t=>t.changes.length>1))
      runs.push({name,rows,orders:rows.reduce((a,t)=>a+t.count,0)})
    }
    assert.deepEqual(runs[0].rows,runs[1].rows)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={revision,receipt,plan,runs,orders:runs.reduce((a,t)=>a+t.orders,0)}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision,orders:summary.orders}))
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
