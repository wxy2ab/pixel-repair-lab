// Retrospective, fixed protocol. No vote, refit or choice of rival from
// the results of this experiment. Run every seat from the initial board.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {basename,join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as current} from './mistvale-evolution-inlet-refuge-all.mjs'
import {initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as panel,plan as upstream,stage,eligible,reference,armFor} from './mistvale-evolution-inlet-rival-panel.mjs'
import {make,catalog} from './mistvale-evolution-inlet-scout-pool.mjs'
import {variants} from './mistvale-evolution-inlet-scout-flank.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-rival-hunt.mjs')].sort())
export const root=join(home,'rival-hunt',revision)
const name='hunt0',spec=catalog.find(t=>t.name===name),lead=variants[spec.lead]
const now=()=>new Date().toISOString()
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i))
function inputs(){
  eq(get(panel,'plan'),upstream)
  eq([basename(panel),upstream.split],['2c9dee48f51be27c52b41c46579f85220c33c01f09efeeee9e5cb069a9b4dcd0','search'])
  eq([spec,lead],[{name,lead:3,start:6,rank:0,role:'bow',horn:false},
    {name:'wing3',arm:'v5',rank:1,guard:null}])
  const maps=[],seen=new Set()
  let prev=initial(),chain=digest(upstream)
  for(let j=0;j<=90;j++){
    const {m,source}=stage(j,prev),seal=get(panel,'closed-'+j)
    eq([seal.j,seal.chain,seal.source,m.i],[j,chain,source,468000+j])
    assert.ok(!seen.has(m.terrain))
    seen.add(m.terrain)
    if(eligible(m)){
      const t=get(join(panel,'map-'+j),'ticket'),{page}=seal
      eq([digest(t),t.j,t.chain,t.source,t.m,t.arm],[seal.key,j,chain,source,m,armFor(m.players)])
      eq([page.i,page.n,page.terrain,page.hash,page.rows.map(t=>t.seat),m.seats],
        [m.i,m.players,m.terrain,t.view.hash,m.seats,list(m.players,i=>i)])
      eq(t.view.rows,page.rows.map(({base,ys,links,...row})=>row))
      maps.push({j,m,page,source,panel:digest(seal),arm:t.arm})
    }else eq([seal.key,seal.page],[null,null])
    prev=source
    chain=digest(seal)
  }
  eq([maps.length,maps.reduce((n,t)=>n+t.m.players,0)],[11,39])
  return {maps,chain}
}
function prefix(data,ref,events,seat){
  eq([data.terrain,data.combat,data.repairs],[ref.terrain,ref.combat,[]])
  if(!events.length){eq(data,ref);return data.trace.length}
  const off=events[0].offset
  eq(data.trace.slice(0,off),ref.trace.slice(0,off))
  let last=-1
  for(const e of events){
    assert.ok(e.offset>last)
    eq(data.trace[e.offset],[seat,e.round,e.action])
    last=e.offset
  }
  return off
}
function baselines({j,m,page,arm}){
  const d=join(origin,'map-'+j),seal=get(origin,'closed-'+j)
  const base=verified(d,seal.ticket,m,null,'base'),ref=base.one.data
  eq([base.receipt.repairs,base.receipt.hash,ref.hash,ref.terrain,ref.repairs],[0,page.hash,page.hash,m.terrain,[]])
  const existing=reference(j,m),dir=join(current,'map-'+j),p=get(current,'closed-'+j)
  const ticket=get(dir,'ticket'),recorded=get(dir,'rows')
  eq([p.j,p.link,p.rows,ticket.m],[j,digest(ticket),digest(recorded),m])
  const arms=page.rows.map(row=>{
    const {seat,offset}=row,r=existing[seat],live=verified(dir,p.link,m,seat,arm)
    const {data,orders}=live.one,b=terminal(ref,seat),y=terminal(data,seat)
    eq([b,r.b,recorded[seat].b],[row.base,row.base,row.base])
    eq([live.receipt.repairs,live.receipt.hash,live.link,y],[0,y.hash,row.links[0],row.ys[0]])
    eq([r.arms[arm].link,r.arms[arm].y],[live.link,y])
    eq(recorded[seat].arms[arm],r.arms[arm])
    eq(ref.trace[offset].slice(0,2),[seat,4])
    assert.ok(prefix(data,ref,orders[seat],seat)>=offset)
    return {seat,link:live.link,b,incumbent:y}
  })
  return {ref,base:base.link,arms}
}
const sum=(rows,f)=>rows.reduce((s,t)=>s+Number(f(t)),0)
function stats(rows){
  const vs=k=>({wins:sum(rows,t=>t[k].win),saved:sum(rows,t=>!t[k].win&&t.y.win),
    lost:sum(rows,t=>t[k].win&&!t.y.win),actions:sum(rows,t=>t[k].actions)})
  const byMap=[...Map.groupBy(rows,r=>r.i).values()]
  const margins=byMap.map(ts=>sum(ts,t=>+t.y.win-(+t.incumbent.win))/ts.length)
  return {maps:byMap.length,seats:rows.length,base:vs('b'),incumbent:vs('incumbent'),
    wins:sum(rows,t=>t.y.win),actions:sum(rows,t=>t.y.actions),timeouts:sum(rows,t=>t.y.timeout),
    up:sum(margins,t=>t>0),flat:sum(margins,t=>!t),down:sum(margins,t=>t<0),
    meanDelta:sum(margins,x=>x)/margins.length}
}
export function run(mode){
  const verify=mode==='verify'
  assert.ok(['run','verify'].includes(mode))
  console.log(now(),mode,root)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {maps,chain:panelChain}=inputs()
    const plan={revision,opponent,spec,lead,split:'search',retrospective:true,panelChain,
      upstream:digest(upstream),through:90,maps:maps.map(t=>t.j),seats:39,
      rule:'Fixed hunt0, one fresh V13.12 match per physical seat. Compare to all-base and rank-zero marksman or pair. No independent credit.'}
    save(root,'plan',plan,verify)
    const M=native(),all=[],pages=[]
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan)
    for(const map of maps){
      const {j,m,page,source,panel:proof,arm}=map,tag='closed-'+j,dir=join(root,'map-'+j)
      const closed=existsSync(join(root,tag+'.json'))
      if(verify)assert.ok(closed)
      const {ref,base,arms}=baselines(map)
      const t={chain,j,m,source,panel:proof,arm,base,arms},key=digest(t),rows=[]
      save(dir,'ticket',t,verify||closed)
      for(const seat of m.seats){
        if(!verify&&existsSync(join(root,'STOP')))return false
        if(!verify){
          const fs=statfsSync(root)
          assert.ok(fs.bavail*fs.bsize>=5*1024**3)
        }
        const q=runOne(M,mask,m,seat,name,dir,key,make(name),verify||closed,false)
        const {data,orders}=q.one,events=orders[seat],y=terminal(data,seat)
        eq([q.receipt.repairs,q.receipt.hash],[0,y.hash])
        const off=prefix(data,ref,events,seat)
        assert.ok(off>=page.rows[seat].offset)
        for(const e of events){
          if(e.round<spec.start)eq([e.round,e.stage,e.variant,e.index],[5,'command/vanguard',lead.name,5])
          else assert.ok(e.round<=13&&e.stage==='command/hunt')
        }
        const row={i:m.i,n:m.players,arm,...arms[seat],link:q.link,y,prefix:off,events:events.length,
          opening:events.filter(e=>e.round<spec.start).length,shots:events.filter(e=>e.why==='strike')}
        save(dir,'seat-'+seat,row,verify||closed)
        rows.push(row)
        if(!verify)console.log(now(),'seat',all.length+rows.length,m.i,seat,+row.b.win,+row.incumbent.win,+y.win,y.rounds,y.actions)
      }
      save(dir,'rows',rows,verify||closed)
      const seal={chain,key,j,rows:digest(rows),stats:stats(rows)}
      save(root,tag,seal,verify||closed)
      chain=digest(seal);all.push(...rows);pages.push({j,...seal.stats})
      console.log(now(),'closed',mode,j,all.length)
    }
    const report={chain,pages,all:stats(all),three:stats(all.filter(t=>t.n===3)),four:stats(all.filter(t=>t.n===4))}
    save(root,'summary',report,verify)
    console.log(now(),mode,JSON.stringify(report.all))
    return true
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]?.slice(2)
  if(run(mode)&&mode==='run')run('verify')
}
