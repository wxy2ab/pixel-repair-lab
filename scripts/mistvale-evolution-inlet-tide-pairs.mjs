// Convert the sealed pair chain to R5 action comparisons. Decisions at
// different opening histories deliberately have different public inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {observations,audit} from './mistvale-evolution-inlet-pivot-data.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'
import {draft} from './mistvale-evolution-inlet-pivot-policy.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {score} from './mistvale-evolution-inlet-pivot-stream.mjs'

const source='d9f378c464585a58a7d2723b19e84ef1be284ea22aa8fb0073a60584712daaaa'
const seal='070566a95ebd74da4a387024bbf6c6f621ba4c8814946d685e728dcc02979518'
const bank=join(home,'../inlet-pivot-bank/2b47bf8e6a6661fc5dc7fb5a3b1467104b1427a095ffc6eed6dd1495141db9dd')
const dir=join(home,'pivot-pairs',source)
const revision=digest([import.meta.url,...['pivot-view','pivot-policy','pivot-data','sight','frontier','pivot-stream']
  .map(k=>'./mistvale-evolution-inlet-'+k+'.mjs')].map(k=>readFileSync(new URL(k,import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'../inlet-tide-pairs',revision)
const eq=assert.deepEqual
const alternatives=['guild','line','caravan','foundry']
const distinct=a=>new Set(a).size
const counter=(v,k,n)=>{v[k]=(v[k]??0)+n}
function closed(){
  const end=get(dir,'summary'),top=get(dir,'plan')
  eq([digest(end),top.revision,top.split],[seal,source,'search'])
  const manifest=get(bank,'manifest'),proof=get(bank,'verified')
  eq([digest(manifest),proof.key,manifest.split,manifest.maps.length],[top.bank,top.bank,'search',48])
  let chain=digest(top),history=1944
  const pages=[],totals={}
  const maps=manifest.maps
  eq([distinct(maps.map(t=>t.i)),distinct(maps.map(t=>t.terrain)),distinct(maps.map(t=>t.from))],[48,48,24])
  for(let j=1;j<=24;j++){
    const receipt=get(dir,'closed-'+j),pair=join(dir,'pair-'+j),plan=get(pair,'plan')
    const batch=maps.slice(2*j-2,2*j)
    eq([plan.chain,plan.history,plan.split,digest(plan),digest(get(pair,'model')),plan.pair],
      [chain,history,'search',receipt.key,plan.model,batch.map(t=>t.i)])
    eq(batch.map(t=>t.side),['sparse','dense'])
    eq({...batch[0].config,seed:0},{...batch[1].config,seed:0})
    const rows=[],choices=[]
    for(const [k,map] of batch.entries()){
      const {i,from,focus,players,config}=map,path=join(pair,String(i))
      assert.ok(config.seed>0&&config.seed<0x80000000&&config.townLimits.actions>0)
      const p=get(path,'plan'),data=get(path,'closed')
      eq([from,focus,p.map,p.split,p.group,p.parent,digest(p),digest(data),data.rows.length],
        [plan.from,plan.focus,map,'search',config.victory+'/limited/'+players,receipt.key,data.key,receipt.pages[k],players])
      eq(map.seats,Array.from({length:players},(_,s)=>s))
      rows.push(...data.samples);choices.push(...data.choices)
      for(const r of data.records){
        counter(totals,'attempts',r.attempts.length)
        counter(totals,'unique',r.traces.length)
        counter(totals,'covered',+(r.frontier.length>0))
        counter(totals,'combinations',+(r.frontier.length>0&&!Object.values(data.samples[r.seat].results).some(t=>t.win)))
      }
      pages.push({pair:j,map,path,data})
    }
    const measured=score(rows,choices)
    eq(measured,receipt.measured)
    for(const [k,v] of Object.entries(measured))counter(totals,k,v)
    eq(totals,receipt.totals)
    history+=rows.length
    chain=digest(receipt)
  }
  eq({chain,totals},end)
  return {pages,totals,chain}
}
// Verify the upstream signature and recalculate every label from the
// trace and result. This does not execute or resample any opponent.
function evidence(path,key,map,seat,arm){
  const item=verified(path,key,map,seat,arm)
  const {data:d,orders}=item.one
  eq([d.repairs,item.receipt.hash,item.receipt.n,item.receipt.repairs,item.receipt.orderCount],
    [[],d.hash,d.trace.length,0,d.trace.filter(t=>t[2].kind==='order').length])
  for(const [s,list] of orders.entries())for(const e of list){
    eq(s,seat)
    eq(d.trace[e.offset],[seat,e.round,e.action])
  }
  return item
}
function prefixView(M,mask,map,seat,data){
  const offset=data.trace.findIndex(([s,r])=>s===seat&&r===5)
  assert.ok(offset>=0)
  const g=open(map.config)
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    const prefix=data.trace.slice(0,offset)
    for(const [s,r,a] of prefix){
      eq([g.side,g.s.round],[s,r])
      assert.ok(g.act(a))
    }
    eq([g.side,g.s.round],[seat,5])
    const live=g.view()
    live.config.seed=0
    const observed=mask.wrap(v=>({next:()=>inspect(M,v)}))(live).next(live)
    assert.ok(observed)
    return {...observed,offset,prefix:digest(prefix)}
  }finally{g.dispose()}
}
export function verifyFork(seat,enlist,trace,preview){
  const {offset,prefix}=enlist
  eq(trace.findIndex(([s,r])=>s===seat&&r===5),offset)
  eq(digest(trace.slice(0,offset)),prefix)
  if(preview)eq(trace[offset][2],preview)
}
export function feature(rule,race,invest,enlist,opening){
  assert.ok(['base','caravan','foundry'].includes(opening))
  return [+(opening==='caravan'),+(opening==='foundry'),...draft(rule,race,invest,enlist)]
}
export function difference(a,b,offset,seat){
  for(let j=offset;j<Math.max(a.length,b.length);j++){
    if(JSON.stringify(a[j])===JSON.stringify(b[j]))continue
    eq([a[j][0],b[j][0],a[j][1]],[seat,seat,b[j][1]])
    const op=t=>t.op??t.kind
    return {offset:j,round:a[j][1],from:op(a[j][2]),to:op(b[j][2])}
  }
  return null
}
function purchases(trace,seat,offset){
  let heroes=0,units=0,first=null
  for(let j=offset;j<trace.length;j++){
    const [s,r,a]=trace[j]
    if(r>12)break
    if(s!==seat||!['hireHero','recruit'].includes(a.kind))continue
    heroes+=+(a.kind==='hireHero')
    units+=+(a.kind==='recruit')
    first??={round:r,type:a.hero??a.type,kind:a.kind}
  }
  return {heroes,units,first}
}
function context(snap,enlist,opening,items,byArm){
  const {seat,rule,race,invest}=snap
  const input=feature(rule,race,invest,enlist,opening)
  const {offset,prefix,preview,x,stats}=enlist
  const observed={x,stats,preview}
  const labels={},seen=new Map()
  for(const arm of ['continue','guild','line']){
    const name=opening==='base'?arm:opening+'-'+arm
    const label=arm==='continue'?opening:name
    const {data,orders}=items[label].one
    verifyFork(seat,enlist,data.trace,preview[arm])
    const diff=difference(items[opening].one.data.trace,data.trace,offset,seat)
    eq(!diff,data.hash===byArm[opening].y.hash)
    const alias=seen.get(data.hash)??null
    if(!alias)seen.set(data.hash,arm)
    const events=orders[seat].filter(e=>e.offset>=offset)
    labels[arm]={label,alias,diff,actual:purchases(data.trace,seat,offset),
      issued:events.length,heroes:events.filter(e=>e.action.kind==='hireHero').length,
      troops:events.filter(e=>e.action.kind==='recruit').length}
  }
  return {opening,offset,prefix,input,observed,labels}
}
function extract(M,mask,{pair,map,path,data}){
  const {rows,choices,samples,records,key}=data
  const {players,i,from,focus,side,terrain}=map
  const base=evidence(path,key,map,null,'base')
  const snaps=observations(M,mask,map,base,rows)
  return map.seats.map(seat=>{
    const row=rows[seat],record=records[seat],choice=choices[seat],snap=snaps[seat]
    const {invest,enlist,rule,race}=snap
    const order=[choice.extra,...alternatives.filter(a=>a!==choice.extra)]
    const prefix=['caravan','foundry'].includes(choice.extra)?choice.extra:'caravan'
    const arms=['base',...order,...(focus===seat?[prefix+'-guild',prefix+'-line']:[])]
    eq(get(path,'seat-'+seat),{row,record})
    eq(get(path,'choice-'+seat),{choice,order,invest,enlist,base:base.link})
    eq([Object.keys(row.results),Object.keys(row.links)],[arms,arms])
    eq(samples[seat],{index:map.index,i,terrain,...snap,results:Object.fromEntries(arms.slice(0,5).map(a=>[a,row.results[a]]))})
    const items={base},attempts=[],byArm={}
    for(const label of arms){
      const item=items[label]??=evidence(path,key,map,seat,label)
      const {link,one:{data:d}}=item
      const y=terminal(d,seat)
      eq([link,y,d.combat],[row.links[label],row.results[label],base.one.data.combat])
      attempts.push({stream:'pivot-pairs',page:'map-'+i,label,y,link})
      byArm[label]={link,y}
    }
    eq(record,{i,seat,...indexSeat(attempts)})
    audit(row,snap,label=>items[label])
    const contexts=[context(snap,enlist,'base',items,byArm)]
    if(seat===focus){
      const alt=prefixView(M,mask,map,seat,items[prefix].one.data)
      assert.notEqual(alt.prefix,enlist.prefix)
      contexts.push(context(snap,alt,prefix,items,byArm))
    }
    return {pair,fold:Math.floor((pair-1)/6),from,i,seat,terrain,side,players,rule,race,invest,byArm,contexts}
  })
}
// Each board has total mass one. A seat with another opening keeps its
// mass and aliases remain attached to one distinct outcome.
export function training(rows){
  return rows.flatMap(r=>r.contexts.map(t=>{
    const labels={},aliases={}
    for(const [a,p] of Object.entries(t.labels)){
      if(p.alias)aliases[a]=p.alias
      else{
        const {win,timeout,rounds,losses,actions}=r.byArm[p.label].y
        labels[a]={win:+win,timeout:+timeout,rounds,losses,actions}
      }
    }
    return {fold:r.fold,weight:1/(r.players*r.contexts.length),x:t.input,labels,aliases}
  }))
}
export function read(){
  const plan=get(root,'plan'),rows=get(root,'rows'),samples=get(root,'training'),ticket=get(root,'ticket')
  eq([plan.source,plan.seal,plan.revision,plan.split],[source,seal,revision,'search'])
  eq(ticket,{plan:digest(plan),rows:digest(rows),training:digest(samples)})
  eq(samples,training(rows))
  return {plan,rows,samples,ticket}
}
export function build(verify=false){
  const {pages,totals,chain}=closed()
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const rows=pages.flatMap(p=>extract(M,mask,p)),samples=training(rows)
    const widths=new Set(samples.map(t=>t.x.length))
    eq(widths.size,1)
    eq([rows.length,samples.length],[144,192])
    const plan={revision,split:'search',source,seal,chain,totals,width:samples[0].x.length,
      folds:'Four successive folds of six sparse/dense pairs. Keep both openings and all seats together.'}
    const ticket={plan:digest(plan),rows:digest(rows),training:digest(samples)}
    for(const [k,v] of Object.entries({plan,rows,training:samples,ticket}))save(root,k,v,verify)
    return read()
  }finally{mask.close();undo()}
}
if(import.meta.main){
  const {plan,ticket}=build(process.argv.includes('--verify'))
  console.log(root,plan,ticket)
}
