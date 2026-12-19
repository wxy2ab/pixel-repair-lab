// Fixed SEARCH audit. Read only complete historical records, including
// failed attempts. Never run a controller, fit a model, or rewrite a seal.
import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {isDeepStrictEqual as same} from 'node:util'
import {get,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {names} from './mistvale-evolution-inlet-scout-live.mjs'

const dirs={
  a:join(home,'refuge-all/ac45e96d0cb703e371005ca702f2e08a2fdf9cadd9695a3bd3df4b93d69a88ea'),
  d:join(home,'refuge-run/cc0b241445aaff936f083c180cd881bf5b0431c0f4dd57bdb69b9718f7934fb0'),
  r:join(home,'refuge-retry/3b33e794795b145b9127360e8c6b55239d103b705ab5ab99109a6a4fdb983427'),
  base:join(home,'selfplay-loop/f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd'),
  book:join(home,'scout-book/e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee'),
  fit:join(home,'scout-fit/d72e9420f381373c09b4ed2b83ba6108ca0dd19930152a725713703e377c7bec'),
  lab:join(home,'scout-lab/fac5e7cc954e1d8cfff032db34769baa2ad583da3db2f77c8c588a575ab73d86'),
  relay:join(home,'scout-relay/e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659'),
  sortie:join(home,'scout-sortie/33341ced153733a7ad9a6936478ef7c754f16410cdcfbe184bfb5a700d502718'),
  transfer:join(home,'scout-transfer/3d6a6ac47cd37b46c0fde509ce65b3cf084bcd93b99da829950d7c11e387bbf1')
}
const eq=assert.deepEqual
const total=86,pilot=72,sortieBlocks=14
const seq=n=>Array.from({length:n},(_,j)=>j)
const seal=(d,k)=>get(dirs[d],'closed-'+k)
function linked(dir,k,hash){
  const x=get(dir,k)
  eq(digest(x),hash)
  return x
}
function page(tag,begin,chain){
  const end=begin===0?pilot:begin+1
  const dir=join(dirs[tag],'page-'+begin),z=seal(tag,begin)
  eq([z.begin,z.end,z.chain],[begin,end,chain])
  const ticket=linked(dir,'ticket',z.key),rows=linked(dir,'rows',z.rows)
  eq([ticket.begin,ticket.end,ticket.chain,ticket.prev],[begin,end,chain,z.prev])
  eq(rows.map(t=>[t.i,t.seat]),ticket.jobs.map(t=>[t.m.i,t.seat]))
  return {dir,z,ticket,rows}
}
function game(dir,key,m,seat,arm,entry,ref){
  const q=verified(dir,key,m,arm==='base'?null:seat,arm)
  const {data,orders}=q.one,issued=orders[seat]
  const y=terminal(data,seat)
  eq([q.receipt.repairs,data.repairs,q.receipt.hash],[0,[],data.hash])
  if(entry)eq([q.link,y],[entry.link,entry.y])
  if(ref){
    eq(data.combat,ref.combat)
    if(!issued.length)eq(data,ref)
    else{
      const stop=issued[0].offset
      eq(data.trace.slice(0,stop),ref.trace.slice(0,stop))
      for(const t of issued)eq(data.trace[t.offset],[seat,t.round,t.action])
    }
  }
  return {arm,y,issued,trace:data.trace,data,link:q.link}
}
// Two other collections use distinct schedules. Keep them separate so the
// denominator for the complete twelve-arm comparison cannot drift.
function supplemental(plans){
  const extras=new Map()
  function add(m,seat,q){
    const id=m.i+'/'+seat
    if(!extras.has(id))extras.set(id,[])
    extras.get(id).push({...q,m})
  }
  let chain=digest(plans.transfer)
  for(let j=pilot;j<total;j++){
    const z=seal('transfer',j),dir=join(dirs.transfer,'map-'+j)
    const {m}=linked(dir,'ticket',z.key)
    eq([z.chain,z.j,z.source],[chain,j,digest(seal('book',j))])
    for(const t of z.rows)for(const r of linked(dir,t.name,t.link)){
      add(m,r.seat,{dir,key:z.key,arm:t.name,entry:r,tag:'transfer'})
    }
    chain=digest(z)
  }
  chain=digest(plans.sortie)
  for(let k=0;k<sortieBlocks;k++){
    const j=plans.sortie.order[k]
    assert.ok(j>=0&&j<total)
    const z=seal('sortie',k),dir=join(dirs.sortie,'map-'+j)
    const {m}=linked(dir,'ticket',z.ticket)
    eq([z.chain,z.k,z.j],[chain,k,j])
    for(const r of linked(dir,'rows',z.rows))for(const t of r.tests){
      add(m,r.seat,{dir,key:z.ticket,arm:t.k,entry:t,tag:'sortie'})
    }
    chain=digest(z)
  }
  return extras
}
function loadMap(j,k,fit,book,lab,relay,extras){
  const folder='map-'+j,d=join(dirs.fit,folder),ticket=linked(d,'ticket',fit.key)
  const {m}=ticket,records=linked(d,'rows',fit.rows)
  const base=seal('base',j),retry=seal('r',k),offense=seal('a',j),guard=seal('d',j)
  eq([ticket.j,ticket.k,ticket.chain,m,fit.stamp,records.map(r=>r.seat)],
    [j,k,fit.chain,linked(join(dirs.base,folder),'ticket',base.ticket).m,digest(retry),m.seats])
  eq([retry.j,retry.k,retry.source,offense.source,guard.source],[j,k,digest(offense),digest(base),digest(base)])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&m.config.victory==='leaders'&&!m.config.townLimits?.actions)
  return records.map(r=>{
    const {seat,selected,opening}=r,id=m.i+'/'+seat
    const row=book.find(t=>t.i===m.i&&t.seat===seat)
    const prior=game(join(dirs.base,folder),base.ticket,m,seat,'base')
    eq([r.b,row.base,row.terrain,r.selected],[prior.y,prior.y,m.terrain,ticket.choices[seat].selected])
    const standard={base:prior}
    const read=(dir,key,arm,entry)=>game(dir,key,m,seat,arm,entry,prior.data)
    for(const arm of names){
      const [tag,key]=arm.startsWith('v')?['r',retry.key]:
        ['pair','marksman','repeat'].includes(arm)?['a',offense.link]:['d',guard.link]
      standard[arm]=read(join(dirs[tag],folder),key,arm,r.arms[arm])
    }
    const live=standard[selected]
    eq(live.y,row.live)
    if(fit.traces.length){
      const q=read(d,fit.key,'scout',fit.traces[seat])
      eq(q.trace,live.trace)
    }
    const all={...standard}
    for(const pass of [lab,relay]){
      const hard=pass.rows.find(t=>t.i===m.i&&t.seat===seat)
      eq(!!hard,!Object.values(all).some(t=>t.y.win))
      for(const t of hard?.games??[]){
        eq(t.key,pass.z.key)
        all[t.name]=read(join(pass.dir,folder),t.key,t.name,t)
      }
    }
    for(const t of row.front)eq([all[t.arm].link,all[t.arm].y],[t.link,t.y])
    const more={...all}
    for(const {dir,key,m:map,arm,entry,tag} of extras.get(id)??[]){
      eq(map,m)
      more[tag+'/'+arm]=read(dir,key,arm,entry)
    }
    return {j,seat,n:m.players,selected,opening,live,standard,all,more}
  })
}
export function load(){
  const plans=Object.fromEntries(Object.entries(dirs).map(([k,d])=>[k,get(d,'plan')]))
  for(const [k,t] of Object.entries(plans))eq([t.split,t.revision],['search',basename(dirs[k])])
  const order=plans.r.order.slice(0,total)
  eq(order.toSorted((a,b)=>a-b),seq(total))
  const start=name=>digest(plans[name])
  eq(plans.book.plans,['fit','lab','relay'].map(start))
  const extras=supplemental(plans)
  const rows=[]
  let a=start('fit'),b=start('lab'),c=start('relay'),chain=start('book')
  for(let begin=0;begin<total;){
    const lab=page('lab',begin,b),relay=page('relay',begin,c)
    b=digest(lab.z);c=digest(relay.z)
    eq(relay.ticket.firstPass,b)
    const z=seal('book',begin),book=linked(dirs.book,'rows-'+begin,z.rows)
    const end=begin===0?pilot:begin+1,offset=rows.length
    for(let k=begin;k<end;k++){
      const j=order[k],f=seal('fit',k)
      eq([f.k,f.j,f.chain],[k,j,a])
      a=digest(f)
      if(f.key)rows.push(...loadMap(j,k,f,book,lab,relay,extras))
      else eq(f.rows,digest([]))
    }
    eq([z.begin,z.end,z.fit,z.lab,z.relay,z.chain,z.stats.seats,rows.length-offset],
      [begin,end,a,b,c,chain,rows.length,book.length])
    chain=digest(z);begin=end
  }
  return {rows,chain}
}
// Compare the entire chronological command log, regardless of actor.
// A split at offset i means [0,i) is already committed. To retain command
// i itself the first divergence must be at least i+1.
export function split(a,b,seat){
  if(a.y.hash===b.y.hash){
    eq(a.trace,b.trace);eq(a.y,b.y)
    return null
  }
  let i=0
  while(i<a.trace.length&&i<b.trace.length&&same(a.trace[i],b.trace[i]))i++
  const x=a.trace[i],y=b.trace[i]
  eq([x?.[0],y?.[0],x?.[1]],[seat,seat,y?.[1]])
  return {offset:i,round:x[1],from:x[2],to:y[2]}
}
function bounds(t,seat){
  const find=kind=>t.issued.find(e=>e.action.kind===kind)?.offset
  const actual=kind=>t.trace.findIndex(([s,r,a])=>s===seat&&r>=4&&a.kind===kind)
  return {first:t.issued[0]?.offset,move:find('move'),shot:find('attack'),
    nativeMove:actual('move'),nativeShot:actual('attack')}
}
function analyze(r,initial,others){
  const t=r.all[initial],cut=bounds(t,r.seat)
  const wins=[]
  for(const [name,other] of Object.entries(others)){
    if(!other.y.win)continue
    const q=split(t,other,r.seat)
    if(q)wins.push({...q,name})
  }
  wins.sort((a,b)=>b.offset-a.offset)
  const best=wins[0],through=Object.fromEntries(Object.entries(cut).map(([k,i])=>
    [k,i>=0?(best?.offset>i):null]))
  const before=best?t.issued.filter(e=>e.offset<best.offset):[]
  const share=r.opening
  return {id:r.j+'/'+r.seat,n:r.n,initial,base:r.standard.base.y.win,cut,through,best,
    common:before.map(t=>t.action),wins:wins.map(t=>[t.name,t.offset]),
    opening:{visible:share?.visible,hidden:share?.allFog,exposure:share?.exposure,
      distance:share?.distance,funds:share?.funds}}
}
const count=(rows,f)=>rows.filter(f).length
function breakdown(records){
  const solved=records.filter(r=>r.best)
  const anchors={}
  for(const key of ['first','move','shot','nativeMove','nativeShot'])
    anchors[key]={available:count(records,t=>t.through[key]!==null),covered:count(records,t=>t.through[key])}
  return {losses:records.length,solved:solved.length,anchors,
    before4:count(solved,t=>t.best.round<4),r4:count(solved,t=>t.best.round===4),r5:count(solved,t=>t.best.round===5),
    later:count(solved,t=>t.best.round>5),afterTwoOrders:count(solved,t=>t.common.length>=2)}
}
function compare(rows,k){
  const cases=rows.filter(r=>!r.live.y.win).map(r=>analyze(r,r.selected,r[k]))
  return {cases,stats:breakdown(cases)}
}
// Pairwise challenge, assessed also on wins. The alternate must already
// have generated the same commands before the switch, not merely have a
// nearby target. This diagnoses compatibility, not unseen generalization.
function switchStudy(rows,dest,filter=()=>true){
  const matches=[]
  for(const r of rows){
    if(r.selected===dest||!filter(r))continue
    const i=bounds(r.live,r.seat).move
    if(!(i>=0))continue
    const alt=r.standard[dest],stop=split(r.live,alt,r.seat)
    if(!stop||stop.offset<=i)continue
    matches.push({id:r.j+'/'+r.seat,first:r.selected,dest,delta:+alt.y.win-(+r.live.y.win)})
  }
  return {changed:matches.length,saved:count(matches,t=>t.delta===1),lost:count(matches,t=>t.delta===-1),matches}
}
export function report({rows,chain}){
  const {cases,stats}=compare(rows,'all')
  const byArm={}
  for(const k of names){
    const losses=rows.filter(r=>!r.standard[k].y.win)
    byArm[k]=breakdown(losses.map(r=>analyze(r,k,r.standard)))
  }
  const starts=rows.filter(t=>['pair','marksman'].includes(t.selected))
  const signals={
    v0:switchStudy(starts,'v0',r=>r.selected==='pair'&&r.opening?.visible&&
      r.opening.quotes.v0?.shots.length===2&&!r.opening.quotes.v0.stalled),
    repeat:switchStudy(starts,'repeat',r=>r.selected==='marksman'&&r.opening?.allFog)
  }
  const fallback=rows.filter(r=>!r.live.y.win&&r.live.issued[0]?.round===4)
  const late=['base','v3','v4','v5','keep','travel','escort']
  const later=rows.filter(r=>r.live.issued[0]?.round===4)
  const waiting=Object.fromEntries(late.map(k=>[k,{
    saved:count(later,t=>!t.live.y.win&&t.standard[k].y.win),
    lost:count(later,t=>t.live.y.win&&!t.standard[k].y.win)}]))
  const costs=k=>rows.reduce((n,r)=>n+Object.keys(r[k]).length,0)
  return {chain,maps:new Set(rows.map(t=>t.j)).size,seats:rows.length,standardPaths:costs('standard'),
    fullPaths:costs('all'),supplementedPaths:costs('more'),selectedWins:count(rows,r=>r.live.y.win),
    selected:stats,standard:compare(rows,'standard').stats,supplemented:compare(rows,'more').stats,
    byArm,signals,waiting,lateWinPossible:count(fallback,r=>late.some(k=>r.standard[k].y.win)),
    changes:Object.fromEntries(names.map(k=>[k,switchStudy(rows,k)])),cases}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const data=report(load())
  console.log(JSON.stringify(data))
}
