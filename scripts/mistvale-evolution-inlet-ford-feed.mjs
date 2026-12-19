// Reconstruct only the original public decision. Alternative traces are
// checked as paired labels and never passed to observer() or encode().
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace,rootOf} from './mistvale-evolution-inlet-archive-source.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as series,deck,reuse} from './mistvale-evolution-inlet-contact-series.mjs'
import {arms,observer} from './mistvale-evolution-inlet-contact-policy.mjs'
import {encode} from './mistvale-evolution-inlet-ford-view.mjs'

const eq=assert.deepEqual,has=(dir,name)=>existsSync(join(dir,name+'.json'))
const revision=version([...sources('mistvale-evolution-inlet-ford-feed.mjs')])
export const root=join(home,'..','inlet-ford-feed',revision)
export const pages=36
let manifest
function plan(){
  if(!manifest){
    assert.equal(series,rootOf('contact-series'))
    const p=get(series,'plan')
    eq(p,deck())
    assert.equal(digest(p),'9253f06e1ac8252c34bbc3772c373fb75214b9ac15375b30e903d2e5cbd1eb5b')
    manifest=p
  }
  return manifest
}
export function range(b){
  assert.ok(Number.isInteger(b)&&b>=1&&b<=pages)
  return {first:9*b-8,last:Math.min(9*b,323),seats:b===pages?24:27}
}
// The earliest START marker lives upstream, before any new game is run.
export function started(b){
  const {first}=range(b)
  return existsSync(join(series,String(plan().jobs[first-1].map.i)))||has(series,'map-'+first)
}
export function closed(b){
  const {last}=range(b)
  return has(series,'map-'+last)&&(b!==pages||has(series,'summary'))
}
export function ready(b){range(b);return has(root,'page-'+b)}
export function status(){
  const count=f=>{let n=0;while(n<pages&&f(n+1))n++;return n}
  return {root,started:count(started),closed:count(closed),ready:count(ready),running:alive(root)}
}
const spec=()=>({revision,split:'search',source:digest(plan()),pages,width:9,maps:323,seats:969})
function ledger(b){
  const {first,last,seats}=range(b),p=plan()
  assert.ok(closed(b))
  const previous=first===1?null:get(series,'map-'+(first-1))
  let chain=previous?digest(previous):digest(p),count=previous?.count??0,played=previous?.played??0
  const start=chain,maps=[]
  assert.equal(count,(b-1)*27)
  for(let j=first;j<=last;j++){
    const job=p.jobs[j-1],{map}=job,{i}=map,dir=join(series,String(i))
    const stamp=get(series,'map-'+j),meta=get(dir,'plan'),rows=get(dir,'rows'),key=digest(meta)
    eq(meta,{chain,job,split:'search'})
    eq(map.seats,Array.from({length:map.players},(_,s)=>s))
    eq(rows.map(t=>[t.i,t.seat]),map.seats.map(s=>[i,s]))
    count+=rows.length
    for(const t of rows)played+=arms.length-Object.keys(t.alias).length
    eq(stamp,{chain,key,hash:digest(rows),i,count,played})
    chain=digest(stamp)
    maps.push({job,dir,key,rows})
  }
  assert.equal(count,(b-1)*27+seats)
  if(b===pages)eq(get(series,'summary'),{chain,count,played})
  return {start,end:chain,maps}
}
export function receipt(one,seat){
  const {data,orders,calls,observations}=one
  verifyTrace(data)
  eq(calls,orders.map(()=>null))
  assert.equal(orders.length,data.result.commands.length)
  for(const [s,list] of orders.entries()){
    if(s!==seat)eq(list,[])
    let last=-1
    for(const t of list){
      assert.ok(Number.isSafeInteger(t.offset)&&t.offset>last)
      eq(data.trace[t.offset],[s,t.round,t.action])
      last=t.offset
    }
  }
  for(const t of observations)assert.equal(data.trace[t.offset]?.[0],seat)
  return {hash:data.hash,n:data.trace.length,orderCount:data.trace.filter(t=>t[2].kind==='order').length,repairs:0,windows:null}
}
export function paired(row,original,load){
  const {seat,first,contact,links,results,alias}=row,expected={}
  eq(Object.keys(links),['base',...arms])
  eq(Object.keys(results),Object.keys(links))
  for(const k of Object.keys(first))assert.ok(arms.includes(k))
  const offsets=Object.values(first).map(t=>t.offset)
  eq(contact?.offset??null,offsets.length?Math.min(...offsets):null)
  if(contact)eq(original.trace[contact.offset].slice(0,2),[seat,contact.round])
  else eq(contact,null)
  for(const arm of arms){
    const from=reuse(arm,first)
    if(from){
      expected[arm]=from
      eq([links[arm],results[arm]],[links[from],results[from]])
      continue
    }
    const {one,link,receipt:stored}=load(arm),{offset,action}=first[arm]
    const {data}=one,order=one.orders[seat][0]
    assert.ok(Number.isSafeInteger(offset)&&offset>=0)
    eq([link,data.combat,data.terrain,order.offset,order.action],[links[arm],original.combat,original.terrain,offset,action])
    eq(original.trace[offset].slice(0,2),[seat,order.round])
    eq(data.trace.slice(0,offset),original.trace.slice(0,offset))
    eq(receipt(one,seat),stored)
    eq(terminal(data,seat),results[arm])
  }
  eq(alias,expected)
}
export function observed(M,mask,v,row){
  const {first,contact}=row
  const see=observer(M)
  v.config.seed=0
  return mask.wrap(live=>({next(){
    const c=see(live)
    assert.ok(c)
    eq(c.x,contact.x)
    eq(c.proposals,Object.fromEntries(arms.filter(k=>first[k]?.offset===contact.offset).map(k=>[k,first[k].action])))
    return encode(M,live,c)
  }}))(v).next(v)
}
function replay(M,mask,map,data,rows){
  const out=rows.map(()=>null),last=Math.max(...rows.map(t=>t.contact?.offset??-1))
  if(last<0)return out
  const g=open(map.config)
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    for(let j=0;j<=last;j++){
      const [seat,r,a]=data.trace[j],row=rows[seat]
      eq([g.side,g.s.round],[seat,r])
      if(row.contact?.offset===j){
        const prev=data.trace[j-1]
        assert.ok(!prev||prev[0]!==seat||prev[1]!==r||prev[2].kind==='end')
        out[seat]=observed(M,mask,g.view(),row)
      }
      if(j<last)assert.ok(g.act(a))
    }
    return out
  }finally{g.dispose()}
}
function sample(map,t,z){
  const {i,seat,contact,results,links,alias}=t
  if(contact){
    assert.ok(z&&Object.getPrototypeOf(z)===Object.prototype&&Object.keys(z).length>0)
    assert.ok(Object.values(z).every(Number.isFinite))
  }else eq(z,null)
  return {i,seat,terrain:map.terrain,players:map.players,x:contact?.x??null,z,results,links,alias,offset:contact?.offset??null}
}
function extract(M,mask,cache,{job,rows,key,dir}){
  const {map,source}=job,{index,i}=map
  if(!cache.has(index))cache.set(index,stages(index,index)[0])
  const stage=cache.get(index),j=stage.rows.findIndex(t=>t.i===i)
  eq([stage.grid,stage.plan.maps.find(t=>t.i===i)],[source,map])
  const ref=artifact(stage,j,'base'),original=ref.one.data
  eq(receipt(ref.one,null),ref.receipt)
  for(const t of rows){
    const old=stage.rows[j+t.seat],result=terminal(original,t.seat)
    eq([old.i,old.seat,old.links.base,old.results.base,t.links.base,t.results.base],[i,t.seat,ref.link,result,ref.link,result])
    paired(t,original,arm=>verified(dir,key,map,t.seat,arm))
  }
  const z=replay(M,mask,map,original,rows)
  return rows.map(t=>sample(map,t,z[t.seat]))
}
function seal(b,ledger,rows){
  const {start,end}=ledger,previous=b===1?null:get(root,'page-'+(b-1)),key=digest(spec())
  assert.equal(start,previous?.end??spec().source)
  const contacts=rows.filter(t=>t.z),fields=contacts.length?Object.keys(contacts[0].z):[]
  for(const t of contacts)eq(Object.keys(t.z),fields)
  return {b,key,chain:previous?digest(previous):key,start,end,hash:digest(rows),
    seats:rows.length,contacts:contacts.length,fields}
}
export function read(b){
  const stamp=get(root,'page-'+rangeChecked(b)),input=ledger(b)
  eq(get(root,'plan'),spec())
  const data=get(root,'rows-'+b)
  let n=0
  for(const {job,rows} of input.maps)for(const t of rows){
    eq(data[n],sample(job.map,t,data[n].z))
    n++
  }
  assert.equal(data.length,n)
  eq(stamp,seal(b,input,data))
  return data
}
function rangeChecked(b){range(b);return b}
export async function run(mode,limit=pages){
  range(limit)
  assert.ok(['--run','--follow','--verify'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root),cache=new Map()
  let M,undo,mask
  try{
    save(root,'plan',spec(),verify)
    console.log(JSON.stringify(status()))
    for(let b=1;b<=limit;b++){
      if(!verify&&ready(b)){read(b);continue}
      while(!closed(b)){
        if(mode!=='--follow'||existsSync(join(root,'STOP')))return status()
        await wait(15000)
      }
      if(!verify&&existsSync(join(root,'STOP')))return status()
      if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      const input=ledger(b),data=input.maps.flatMap(p=>extract(M,mask,cache,p)),stamp=seal(b,input,data)
      save(root,'rows-'+b,data,verify)
      save(root,'page-'+b,stamp,verify)
      read(b)
      console.log(JSON.stringify({b,n:stamp.seats,contacts:stamp.contacts,dimension:stamp.fields.length,hash:stamp.hash}))
    }
    if(limit===pages)save(root,'summary',{pages,seats:969,chain:digest(get(root,'page-'+pages))},verify)
    return status()
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]??'--status'
  if(mode==='--status')console.log(JSON.stringify(status()))
  else await run(mode,Number(process.argv[3]??pages))
}
