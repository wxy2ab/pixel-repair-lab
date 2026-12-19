// One prefix replay per SEARCH map. Never ask a controller for an order.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {board} from './mistvale-evolution-inlet-shoal-board-view.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-shoal-board.mjs')])
export const root=join(home,'..','inlet-shoal-board',revision)
function source(index){
  assert.ok(Number.isInteger(index)&&index>=184&&index<=210)
  const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
  const plan=get(dir,'plan')
  eq([digest(plan),plan.config.split,plan.index,plan.tasks.length,plan.maps.length],[stamp.grid,'search',index,108,36])
  return {dir,plan,stamp,grid:stamp.grid}
}
export function read(index){
  const {plan,grid:key}=source(index),meta=get(root,'page-'+index),rows=get(root,String(index))
  eq([meta.revision,meta.source,meta.index,meta.hash],[revision,key,index,digest(rows)])
  eq(rows.map(r=>[r.i,r.seat]),plan.tasks.map(t=>[t.i,t.seat]))
  const schema=get(root,'features')
  eq(digest(schema),meta.schema)
  for(const r of rows)if(r.x!==null){
    eq(Object.keys(r.x),schema)
    assert.ok(Object.values(r.x).every(Number.isFinite))
  }
  return rows
}
export function first(M,mask,map,data){
  const g=open(map.config),bySeat=new Map()
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[seat,r,a]] of data.trace.entries()){
      if(r!==1)break
      eq([g.side,g.s.round],[seat,r])
      if(!bySeat.has(seat)){
        const v=g.view()
        v.config.seed=0
        const x=mask.wrap(live=>({next:()=>board(M,live)}))(v).next(v)
        bySeat.set(seat,{x,offset,prefix:digest(data.trace.slice(0,offset))})
        if(bySeat.size===map.seats.length)break
      }
      assert.ok(g.act(a))
    }
    return bySeat
  }finally{g.dispose()}
}
function generate(M,mask,index,verify){
  const input=source(index),{plan,stamp}=input
  const archived=get(input.dir,'rows')
  eq(digest(archived),stamp.hash)
  const views=new Map(),refs=[]
  for(const m of plan.maps){
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
    const j=plan.tasks.findIndex(t=>t.i===m.i)
    const ref=artifact(input,j,'base')
    const seats=first(M,mask,m,ref.one.data)
    views.set(m.i,{seats,link:ref.link})
  }
  const rows=plan.tasks.map(({i,seat},j)=>{
    const {seats,link}=views.get(i),view=seats.get(seat),a=archived[j]
    eq([a.i,a.seat,a.links.base],[i,seat,link])
    refs.push({i,seat,link,offset:view?.offset??null,prefix:view?.prefix??null})
    return {i,seat,x:view?.x??null}
  })
  const schema=Object.keys(rows.find(r=>r.x).x)
  const meta={revision,index,source:input.grid,schema:digest(schema),hash:digest(rows),n:rows.length,
    missing:rows.filter(t=>!t.x).length,refs}
  save(root,'features',schema,verify)
  save(root,String(index),rows,verify)
  save(root,'page-'+index,meta,verify)
  eq(read(index),rows)
}
export function run(limit=210,verify=false){
  assert.ok(Number.isInteger(limit)&&limit>=184&&limit<=210)
  const release=verify?()=>{}:lock(root)
  let mask,undo,M
  try{
    const plan={revision,engine:environment(),split:'search',train:[184,200],cal:[201,204],review:[205,210],
      window:'round 1 before the first recorded action, every grid task, no decision gives null'}
    save(root,'plan',plan,verify)
    console.log(root)
    const pages=[]
    for(let index=184;index<=limit;index++){
      if(!verify&&existsSync(join(root,'STOP')))return
      if(verify||!existsSync(join(root,'page-'+index+'.json'))){
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        generate(M,mask,index,verify)
      }
      const rows=read(index),page=get(root,'page-'+index)
      pages.push({index,key:digest(page),n:rows.length,missing:page.missing})
      console.log(index,rows.length,page.missing,get(root,'features').length)
    }
    if(limit===210)save(root,'summary',{plan:digest(plan),pages,features:digest(get(root,'features')),
      seats:pages.reduce((n,t)=>n+t.n,0),missing:pages.reduce((n,t)=>n+t.missing,0)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(Number(process.argv[3]??210),process.argv[2]==='--verify')
}
