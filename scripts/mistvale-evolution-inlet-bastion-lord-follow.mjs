// No win/loss filter. Both assigned seats of all 32 later SEARCH maps.
// Public first-order probes remain identical to the diagnostic controller.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as pause} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {validate,runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,save,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {dirs,chains,checkMap} from './mistvale-evolution-inlet-bastion-index.mjs'
import {probe,driver} from './mistvale-evolution-inlet-bastion-train-lord.mjs'

const eq=assert.deepEqual
const exists=(dir,k)=>existsSync(join(dir,k+'.json'))
const revision=version([...sources('mistvale-evolution-inlet-bastion-lord-follow.mjs')])
const original='2349e2cde6769c5e7a1876fa0b6e3190534c6f166cccf1455de75a602c1b8bc3'
const arms=['vigor','vigor-temper']
const bdir=(dir,b)=>join(dir,'block-'+b)
const prior=(dir,b)=>digest(get(dir,'closed-'+(b-1)))

export function setup(){
  const d=join(home,'bastion-lord',original),first=get(d,'plan'),reference=get(d,'summary')
  eq([digest(first),first.arms,first.split,first.window,reference.key,reference.seats],
    [original,arms,'search',{first:4,last:10,capital:3,adjacent:6},original,7])
  const bank=get(dirs.flow,'plan').bank,engine=environment()
  for(const k of ['flow','cover']){
    const p=get(dirs[k],'plan')
    eq([digest(p),p.split,p.bank,p.engine,p.opponent,p.n,p.seats],
      [chains[k],'search',bank,engine,opponent,48,96])
  }
  const roster=[3,4,5,6].map(b=>{
    const f=get(bdir(dirs.flow,b),'plan')
    eq([f.b,f.scheduled.length],[b,8])
    f.scheduled.forEach(checkMap)
    return {b,source:digest(f),maps:f.scheduled}
  })
  const later=roster.flatMap(t=>t.maps)
  validate([...get(bdir(dirs.flow,1),'plan').scheduled,...get(bdir(dirs.flow,2),'plan').scheduled,...later],'search')
  eq(later.flatMap(m=>m.seats).length,64)
  const plan={revision,split:'search',engine,opponent,bank,roster,arms,
    diagnostic:{blocks:[1,2],selected:'seven unresolved seats only',reference},
    trial:{blocks:[3,4,5,6],selection:'both seats without outcome filtering',maps:32,seats:64,
      comparator:'flow/base',window:first.window},previous:{flow:prior(dirs.flow,3),cover:prior(dirs.cover,3)}}
  const key=digest(plan),dir=join(home,'bastion-lord-follow',key)
  return {plan,key,dir}
}
// Verify the closed source chains before any call to a controller.
function seal(batch,previous){
  const {b,maps}=batch,links={}
  for(const stream of ['flow','cover']){
    const dir=dirs[stream],p=get(bdir(dir,b),'plan'),key=digest(p)
    if(stream==='flow')eq(key,batch.source)
    eq([p.b,p.scheduled,p.chain],[b,maps,previous[stream]])
    let chain=p.chain
    for(const [slot,map] of maps.entries()){
      const j=8*(b-1)+slot+1,page=get(dir,'map-'+j)
      eq([page.chain,page.key,page.j,page.i,page.rows],[chain,key,j,map.i,
        digest(get(join(bdir(dir,b),String(map.i)),'rows'))])
      chain=digest(page)
    }
    const closed=get(dir,'closed-'+b)
    eq([closed.b,closed.chain,closed.key],[b,chain,key])
    links[stream]=digest(closed)
  }
  return links
}
// Reconstruct only the common prefix up to the first legal vigor offer
// on each seat. No terminal outcome or opposing inventory enters probe().
export function observations(M,mask,map,data){
  const g=open(map.config),offers=[[],[]],active=[false,false],last=[0,0]
  try{
    eq([g.s.rng=g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      if(round>10)break
      eq([g.side,g.s.round],[seat,round])
      if(round>=4&&!active[seat]&&last[seat]!==round){
        last[seat]=round
        const v=g.view()
        v.config.seed=0
        const q=mask.wrap(view=>({next:()=>probe(M,view,'vigor')}))(v).next(v)
        offers[seat].push({offset,value:{stage:'quote',round,type:'vigor',...q}})
        active[seat]=!!q.action
      }
      assert.ok(g.act(a))
    }
    return offers
  }finally{g.dispose()}
}
export function statistics(rows){
  const count=f=>rows.filter(f).length
  const out={seats:rows.length,triggered:count(t=>t.trigger!==null),base:count(t=>t.base.win),
    baseTimeout:count(t=>t.base.timeout),novel:rows.reduce((s,r)=>s+new Set(
      arms.map(k=>r[k].y.hash).filter(hash=>hash!==r.base.hash)).size,0)}
  for(const k of arms){
    const y=t=>t[k].y
    out[k]={trials:rows.length,reused:count(t=>t[k].reused),trained:count(t=>t[k].paid.length>0),
      tempered:count(t=>t[k].paid.length===2),wins:count(t=>y(t).win),
      gained:count(t=>!t.base.win&&y(t).win),lost:count(t=>t.base.win&&!y(t).win),
      timeouts:count(t=>y(t).timeout),newTimeout:count(t=>!t.base.timeout&&y(t).timeout),
      clearedTimeout:count(t=>t.base.timeout&&!y(t).timeout)}
  }
  return out
}
function match(M,mask,map,batch,dir,key,verify,repeat){
  const {i}=map,source=join(bdir(dirs.flow,batch.b),String(i))
  const item=verified(source,batch.source,map,null,'base'),{one,link}=item,{data}=one
  // Includes command legality and a native replay to final adjudication,
  // also when the common prefix never admits a different action.
  verifyTrace(data)
  eq(check(M,map,one,null),item.receipt)
  const offers=observations(M,mask,map,data)
  const ticket={key,b:batch.b,i,link,source:batch.source,offers}
  save(dir,'offers-'+i,ticket,verify)
  return map.seats.map(seat=>{
    const origin=get(join(bdir(dirs.cover,batch.b),String(i),'seat-'+seat),'choices')
    const base=terminal(data,seat)
    eq([origin.i,origin.seat,origin.origin,origin.base],[i,seat,link,base])
    const quotes=offers[seat],trigger=quotes.find(t=>t.value.action)??null
    const row={i,seat,link,base,evidence:digest(ticket),trigger}
    for(const arm of arms){
      const start=driver(arm)
      if(!trigger){
        if(repeat){
          const again=game(M,mask,map,seat,start)
          eq([again.observations,again.orders[seat],digest(again.data)],[quotes,[],digest(data)])
        }
        row[arm]={reused:true,link,y:base,paid:[],effects:[]}
        continue
      }
      const play=(v,r)=>runOne(M,mask,map,seat,arm,dir,key,start,v,r)
      const result=play(verify,repeat),candidate=result.one
      verifyTrace(candidate.data)
      const paid=candidate.orders[seat],effects=candidate.observations.filter(t=>t.value.stage==='trained')
      const y=terminal(candidate.data,seat),diff=difference(candidate.data.trace,data.trace)
      eq(candidate.observations.slice(0,quotes.length),quotes)
      eq([candidate.data.combat,result.receipt.repairs,paid[0]?.offset,diff?.offset,diff?.now],
        [data.combat,0,trigger.offset,trigger.offset,[seat,trigger.value.round,trigger.value.action]])
      eq(paid.length,effects.length)
      eq(paid.map(t=>t.type),arm.split('-').slice(0,paid.length))
      for(const e of paid)eq(candidate.data.trace[e.offset],[seat,e.round,e.action])
      if(!verify&&y.win)eq(play(true,true).link,result.link)
      row[arm]={reused:false,link:result.link,y,diff,paid,effects,recomputed:y.win}
    }
    return row
  })
}
export async function run(mode='--verify',last=6){
  assert.ok(['--prepare','--follow','--run','--verify','--rerun'].includes(mode))
  assert.ok(Number.isSafeInteger(last)&&last>=3&&last<=6)
  const {plan,key,dir}=setup(),verify=mode==='--verify'||mode==='--rerun'
  const release=verify?()=>{}:lock(dir),stopped=()=>!verify&&existsSync(join(dir,'STOP'))
  let M,mask,undo,chain=key,previous=plan.previous
  const all=[],pages=[]
  try{
    save(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,key,mode,pid:process.pid}))
    if(mode==='--prepare')return
    for(const batch of plan.roster.filter(t=>t.b<=last)){
      const {b}=batch,name='block-'+b,done=exists(dir,name)
      if(verify&&!done)break
      while(!exists(dirs.cover,'closed-'+b)){
        assert.ok(!verify,'Missing required source seal')
        if(mode!=='--follow'||!alive(dirs.cover)||stopped())return
        await pause(12000)
      }
      if(stopped())return
      const links=seal(batch,previous),rows=[]
      if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      for(const map of batch.maps){
        if(stopped())return
        const stamp='map-'+map.i,frozen=done||verify||exists(dir,stamp)
        const paired=match(M,mask,map,batch,dir,key,frozen,mode==='--rerun')
        save(dir,stamp,{chain,key,b,rows:paired},frozen)
        rows.push(...paired)
      }
      eq(rows.length,16)
      all.push(...rows)
      const page={key,chain,previous,links,b,rows,stats:statistics(rows),totals:statistics(all)}
      save(dir,name,page,done||verify)
      previous=links;chain=digest(page);pages.push(chain)
      console.log(JSON.stringify({b,chain,stats:page.stats,totals:page.totals}))
    }
    const summary={key,pages,diagnostic:plan.diagnostic,prospective:statistics(all)}
    if(all.length===64&&(!verify||exists(dir,'summary')))save(dir,'summary',summary,verify)
    return summary
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(process.argv[2],Number(process.argv[3]??6))
