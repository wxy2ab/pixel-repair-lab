// Offline covariate shift only. Use sealed, already paid all-Shoal controls.
// No player is asked to act and no outcome is part of the comparison.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {menu,decide,eligible,observe,vector} from './mistvale-evolution-inlet-lance-delay-policy.mjs'

const eq=assert.deepEqual
const total=(ts,f)=>ts.reduce((s,t)=>s+Number(f(t)),0)
const mean=(ts,f)=>ts.length?total(ts,f)/ts.length:null
const count=(ts,f)=>Object.fromEntries(Array.from(Map.groupBy(ts,f),([key,v])=>[key,v.length]))
const stamp='8f66683cce0575f951f5d9ec204759fdafeffb53d3840a8e4ad2c0a4b500c55d'
const last=115

// An early-production opponent is a retrospective cohort label computed
// after both public views have been measured. Do not pass it to decide().
export function classify(policy,rows){
  const out=[]
  for(const map of Map.groupBy(rows,t=>t.terrain).values()){
    eq(map.map(t=>t.seat),Array.from({length:map[0].view.c.n},(_,i)=>i))
    for(const {view,terrain,seat} of map){
      const {c,x,now,incumbent}=view
      assert.ok(c.slots>0&&x&&now,'No active public window')
      const input={c,x,now,incumbent}
      const raw=observe(input),z=vector(policy,raw),arm=decide(policy,input)
      const earlyRival=map.some(t=>t.seat!==seat&&!menu.includes(t.view.incumbent))
      // Even a delayed rival may have issued an R5 order before this seat.
      const earlierDraft=map.some(t=>t.seat<seat&&['guild','line'].includes(t.view.incumbent))
      const values={...raw,
        'extra/heroOpen':now.shop_heroOpen,'extra/hall':now.shop_built_hall,
        'extra/freeSlot':+(now.shop_slots>0),'extra/noFoe':+(now.enemy_n===0),
        'extra/slotAndHall':+(now.shop_slots>0&&now.shop_built_hall>0),
        'extra/knownSides':now.knownSides,'extra/heroShort':+(now.shop_heroLack>0)}
      assert.ok(Object.values(values).every(Number.isFinite))
      out.push({terrain,seat,eligible:eligible(input),earlyRival,earlierDraft,incumbent,arm,values,
        cell:[c.n,c.goal,Math.min(c.slots,2),c.fog,incumbent].join('/'),
        z:Object.fromEntries(policy.keys.map((key,k)=>[key,z[k+1]]))})
    }
  }
  return out
}

export function cohorts(rows){
  const out={all:rows,eligible:[],earlySelf:[],eligibleEarlyRival:[],eligibleNoEarlyRival:[],
    eligibleEarlierDraftOnly:[],eligibleBasePrefix:[]}
  for(const t of rows){
    if(t.eligible){
      out.eligible.push(t)
      out[t.earlyRival?'eligibleEarlyRival':'eligibleNoEarlyRival'].push(t)
      if(!t.earlyRival)out[t.earlierDraft?'eligibleEarlierDraftOnly':'eligibleBasePrefix'].push(t)
    }else out.earlySelf.push(t)
  }
  return out
}

// Linearized SE of the mean contrast. Cluster correlated seats by map,
// separately for the estimated cell means and the target distribution.
function variance(rows,influence){
  const maps=Map.groupBy(rows,t=>t.terrain)
  if(maps.size<2)return null
  return total([...maps.values()],ts=>total(ts,influence)**2)*maps.size/(maps.size-1)
}

function stats(rows){
  return {maps:new Set(rows.map(t=>t.terrain)).size,seats:rows.length,
    incumbents:count(rows,t=>t.incumbent),changed:total(rows,t=>t.arm!==t.incumbent),
    switches:count(rows.filter(t=>t.arm!==t.incumbent),t=>t.incumbent+'>'+t.arm)}
}
function describe(rows,get){
  const xs=rows.map(get).sort((a,b)=>a-b)
  const avg=mean(xs,v=>v)
  const q=p=>xs[Math.floor(p*(xs.length-1))]
  return {mean:avg,sd:Math.sqrt(mean(xs,v=>(v-avg)**2)),nonzero:total(xs,v=>v!==0),
    min:q(0),p10:q(.1),p50:q(.5),p90:q(.9),max:q(1)}
}

// Match the target's observed mix of public settings on common support.
// Unmatched seats stay in the unadjusted statistics. Estimate source-cell
// means once and attach the same one to each matching target seat.
export function compare(train,control){
  const out={train:stats(train),control:stats(control)}
  if(!train.length||!control.length)return out
  const source=Map.groupBy(train,t=>t.cell)
  const matched=control.filter(t=>source.has(t.cell))
  const cells=Map.groupBy(matched,t=>t.cell)
  const ref=train.filter(t=>cells.has(t.cell))
  out.support={seats:matched.length,cells:cells.size,unmatched:control.length-matched.length,
    atLeastFive:total(matched,t=>source.get(t.cell).length>=5)}
  function matchedDelta(get){
    if(!matched.length)return null
    const means=new Map([...cells.keys()].map(k=>[k,mean(source.get(k),get)]))
    const expected=mean(matched,t=>means.get(t.cell))
    const actual=mean(matched,get),delta=actual-expected
    const u=variance(matched,t=>get(t)-means.get(t.cell)-delta)
    const v=variance(ref,t=>(get(t)-means.get(t.cell))*cells.get(t.cell).length/source.get(t.cell).length)
    const se=u===null||v===null?null:Math.sqrt(u+v)/matched.length
    return {expected,actual,delta,se}
  }
  out.switchRate=matchedDelta(t=>+(t.arm!==t.incumbent))
  out.fields={}
  for(const k of Object.keys(train[0].values)){
    const raw=t=>t.values[k],feature=t=>t.z[k]
    const a=describe(train,raw),b=describe(control,raw),diff=matchedDelta(raw)
    const used=Object.hasOwn(train[0].z,k)
    out.fields[k]={train:a,control:b,sourceSd:a.sd?(b.mean-a.mean)/a.sd:null,
      outside:total(control,t=>raw(t)<a.min||raw(t)>a.max),matched:diff,
      matchedSd:a.sd&&diff?diff.delta/a.sd:null,used,
      model:used?matchedDelta(feature):null,boundaryControl:used?total(control,t=>Math.abs(feature(t))===3):null}
  }
  return out
}

async function extract(){
  const {source,control,root:controls}=await import('./mistvale-evolution-inlet-lance-control.mjs')
  const {runtime}=await import('./mistvale-evolution-inlet-ladder-arena-game.mjs')
  const {panels,root,readFrozen}=await import('./mistvale-evolution-inlet-lance-delay-study.mjs')
  const {first}=await import('./mistvale-evolution-inlet-shoal-board.mjs')
  const {views}=await import('./mistvale-evolution-inlet-shoal-window.mjs')
  const {scene}=await import('./mistvale-evolution-inlet-shoal-meter.mjs')
  const {pick}=await import('./mistvale-evolution-inlet-shoal-player.mjs')
  const {policy,report}=readFrozen(9)
  eq([report.leader,digest(policy)],['joint','1bb21a4382d5cb04768faa26757c3ae426ad35aa15af831fafaf22fa275c171f'])
  eq([get(controls,'plan').split,digest(get(controls,'closed-'+last))],['search',stamp])
  const train=[],controlsOnly=[],seen=new Set()
  for(const p of panels(9)){
    const saved=get(root,p.tag)
    eq([p.group,p.tag,p.seal,p.windows],['train','grid-'+(184+train.length/72),saved.seal,saved.windows])
    train.push(...p.views)
    for(const t of p.views)seen.add(t.terrain)
    if(p.tag==='grid-200')break
  }
  eq([train.length,seen.size],[1224,408])
  const rt=runtime()
  try{
    for(let j=0;j<=last;j++){
      const src=source(j),{m}=src
      eq(m.i,468000+j)
      assert.ok(!seen.has(m.terrain),'Repeated terrain')
      seen.add(m.terrain)
      if(!m.config.townLimits?.actions)continue
      const one=control(src)
      // Reproduce the exact two public extractors used by delay-arena.
      // Both consume the archived control commands only up to their windows.
      const initial=first(rt.M,rt.mask,m,one.data)
      const later=views(rt.M,rt.mask,m,one.data,m.seats,[5])
      const order=m.seats.map(s=>later.get(s+'/5')?.offset)
      assert.ok(order.every((offset,i)=>Number.isSafeInteger(offset)&&(!i||offset>order[i-1])),
        'R5 activation order differs from physical seats')
      for(const seat of m.seats){
        const c=scene(m.config,seat),incumbent=pick(rt.weights,c)
        eq(incumbent,one.openings[seat])
        const open=initial.get(seat),fifth=later.get(seat+'/5')
        for(const [round,t] of [[1,open],[5,fifth]]){
          eq(t?.offset,one.data.trace.findIndex(([s,r])=>s===seat&&r===round))
          eq(t.prefix,digest(one.data.trace.slice(0,t.offset)))
        }
        controlsOnly.push({terrain:m.terrain,seat,view:{c,incumbent,x:open.x,now:fifth.x}})
      }
    }
  }finally{rt.close()}
  return {policy,train,controlsOnly}
}

export async function audit(){
  const {policy,train,controlsOnly}=await extract()
  const a=cohorts(classify(policy,train)),b=cohorts(classify(policy,controlsOnly))
  const results={}
  for(const k of Object.keys(a))results[k]=compare(a[k],b[k])
  return {scope:{split:'search',grid:[184,200],controls:[468000,468000+last],stamp,policy:digest(policy)},
    results}
}

if(import.meta.main){
  const {setPriority,constants}=await import('node:os')
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const data=await audit()
  if(process.argv.includes('--json'))console.log(JSON.stringify(data))
  else for(const [name,row] of Object.entries(data.results)){
    console.log(name,JSON.stringify({...row,fields:undefined}))
    if(!row.fields)continue
    const fields=Object.entries(row.fields).filter(([k,t])=>k.startsWith('late/')&&t.model)
      .sort((a,b)=>Math.abs(b[1].model.delta)-Math.abs(a[1].model.delta))
    console.table(fields.slice(0,8).map(([key,t])=>({key,
      train:t.train.mean,control:t.control.mean,matchedDelta:t.matched.delta,scaledDelta:t.model.delta})))
  }
}
