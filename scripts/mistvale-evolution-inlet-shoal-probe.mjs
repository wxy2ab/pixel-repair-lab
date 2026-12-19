// SEARCH only. Stream the native game one paid command at a time. The
// scheduler never receives an interrupted terminal, opponent order or tape.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,digest,save,home,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {actor,menu} from './mistvale-evolution-inlet-grid.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {meter,scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {search} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {root as fit} from './mistvale-evolution-inlet-shoal-fit.mjs'
import {data} from './mistvale-evolution-inlet-shoal-log.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-shoal-probe.mjs')])
export const root=join(home,'..','inlet-shoal-probe',revision)
function checkSetup(map,seat,config){
  validate([map],'search')
  assert.ok(map.seats.includes(seat)&&(!config.split||config.split==='search'))
}
// Supply one installed known-forts/protectedView pair per engine. Each arm
// starts from a new game and fresh per-seat V13.12 memory. The optional
// recorder is called only after stopping or settling the current game.
export function runPaid(M,mask,map,seat,config,record=()=>{}){
  checkSetup(map,seat,config)
  const group=domain(map.config)
  return (arm,available,stop)=>{
    assert.ok(menu(group).includes(arm)&&Number.isSafeInteger(available)&&available>0)
    const g=open(map.config),interrupt=Symbol('budget')
    try{
      const trace=[],orders=map.seats.map(()=>[]),observations=[],points=[],charge=meter()
      const view=g.view,act=g.act,combat=g.s.rng=g.s.rng>>>0
      eq(digest(M.mapOf(view()).tiles),map.terrain)
      g.view=()=>{const v=view();v.config.seed=0;return v}
      const players=map.seats.map(k=>{
        const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
        if(k!==seat)return mask.wrap(base)
        const ctx={fallback:base,notify:e=>{
          assert.ok(e?.action&&typeof e.stage==='string')
          orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
        }}
        const observe=value=>observations.push({offset:trace.length,value})
        const start=actor(group,arm,config)(M,ctx,base,observe)
        return mask.wrap(checked(M,ctx,start,()=>assert.fail('Invalid command')))
      })
      let why='terminal',result
      g.act=a=>{
        assert.ok(trace.length<available)
        const k=g.side,r=g.s.round,events=act(a)
        assert.ok(events)
        trace.push([k,r,a])
        const paid=trace.length,point=k===seat?charge(paid,r,a):null
        // A real terminal at exactly the last available command is paid.
        // A nonterminal gate gets priority over cap, as in playback().
        if(g.s.phase==='playing'){
          if(point){
            points.push(point)
            if(stop(point)){why='stop';throw interrupt}
          }
          if(paid===available){why='cap';throw interrupt}
        }
        return events
      }
      try{result=play(g,players)}catch(e){if(e!==interrupt)throw e}
      const paid=trace.length
      for(const e of orders[seat])eq(trace[e.offset],[seat,e.round,e.action])
      const data={terrain:map.terrain,combat,trace,hash:traceHash(trace),repairs:[]}
      const one={data,orders,calls:orders.map(()=>null),observations}
      const outcome={paid}
      if(why==='terminal'){
        assert.ok(result&&result.reason!=='playing')
        data.result=result
        outcome.y=terminal(data,seat)
      }else{
        eq(g.s.phase,'playing')
        eq(paid,why==='cap'?available:points.at(-1).spent)
      }
      record({arm,available,paid,why,points,one})
      return outcome
    }finally{g.dispose()}
  }
}
// Base is already paid for and may be used as a full reference. The cost
// returned by search is the additional budget, never more than twice base.
export function reference(baseData,seat){
  const b=terminal(baseData,seat),observe=meter(),ref=[]
  eq(baseData.repairs,[])
  for(const [j,[k,r,a]] of baseData.trace.entries())if(k===seat){
    const point=observe(j+1,r,a)
    if(point&&point.spent<b.actions)ref.push(point)
  }
  return {b,ref}
}
export function resolve(M,mask,map,seat,config,model,rule,baseData,record){
  checkSetup(map,seat,config)
  eq([baseData.terrain,baseData.combat],[map.terrain,map.config.seed>>>0])
  const {b,ref}=reference(baseData,seat),c=scene(map.config,seat)
  return search(model,c,b,ref,rule,runPaid(M,mask,map,seat,config,record))
}

const ticketKey='0b08c8fb0fbc742e261218fe6665896d22c47a4c4fd5f01b5a1ee78f8e798fb0'
const testKey='fa03f1cd372bb2eca55a903a66a404f1d9b109fc810ba67054b973f5e2d53443'
const sample=[[7521,0],[7515,1],[7476,0],[7582,2],[7592,2]]
export function inputs(){
  const training=get(fit,'plan'),model=get(fit,'model'),ticket=get(fit,'ticket'),seal=get(fit,'summary')
  eq([digest(ticket),seal.ticket,seal.test,digest(model),training.split,digest(training),training.test],
    [ticketKey,ticketKey,testKey,ticket.model,'search',ticket.plan,[205,210]])
  const rule=ticket.chosen.search
  const plan={revision,engine:environment(),opponent,split:'search',usage:'known cases for parity only',
    ticketKey,testKey,model:ticket.model,rule,sample}
  return {plan,model,rule}
}
export function fixture(i,seat){
  const index=Math.floor(i/36)
  assert.ok(index>=205&&index<=210)
  const q=get(grid,'batch-'+index),dir=join(grid,String(index),q.grid)
  const plan=get(dir,'plan'),rows=get(dir,'rows'),j=rows.findIndex(t=>t.i===i&&t.seat===seat)
  eq([plan.index,digest(plan),plan.config.split,digest(rows)],[index,q.grid,'search',q.hash])
  assert.ok(j!==-1)
  const map=plan.maps.find(m=>m.i===i),t=rows[j]
  const read=arm=>{
    const a=artifact({plan,dir,grid:q.grid},j,arm)
    eq([a.link,terminal(a.one.data,seat),a.receipt.repairs],[t.links[arm],t.results[arm],0])
    return a
  }
  return {map,seat,config:plan.config,base:read('base'),read}
}
// The parity harness may consult the archived candidate only after the
// actual search has returned. runPaid and resolve need no candidate files.
function compare(M,mask,i,seat,model,rule,verify){
  const {map,config,base,read}=fixture(i,seat),runs=[]
  const call=resolve(M,mask,map,seat,config,model,rule,base.one.data,r=>runs.push(r))
  const frozen=get(fit,'test')
  eq(digest(frozen),testKey)
  const prior=frozen.find(t=>t.i===i&&t.seat===seat),logs=data(map.index).find(t=>t.i===i&&t.seat===seat)
  eq([call,prior.terrain,logs.terrain,runs.length],[prior.calls.switch,map.terrain,map.terrain,call.log.length])
  eq(reference(base.one.data,seat),{b:prior.results.base,ref:logs.paths.base})
  const details=[]
  for(const [j,run] of runs.entries()){
    const {arm,paid,points,one,why}=run,step=call.log[j],archived=read(arm),src=archived.one.data
    eq([arm,paid,one.data.combat,one.data.trace],[step.k,step.paid,src.combat,src.trace.slice(0,paid)])
    eq(points,logs.paths[arm].filter(t=>t.spent<=paid))
    if(why==='terminal'){
      eq(one.data,src)
      assert.ok(['hit','miss'].includes(step.reason))
    }else{
      assert.ok(paid<src.trace.length&&!Object.hasOwn(one.data,'result'))
      eq(why,step.reason==='cap'?'cap':'stop')
    }
    save(join(root,i+'-'+seat),arm,run,verify)
    details.push({arm,reason:step.reason,paid,available:run.available,checkpoints:points.length,
      trace:one.data.hash,link:archived.link,record:digest(run)})
  }
  const row={i,seat,base:base.link,limit:prior.results.base.actions*2,call,details}
  save(join(root,i+'-'+seat),'checked',row,verify)
  console.log(JSON.stringify({i,seat,call}))
  return row
}
export function run(verify){
  const {plan,model,rule}=inputs()
  let undo,mask
  try{
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    console.log(root)
    save(root,'plan',plan,verify)
    const rows=sample.map(([i,s])=>compare(M,mask,i,s,model,rule,verify))
    const sum=f=>rows.reduce((n,r)=>n+f(r),0)
    const seal={key:digest(plan),rows:rows.map(digest),runs:sum(r=>r.details.length),
      spent:sum(r=>r.call.spent),hits:sum(r=>+!!r.call.hit)}
    save(root,'summary',seal,verify)
    console.log(JSON.stringify(seal))
  }finally{mask?.close();undo?.()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
