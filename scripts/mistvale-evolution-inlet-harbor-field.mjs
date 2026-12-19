// Replay only the public R1 activation of each seat. The training reader
// accepts sealed SEARCH pages only. first() is also usable by a verifier
// with its own map and trace; it never opens, scores or writes an archive.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,grid,get,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import * as initial from './mistvale-evolution-inlet-shoal-board.mjs'
import * as stream from './mistvale-evolution-inlet-shoal-board-stream.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {matrix} from './mistvale-evolution-inlet-harbor-matrix.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-harbor-field.mjs')])
export const root=join(home,'..','inlet-harbor-field',revision)
const pages=Array.from({length:57},(_,j)=>j<27?184+j:j-26)
const ready=(dir,page)=>existsSync(join(dir,'page-'+page+'.json'))
const quality=(dir,label)=>digest(get(dir,label))
const ids=t=>[t.i,t.seat]

export function first(M,mask,map,data){
  const g=open(map.config),found=new Map()
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[seat,r,a]] of data.trace.entries()){
      if(r!==1)break
      eq([g.side,g.s.round],[seat,1])
      if(!found.has(seat)){
        const v=g.view()
        v.config.seed=0
        eq([v.side,v.seat,v.round],[0,seat,1])
        const x=mask.wrap(s=>({next:()=>matrix(M,s)}))(v).next(v)
        found.set(seat,{x,offset,prefix:digest(data.trace.slice(0,offset))})
        if(found.size===map.seats.length)break
      }
      assert.ok(g.act(a))
    }
    return found
  }finally{g.dispose()}
}

function source(page){
  assert.ok(pages.includes(page),'Expected SEARCH 184-210 or sealed stream 1-30')
  const old=page>=184,src=old?initial:stream
  assert.ok(ready(src.root,page),'Missing sealed Shoal page '+page)
  const rows=src.read(page),stamp=get(src.root,'page-'+page)
  eq([rows.length,stamp.n,stamp.refs.map(ids)],[108,108,rows.map(ids)])
  if(old){
    const seal=get(src.root,'summary')
    eq([seal.plan,seal.pages[page-184].key],[quality(src.root,'plan'),digest(stamp)])
  }else{
    eq(stamp.chain,quality(src.root,page===1?'plan':'page-'+(page-1)))
  }
  return stamp
}

function inputs(page){
  const stamp=source(page)
  if(page>=184){
    const dir=join(grid,String(page),stamp.source),plan=get(dir,'plan'),archive=get(dir,'rows')
    eq([digest(plan),plan.index,plan.config.split,digest(archive)],
      [stamp.source,page,'search',get(grid,'batch-'+page).hash])
    eq(archive.map(t=>[t.i,t.seat,t.links.base]),stamp.refs.map(t=>[t.i,t.seat,t.link]))
    return {stamp,items:plan.maps.map(map=>{
      const j=plan.tasks.findIndex(t=>t.i===map.i)
      assert.ok(j>=0)
      return {map,ref:artifact({dir,plan,grid:stamp.source},j,'base')}
    })}
  }
  const p=get(series,'plan'),ticket=get(series,'ticket-'+page),seal=get(series,'closed-'+page)
  const raw=join(home,'variety',p.provenance.variety)
  eq([p.split,p.provenance.split,quality(raw,'plan')],['search','search',p.provenance.upstream])
  let before=page===1?p.provenance.upstream:get(series,'closed-'+(page-1)).upstream
  const items=ticket.maps.map((i,k)=>{
    const j=(page-1)*36+k,dir=join(raw,String(i)),marker=get(raw,'map-'+(j+1))
    const plan=get(dir,'plan'),map=plan.map,saved=get(dir,'rows')
    eq([marker.j,marker.i,marker.key,marker.hash,marker.chain,plan.split,plan.chain,map.i],
      [j,i,digest(plan),digest(saved),before,'search',before,i])
    const ref=verified(dir,marker.key,map,null,'base')
    eq(saved.map(t=>[t.seat,t.links.base]),map.seats.map(k=>[k,ref.link]))
    before=digest(marker)
    return {map,ref}
  })
  eq(before,seal.upstream)
  return {stamp,items}
}

function extract(M,mask,page){
  const {stamp,items}=inputs(page),views=new Map()
  eq(items.length,36)
  for(const {map,ref} of items){
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&!views.has(map.i))
    const {one:{data},receipt,link}=ref
    eq([receipt.repairs,receipt.hash,receipt.n,data.terrain],[0,data.hash,data.trace.length,map.terrain])
    const seats=first(M,mask,map,data)
    views.set(map.i,{seats,link})
  }
  const refs=[],rows=[]
  for(const {i,seat} of stamp.refs){
    const {link,seats}=views.get(i),q=seats.get(seat)
    refs.push({i,seat,link,offset:q?.offset??null,prefix:q?.prefix??null})
    rows.push({i,seat,x:q?.x??null})
  }
  eq(refs,stamp.refs)
  return {rows,refs,source:digest(stamp)}
}

function validate(rows,schema){
  eq(rows.length,108)
  eq(new Set(rows.map(t=>t.i)).size,36)
  eq(new Set(rows.map(t=>t.i+'/'+t.seat)).size,108)
  for(const {x} of rows)if(x!==null){
    eq(Object.keys(x),schema)
    assert.ok(x.round===1&&Object.values(x).every(Number.isFinite))
  }
}

export function read(page){
  const anchor=source(page),data=get(root,'page-'+page),rows=get(root,String(page)),schema=get(root,'features')
  const plan=get(root,'plan'),prior=pages[pages.indexOf(page)-1]
  eq([plan.split,plan.revision],['search',revision])
  eq([data.page,data.revision,data.chain,data.source,data.schema,data.hash,data.n,data.missing],
    [page,revision,prior?quality(root,'page-'+prior):digest(plan),digest(anchor),digest(schema),
      digest(rows),rows.length,rows.filter(t=>t.x===null).length])
  eq(data.refs,anchor.refs)
  eq(rows.map(ids),data.refs.map(ids))
  validate(rows,schema)
  return rows
}

export function status(){
  let n=0
  while(n<pages.length&&ready(root,pages[n]))n++
  return {root,alive:alive(root),static:Math.min(27,n),stream:Math.max(0,n-27),
    complete:existsSync(join(root,'summary.json'))}
}

// A static endpoint (184..210) stops inside the initial grid. An endpoint
// in 1..30 includes the full initial grid plus that many stream pages.
export async function run(mode,limit){
  assert.ok(['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify',follow=mode==='--follow'
  const stop=()=>!verify&&existsSync(join(root,'STOP'))
  if(limit===undefined){
    const available=verify?status().stream:stream.status().done
    limit=follow?30:available||210
    if(verify&&!available&&status().static)limit=183+status().static
  }
  assert.ok(pages.includes(limit),'Expected endpoint 184-210 or 1-30')
  const release=verify?()=>{}:lock(root)
  let M,undo,mask
  try{
    const a=get(initial.root,'plan'),b=get(stream.root,'plan')
    eq([a.split,b.split,b.board,b.series,basename(stream.root)],['search','search',basename(initial.root),
      quality(series,'plan'),b.revision])
    const plan={revision,split:'search',engine:environment(),initial:quality(initial.root,'summary'),
      stream:digest(b),pages,window:'Public R1, before first command of each physical seat. Same prefix as Shoal.'}
    eq([a.engine,b.engine],[plan.engine,plan.engine])
    save(root,'plan',plan,verify)
    console.log(JSON.stringify({root,pid:process.pid,mode,limit}))
    let chain=digest(plan)
    const log=[]
    for(const page of pages){
      if(stop())return
      if(page<=30&&!ready(stream.root,page)){
        assert.ok(follow,'Missing sealed Shoal stream page '+page)
        console.log('waiting for Shoal stream',page)
        while(!ready(stream.root,page)){
          await wait(15000)
          if(stop())return
        }
      }
      if(verify||!ready(root,page)){
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        const {source,refs,rows}=extract(M,mask,page),schema=Object.keys(rows.find(t=>t.x).x)
        validate(rows,schema)
        const meta={revision,page,chain,source,schema:digest(schema),hash:digest(rows),n:rows.length,
          missing:rows.filter(t=>t.x===null).length,refs}
        save(root,'features',schema,verify)
        save(root,String(page),rows,verify)
        save(root,'page-'+page,meta,verify)
      }
      const rows=read(page),meta=get(root,'page-'+page)
      eq(meta.chain,chain)
      chain=digest(meta)
      log.push({page,key:chain,n:rows.length,missing:meta.missing})
      console.log(JSON.stringify({page,pages:log.length,n:rows.length,fields:get(root,'features').length,missing:meta.missing,chain}))
      if(page===210||page===30){
        const result={plan:digest(plan),features:meta.schema,chain,pages:log,seats:108*log.length,
          missing:log.reduce((s,t)=>s+t.missing,0)}
        save(root,page===210?'static':'summary',result,verify)
      }
      if(page===limit)return
    }
  }finally{mask?.close();undo?.();release()}
}

if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  if(process.argv[2]==='--status')console.log(JSON.stringify(status()))
  else await run(process.argv[2],process.argv[3]===undefined?undefined:Number(process.argv[3]))
}
