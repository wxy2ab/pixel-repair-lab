// Offline only. Read sealed SEARCH controls. Never write an archive, refit
// the model, change a live rule, or condition on who ultimately won.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {Script} from 'node:vm'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {alert} from './mistvale-evolution-inlet-lance-osprey-burst.mjs'
import {modes,risk} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
import {supply} from './mistvale-evolution-inlet-lance-osprey-supply.mjs'

const eq=assert.deepEqual
const types=['vigor','cloak','veilmist','oakbalm']
const entries=(keys,fn)=>Object.fromEntries(keys.map(k=>[k,fn(k)]))
const any=p=>modes.some(k=>!!p[k])
const orders=(M,s)=>entries(modes,k=>supply(M,s,k))
const programs=['economy','v11-command'].map(name=>new Script(
  readFileSync(new URL('../games/mistvale/'+name+'.js',import.meta.url),'utf8'),{filename:name+'.js'}))

// townLimits reads a closure over the map, not config.townLimits. Bind the
// unmodified native quote, payment and action code to a private rules object.
// None of train/craft/buy/sell needs the map's layout or an opponent's stock.
function town(M,limits){
  const api={mapOf:()=>({rules:{townLimits:limits}})}
  for(const k of ['defeated','v4Visible','strategyFork','itemAction','stats','distance'])api[k]=M[k]
  for(const p of programs)p.runInNewContext({MV:api})
  return api
}
function copy(M,v){
  const publicView=M.v4Visible(v)
  assert.notEqual(publicView,v)
  publicView.config=Object.defineProperties({},{
    ...Object.getOwnPropertyDescriptors(publicView.config),seed:{value:0,enumerable:true}
  })
  const s=M.strategyFork(publicView,0)
  for(const k of ['gold','config','units','eco','bag'])assert.notEqual(s[k],v[k])
  assert.notEqual(M.ecoStock(s,0),M.ecoStock(v,0))
  return s
}
function constraints(M,s,lord,type){
  const E=M.economy,course=type==='vigor',gear=type==='cloak'
  const r=course?E.courses[type]:E.recipes[type],held=!course&&!!s.bag[type]
  const slot=(course?lord.training?.[r.slot]:gear?lord.gear:lord.tonic?.item)??null
  const building=!held&&!E.has(s,0,r.need,r.branch,r.level)
  const stock=M.ecoStock(s,0),missing={}
  let cash=0
  if(!held)for(const [k,n] of Object.entries(r.cost))if(n>stock[k]){
    missing[k]=n-stock[k]
    cash+=missing[k]*E.prices(s,k).buy
  }
  return {slot,building,held,missing,cash,blocked:held?null:M.townBlocked(s,course?'train':'craft')??null}
}
function minimum(M,s,n){
  for(let extra=0;extra<=n;extra++){
    const t=copy(M,s)
    t.gold[0]+=extra
    const plans=orders(M,t)
    if(any(plans))return {extra,plans}
  }
  return null
}
export function diagnose(M,v){
  const s=copy(M,v),lord=s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
  assert.ok(lord)
  const limits=M.townLimits(v),used=M.townCounts(v),stock={...M.ecoStock(s,0)}
  const gaps=entries(types,k=>constraints(M,s,lord,k))
  const baseline=orders(M,v),normal=town(M,limits),free=town(M,{})
  eq({...normal.townLimits(s)},limits)
  assert.ok(Object.values(free.townLimits(s)).every(n=>n===0))
  eq(JSON.parse(JSON.stringify(orders(normal,s))),baseline)
  // For each recipe, money up to the direct purchase cost of every missing
  // input suffices to test all relevant integer gold supplements. The supply
  // policy's four-trade limit, slot checks and building rules stay in force.
  const cap=Math.max(0,...types.map(k=>gaps[k].cash-s.gold[0]))
  const gold=minimum(normal,s,cap),townOnly=orders(free,s),both=minimum(free,s,cap)
  const fresh=copy(normal,s)
  fresh.eco.used=0
  fresh.eco.counts=entries(['build','train','craft','trade','project'],()=>0)
  fresh.eco.built=false
  const reset=orders(normal,fresh)
  // Pre-stock enough material for any one recipe. None of these recipes
  // uses gold directly. Probe each mode independently without simulating loot.
  const stocked=copy(normal,s),add={}
  for(const t of Object.values(gaps))for(const [k,n] of Object.entries(t.missing))add[k]=Math.max(add[k]??0,n)
  for(const [k,n] of Object.entries(add))normal.ecoStock(stocked,0)[k]+=n
  const material=orders(normal,stocked),unlimitedMaterial=orders(free,stocked)
  eq(any(unlimitedMaterial),types.some(k=>!gaps[k].building&&!gaps[k].slot))
  const category=any(baseline)?'available':gold&&any(townOnly)?'either':gold?'goldOnly':
    any(townOnly)?'townOnly':both?'bothRequired':any(unlimitedMaterial)?'materialsRequired':'structural'
  return {category,cash:s.gold[0],stock,limits,used,gaps,baseline,gold,townOnly,both,reset,
    add,material,unlimitedMaterial}
}
export function targets(result){
  eq(result.seats.length,result.alarms.length)
  return result.seats.flatMap((offers,k)=>result.alarms[k]>0&&!Object.keys(offers).length?[k]:[])
}
export function summary(rows){
  const count=fn=>rows.filter(fn).length
  const categories=entries(['available','either','goldOnly','townOnly','bothRequired',
    'materialsRequired','structural'],k=>count(t=>t.category===k))
  const restrictions=entries(types,k=>({
    slot:count(t=>t.gaps[k].slot),building:count(t=>t.gaps[k].building),
    both:count(t=>t.gaps[k].slot&&t.gaps[k].building),
    feasible:count(t=>!t.gaps[k].slot&&!t.gaps[k].building)
  }))
  return {maps:new Set(rows.map(t=>t.j)).size,seats:rows.length,alarms:rows.reduce((n,r)=>n+r.alarms,0),
    categories,restrictions,gold:count(t=>t.gold),town:count(t=>any(t.townOnly)),both:count(t=>t.both),
    reset:count(t=>any(t.reset)),material:count(t=>any(t.material)),
    unlimitedMaterial:count(t=>any(t.unlimitedMaterial)),
    allBuildingsMissing:count(t=>types.every(k=>t.gaps[k].building)),
    anyOccupied:count(t=>types.some(k=>t.gaps[k].slot))}
}
export async function run(){
  const scan=await import('./mistvale-evolution-inlet-lance-osprey-burst-scan.mjs')
  const school=await import('./mistvale-evolution-inlet-lance-osprey-burst-school.mjs')
  const data=await import('./mistvale-evolution-inlet-lance-osprey-data.mjs')
  const {source,control}=await import('./mistvale-evolution-inlet-lance-control.mjs')
  const {runtime}=await import('./mistvale-evolution-inlet-ladder-arena-game.mjs')
  const {replay}=await import('./mistvale-evolution-inlet-selfplay-replay.mjs')
  const model=get(school.root,'model'),hash=digest(model)
  eq([scan.plan.split,school.plan.split,data.plan.split,scan.plan.from],['search','search','search',48])
  eq([get(scan.root,'plan'),get(data.root,'plan'),model.plan],[scan.plan,data.plan,school.plan])
  eq([scan.plan.school,school.plan.up,model.up],[digest(school.plan),digest(data.plan),digest(get(data.root,'closed-47'))])
  let chain=digest(scan.plan),up=model.up
  const selected=[],rows=[]
  for(let j=48;j<120;j++){
    const seal=get(scan.root,'closed-'+j)
    eq([seal.j,seal.chain,seal.model],[j,chain,hash])
    const seats=targets(seal.result)
    if(seats.length)selected.push({j,seats,up,seal})
    chain=digest(seal);up=seal.next
  }
  eq([selected.length,selected.reduce((n,t)=>n+t.seats.length,0)],[17,22])
  const rt=runtime()
  try{
    for(const {j,seats,up,seal} of selected){
      const src=source(j),{m}=src,ref=control(src),ends=data.load(j,up)
      eq([ends.t.stamp,seal.stamp,ends.next,ends.t.trace,ends.t.terrain],
        [src.stamp,src.stamp,seal.next,ref.data.hash,m.terrain])
      const pending=new Map(),done=new Set()
      for(const t of ends.rows)if(seats.includes(t.k)){
        const probability=alert(model.net,t)
        if(probability!==null)pending.set(t.i,{k:t.k,r:t.r,probability})
      }
      for(const k of seats)eq([...pending.values()].filter(t=>t.k===k).length,seal.result.alarms[k])
      replay(rt.M,rt.mask,m,ref.data,(k,r,a)=>seats.includes(k)&&r>=2&&a.kind==='end',(v,a,i,k,r)=>{
        const probability=risk(rt.M,v,model.net)
        eq(pending.get(i),probability===null?undefined:{k,r,probability})
        if(probability===null)return
        pending.delete(i)
        eq(orders(rt.M,v),{vigor:null,mist:null})
        if(done.has(k))return
        done.add(k)
        rows.push({j,k,i,r,probability,alarms:seal.result.alarms[k],...diagnose(rt.M,v)})
      })
      eq([pending.size,done.size],[0,seats.length])
    }
  }finally{rt.close()}
  return {split:'search',from:48,through:119,chain,model:hash,summary:summary(rows),rows}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(process.argv.length===2||process.argv.length===3&&process.argv[2]==='--details')
  const report=await run()
  if(process.argv[2]==='--details')console.log(JSON.stringify(report))
  else console.log(JSON.stringify({...report,rows:report.rows.map(t=>[t.j,t.k,t.r,t.category,
    t.gold?.extra??null,t.both?.extra??null,any(t.material),any(t.reset)])}))
}
