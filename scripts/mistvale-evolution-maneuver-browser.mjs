// Native mini-fixtures on two previously used development batches only.
// Enemy turns stay in the Node harness. Never pass them to a page or model.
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
import {setup,control,match,load} from './mistvale-evolution-frontier-arena-control.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {visible} from './mistvale-evolution-frontier-browser.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {candidate,exportTrial,pages} from './mistvale-evolution-maneuver-export.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['maneuver-stage','maneuver-export','maneuver-intent-fit','known-forts','runtime','frontier-browser',
  'frontier-arena-control','sentinel-browser','rendezvous-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const ids=[[32,1163,'off'],[31,1142,'all']]

export function native(M){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {model,plan,seal}=frozen()
  assert.equal(seal.key,candidate)
  return ids.map(([index,i,fog])=>{
    assert.ok([31,32].includes(index))
    const env=setup(index,true),job=env.jobs.find(t=>t.task.i===i&&!t.task.seat)
    const {proof,data:base,row}=load(env,job)
    assert.equal(proof.row.config.fog,fog)
    assert.ok(!plan.terrains.includes(row.terrain))
    const log=[]
    const data=match(M,proof,env.weights.policy,ctx=>staged(M,{fallback:control(ctx),notify:ctx.notify},model.x,'both',log))
    check({proof,base},data)
    assert.deepEqual(log.flatMap(t=>t.commands.map(a=>({...a,round:t.round}))),data.events.map(({offset,...e})=>e))
    const first=data.events[0]
    assert.ok(first)
    const until=Math.min(30,data.events.at(-1).round+1,data.result.outAt[0]??data.result.rounds)
    const diff=data.trace.findIndex((t,j)=>JSON.stringify(t)!==JSON.stringify(base.trace[j]))
    assert.ok(diff>=first.offset&&data.trace[diff][0]===0)
    console.log('native',index,i,until,data.events.length)
    return {proof,data,index,i,fog,until,control:row.link,firstChange:diff}
  })
}

// Unknown terrain is impassable in this test projection. Public castle
// headings remain available. Other hidden map objects are never sent.
export function masked(M,live){
  const s=M.v4Visible(live)
  assert.ok(s.fog&&s.ffaId&&!s.seat&&!s.side&&!('rng' in s))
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
  let last,round,probe,driver,event
  return async input=>{
    if(!input){
      MV.scenarioMap=prev
      if(last)MV.v1313Carry(last,null)
      return null
    }
    const {v}=input
    if(navigator.onLine||v.seed||v.config.seed||v.side||v.seat||'rng' in v)throw Error('Private observation')
    if(v.fog){
      layout=input.layout
      probe??=MV.maneuverProbe(e=>{event=e})
      MV.moves=(s,id,...args)=>!s.side&&s.config===v.config&&input.routes[id]?input.routes[id]:moves(s,id,...args)
      // Guard sites normally derive from the full map. The probe needs
      // only occupied public cells for landing checks and path blockers.
      MV.wildUnits=()=>input.guards
      MV.wildAt=(s,p)=>input.guards.find(t=>t.x===p.x&&t.y===p.y&&t.z===(p.z??0))
      try{
        if(round!==v.round){driver=probe(v);round=v.round}
        event=null
        const action=driver.next(v)
        return JSON.parse(JSON.stringify({action,event}))
      }finally{MV.moves=moves; MV.wildAt=wildAt; MV.wildUnits=wildUnits}
    }
    if(last)MV.v1313Carry(last,v)
    last=v
    const actual=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=actual.next(v)
    return JSON.parse(JSON.stringify({action,event:actual.maneuverChange}))
  }
}
export function agree(result,action,expected,offset,masked){
  if(!masked||expected)assert.deepEqual(result.action,action,'Different command at '+offset)
  else assert.equal(result.action,null,'Unexpected custom order before fallback '+offset)
  if(expected)assert.deepEqual({...result.event,offset},expected,'Different tactic at '+offset)
  else assert.equal(result.event,null)
}
export async function compare(page,M,{proof,data,index,i,until,control,fog,firstChange}){
  const g=open(proof.row.config),seen=new Set(),events=new Map(data.events.map(t=>[t.offset,t]))
  let runner,stop=null
  const limited=fog!=='off',actions=[],commands=[]
  let calls=0
  try{
    const layout=limited?null:publicOnly(M.mapOf(visible(M,g.view())))
    if(layout)assert.equal(digest(layout.tiles),data.terrain)
    assert.equal(g.s.rng>>>0,data.combat)
    runner=await page.evaluateHandle(host,layout)
    for(const [j,[k,r,a]] of data.trace.entries()){
      if(r>until)break
      assert.deepEqual([k,r],[g.side,g.s.round])
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===0&&stop!==r&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        const input=limited?masked(M,v):{v:visible(M,v)}
        const actual=await runner.evaluate((next,input)=>next(input),input)
        calls++
        const item=events.get(j)
        agree(actual,a,item,j,limited)
        if(!actual.action)stop=r
        else actions.push(actual.action)
        if(item)commands.push({...actual.event,offset:j})
      }
      g.act(a)
    }
    assert.deepEqual(commands,data.events)
    const stages=Object.fromEntries(Object.entries(Object.groupBy(commands,t=>t.stage)).map(([k,v])=>[k,v.length]))
    return {index,i,seat:0,fog,until,control,firstChange,scope:limited?'custom-prefix':'including-shared',
      calls,orders:actions.length,hash:digest(actions),commands,stages}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false}={}){
  const {folder,receipt}=exportTrial({verify})
  const M=runtime(),undo=installKnownForts(M),cleanup=[],runs=[]
  try{
    const samples=native(M)
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const name of pages){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-maneuver-model"]').getAttribute('content'),receipt.hash)
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
      const rows=[]
      for(const t of samples){
        const r=await compare(page,M,t)
        console.log(name,r.i,r.orders,r.stages)
        rows.push(r)
      }
      for(const stage of ['deploy','exchange','finish'])assert.ok(rows.some(t=>t.stages[stage]))
      runs.push({name,rows})
    }
    assert.deepEqual(runs[0].rows,runs[1].rows)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={revision,receipt,runs}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision}))
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
