// Parity fixtures come only from the search archives. Archived orders are
// advanced by Node. Chromium receives one public observation per decision,
// never the expected action, an opponent order, or a future frame.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {beacon,act} from './mistvale-evolution-beacon-policy.mjs'
import {setup,original,home} from './mistvale-evolution-compass-games.mjs'
import {ledger,validate} from './mistvale-evolution-beacon-data.mjs'
import {location} from './mistvale-evolution-compass-muster-series.mjs'
import {read} from './mistvale-v13-auto-jobs.mjs'
import {exportTrial,pages} from './mistvale-evolution-beacon-export.mjs'
import {frozen as stages} from './mistvale-evolution-maneuver-intent-fit.mjs'

const source=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['beacon-export','beacon-orders','beacon-policy','beacon-data','compass-games','compass-muster-series','council-browser',
    'council-games','routing-games','runtime','sentinel-browser','adaptive-driver','known-forts']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])

function branch(model,decision){
  if(!decision)return {route:'no-window',arm:'keep'}
  const arm=act(model.rule,decision.x)?'muster':'keep'
  return {arm,route:arm}
}
// No ranking by terminal results, casualties, or actual later actions. Pick
// one early public window per branch and fog condition, plus a control.
export function pick(model,records){
  const cases=new Map()
  for(const [j,{decision}] of records.entries()){
    const {arm,route}=branch(model,decision)
    const fog=Boolean(decision?.x.fog),round=decision?.round??0
    const key=route+'/'+fog,before=cases.get(key)
    if(!before||round<before.round)cases.set(key,{route,arm,j,round,fog})
  }
  return [...cases.values()]
}
export function fixture(model,entry,source,old){
  const {proof,env}=source,{i,index,seat}=entry.t
  assert.deepEqual([proof.row.split,proof.row.seat],['search',seat])
  const base=original(entry,source)
  const book=read(join(location,String(index),'summary.json'))
  const record=packed(join(home,'muster',book.key,'games',i+'-'+seat+'.json.gz'))
  const {decision:d}=old,{arm,route}=branch(model,d)
  assert.equal(old.base.hash,base.hash)
  assert.equal(old.alternative.hash,record.data.hash)
  validate(base,record.data,seat,d)
  const data=arm==='keep'?base:record.data,events=data.events
  const fog=proof.row.config.fog,expected=[]
  if(d){
    assert.equal(!!d.x.fog,fog!=='off')
    assert.deepEqual(data.trace[d.offset].slice(0,2),[seat,d.round])
    expected.push({...d,accepted:arm==='muster'})
  }
  const until=d?Math.max(d.round,events.at(-1)?.round??0)+1:data.trace.at(-1)[1]
  return {proof,policy:env.config.policy,data,events,expected,index,i,seat,route,until,link:record.link,fog}
}
export function samples(model,indices){
  assert.ok(indices.length&&indices.every(i=>Number.isInteger(i)&&i>=8&&i<=13)&&new Set(indices).size===indices.length)
  const get=input(),records=[],tasks=[],fit=stages()
  assert.deepEqual(model.intent,fit.model.x)
  for(const index of indices){
    const db=setup(index)
    assert.equal(db.plan.fit,fit.seal.key)
    const {rows}=ledger(index)
    assert.equal(rows.length,108)
    records.push(...rows)
    tasks.push(...db.tasks)
  }
  return pick(model,records).map(({j,route})=>{
    const entry=tasks[j],sample=fixture(model,entry,get(entry.t),records[j])
    assert.equal(sample.route,route)
    return sample
  })
}
// Unknown terrain is impassable in this test projection. Public castle
// headings remain available. Other hidden map objects are never sent.
export function masked(M,live,seat){
  const s=M.v4Visible(live)
  assert.ok(s.fog&&s.ffaId&&s.seat===seat&&!s.side&&!('rng' in s))
  for(let k=1;k<s.gold.length;k++){
    assert.equal(s.gold[k],0)
    assert.deepEqual(s.commands[k],{points:0,used:false})
    assert.ok(Object.values(s.eco.stocks[k]).every(n=>!n))
  }
  const known=p=>M.explored(s,p)
  assert.ok(s.units.every(t=>!t.side||known(t)))
  const {w,h,rules,limit,spawns,tiles,loot,economy,realms}=M.mapOf(s)
  const point=p=>({x:p.x,y:p.y,z:p.z??0})
  const ground=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    known({x,y,z:0})?tiles[y][x]:'m').join(''))
  const homes=spawns.filter(t=>t.type==='leader'||known(t)).map(({x,y,z,side,type})=>({x,y,z:z??0,side,type}))
  const layout={w,h,limit,rules,realms,tiles:ground,spawns:homes,layers:[{w,h,z:0,tiles:ground,spawns:homes}],
    portals:[],loot:loot.filter(known).map(point),economy:{plots:economy.plots.filter(known).map(point)}}
  // Only legal, already explored paths for acting pieces, excluding other
  // players. A projected enemy instead uses the masked board from scratch.
  const routes={}
  for(const t of s.units)if(!t.side&&!t.guard&&t.mp&&!t.acted){
    routes[t.id]=M.moves(live,t.id,false).filter(p=>known(p)&&p.path.every(known))
      .map(p=>({...point(p),cost:p.cost,path:p.path.map(point)}))
  }
  const guards=(M.wildUnits?.(s)??[]).filter(known).map(point)
  return publicOnly({v:{...s,seed:0,config:{...s.config,seed:0}},layout,routes,guards})
}

function host(layout){
  const prev=MV.scenarioMap,moves=MV.moves,wildAt=MV.wildAt,wildUnits=MV.wildUnits
  MV.scenarioMap=v=>v.ffaId?layout:prev(v)
  let last,round,probe,driver,change,vote
  return async input=>{
    if(!input){
      MV.scenarioMap=prev
      if(last)MV.v1313Carry(last,null)
      return null
    }
    const {v}=input
    if(navigator.onLine||v.seed||v.config.seed||v.side||'rng' in v)throw Error('Private observation')
    if(v.fog){
      layout=input.layout
      probe??=MV.beaconPrefix(e=>{change=e},e=>{vote=e})
      MV.moves=(s,id,...args)=>!s.side&&s.config===v.config&&input.routes[id]?input.routes[id]:moves(s,id,...args)
      // Guard sites normally derive from the full map. The probe needs
      // only occupied public cells for landing checks and path blockers.
      MV.wildUnits=()=>input.guards
      MV.wildAt=(s,p)=>input.guards.find(t=>t.x===p.x&&t.y===p.y&&t.z===(p.z??0))
      try{
        change=vote=null
        if(round!==v.round){driver=probe(v);round=v.round}
        const action=driver.next(v)
        return JSON.parse(JSON.stringify({action,change,vote}))
      }finally{MV.moves=moves; MV.wildAt=wildAt; MV.wildUnits=wildUnits}
    }
    if(last)MV.v1313Carry(last,v)
    last=v
    const turn=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=turn.next(v)
    return JSON.parse(JSON.stringify({action,change:turn.beaconChange,vote:turn.beaconVote}))
  }
}
export async function compare(page,M,model,sample){
  const {proof,policy,data,events,expected,index,i,seat,route,until,link,fog}=sample
  const limited=fog!=='off',memory={},weights=proof.pool.champion
  assert.equal(digest(policy),digest(await page.evaluate(()=>MV.v1313Model.weights.campaign.shared)))
  let change,vote,driver,round,runner,stop,calls=0
  const ctx=parent({notify:e=>{change=e},fallback:(v,select)=>limited?{next:()=>null}:
    adaptiveDriver(M,M.v1313Turn,v,{memory,weights},select)},policy)
  const native=checked(M,ctx,beacon(M,ctx,model,e=>{vote=e}))
  const g=open(proof.row.config),seen=[],commands=[],orders=[],started=new Set()
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    for(const [j,[k,r,a]] of data.trace.entries()){
      if(r>until)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!started.has(k)){
        const initial=g.view()
        initial.config.seed=0
        M.wildUnits(initial)
        started.add(k)
      }
      if(k===seat&&stop!==r&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=limited?masked(M,v,seat):{v:publicFrame(M,v,seat)}
        if(!runner){
          const layout=limited?null:publicOnly(M.mapOf(frame.v))
          if(layout)assert.equal(digest(layout.tiles),data.terrain)
          runner=await page.evaluateHandle(host,layout)
        }
        change=vote=null
        if(round!==r){driver=native(v);round=r}
        const action=driver.next(v)
        const where='search-'+index+' map '+i+' seat '+seat+' offset '+j
        if(limited&&!action)stop=r
        else assert.deepEqual(action,a,'Archive mismatch '+where)
        const actual=await runner.evaluate((next,v)=>next(v),frame)
        calls++
        assert.deepEqual(actual,{action,change,vote},'Page mismatch '+where)
        if(change)commands.push({...actual.change,offset:j})
        if(vote)seen.push({...actual.vote,offset:j})
        if(action)orders.push([j,actual.action])
      }
      g.act(a)
    }
    assert.deepEqual(commands,events)
    assert.deepEqual(seen,expected)
    const stages=Object.fromEntries(Object.entries(Object.groupBy(commands,e=>e.stage)).map(([k,a])=>[k,a.length]))
    return {index,i,seat,link,route,until,fog,scope:limited?'before-fallback':'all-own-orders',calls,
      orders:orders.length,hash:digest(orders),stages,
      votes:seen.map(({x,...t})=>({...t,fields:digest(x)})),commands:digest(commands)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false,key,indices=[12,8,9]}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,model}=await exportTrial({verify,key})
  const cases=samples(model,indices)
  assert.ok(cases.length&&cases.some(t=>t.expected.length),'Missing public decision')
  const M=runtime(),undo=installKnownForts(M),cleanup=[],runs=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const name of pages){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-beacon-model"]').getAttribute('content'),receipt.hash)
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
      const rows=[]
      for(const sample of cases){
        const row=await compare(page,M,model,sample)
        console.log(name,row.i,row.seat,row.orders,row.stages,row.route)
        rows.push(row)
      }
      runs.push({name,rows})
    }
    assert.deepEqual(runs[0].rows,runs[1].rows)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const revision=digest({source,indices})
  const summary={revision,source,indices,receipt,runs}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision}))
  return summary
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},key:{type:'string'},indices:{type:'string'}}})
  await exercise({...values,indices:values.indices?.split(',').map(Number)})
}
