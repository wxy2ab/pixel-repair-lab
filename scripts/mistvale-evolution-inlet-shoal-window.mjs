// Fixed public decision windows on complete SEARCH grids. Replay each
// physical base once; a distinct round-seven raid prefix per tested seat.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,grid,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {board} from './mistvale-evolution-inlet-shoal-window-view.mjs'
import {root as opening} from './mistvale-evolution-inlet-shoal-board.mjs'
export {board}
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-shoal-window.mjs')])
export const root=join(home,'..','inlet-shoal-window',revision)
const limited=['base','guild','line'],siege=['base','late','needle','raid','relief']
const later=['base','late','relief'],follow=['raid','needle']
export function arms(group,round=5){
  if(group.includes('/limited/'))return round===5?[...limited]:[]
  if(!group.startsWith('eliminate/open/'))return []
  return [...(round===5?siege:round===6?later:round===7?follow:[])]
}
const eligible=t=>arms(t.group).length>0
const missing=()=>({x:null,offset:null,prefix:null})
function source(index){
  assert.ok(Number.isInteger(index)&&index>=184&&index<=210)
  const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
  const plan=get(dir,'plan')
  eq([digest(plan),plan.config.split,plan.index,plan.tasks.length,plan.maps.length],
    [stamp.grid,'search',index,108,36])
  return {dir,plan,stamp,grid:stamp.grid}
}
function schema(){
  const names=get(opening,'features')
  eq(names.length,188)
  return names
}
export function read(index){
  const s=source(index),names=schema(),rows=get(root,String(index)),meta=get(root,'page-'+index)
  eq([meta.index,meta.revision,meta.grid,meta.hash,meta.schema,rows.length],
    [index,revision,s.grid,digest(rows),digest(names),90])
  eq(rows.map(t=>[t.i,t.seat,t.group]),s.plan.tasks.filter(eligible).map(t=>[t.i,t.seat,t.group]))
  for(const t of rows){
    for(const window of t.r6?[t,t.r6,t.r7]:[t]){
      if(window.x!==null){
        eq(Object.keys(window.x),names)
        assert.ok(Object.values(window.x).every(Number.isFinite))
        assert.ok(Number.isInteger(window.offset)&&window.offset>0)
      }
    }
    eq(!!t.r6,t.group.startsWith('eliminate/open/'))
    eq(!!t.r7,!!t.r6)
  }
  return rows
}

export function views(M,mask,map,data,seats,rounds){
  const g=open(map.config),out=new Map(),last=Math.max(...rounds)
  const observe=mask.wrap(v=>({next:()=>board(M,v)}))
  try{
    eq([data.combat,data.repairs,digest(M.mapOf(g.view()).tiles)],[g.s.rng>>>0,[],map.terrain])
    for(const [offset,[k,r,a]] of data.trace.entries()){
      if(r>last)break
      eq([g.side,g.s.round],[k,r])
      const id=k+'/'+r
      if(seats.includes(k)&&rounds.includes(r)&&!out.has(id)){
        const v=g.view()
        eq([v.side,v.round],[0,r])
        v.config.seed=0
        const x=observe(v).next(v)
        out.set(id,{x,offset,prefix:digest(data.trace.slice(0,offset))})
        if(out.size===seats.length*rounds.length)break
      }
      assert.ok(g.act(a))
    }
    return out
  }finally{g.dispose()}
}
function load(s,j,arm,t,m){
  const {one,link,receipt}=artifact(s,j,arm),d=one.data
  eq([link,receipt.hash,receipt.n,receipt.repairs,d.terrain,d.combat,d.repairs,terminal(d,t.seat)],
    [t.links[arm],d.hash,d.trace.length,0,m.terrain,t.combat,[],t.results[arm]])
  return d
}
// Record actual divergences separately. These are OFFLINE diagnostics,
// never a decision-time feature and never grounds for dropping a row.
export function difference(a,b){
  let n=0
  while(n<a.length&&n<b.length&&JSON.stringify(a[n])===JSON.stringify(b[n]))n++
  if(n===a.length&&n===b.length)return null
  assert.ok(n<a.length&&n<b.length,'One trace is an unterminated prefix')
  eq(a[n].slice(0,2),b[n].slice(0,2))
  return {offset:n,seat:a[n][0],round:a[n][1]}
}
function verifyPrefix(t,round,view,paths,diffs){
  const pool=arms(t.group,round)
  const first=paths[pool[0]].trace
  for(const arm of pool){
    const trace=paths[arm].trace
    const n=trace.findIndex(([k,r])=>k===t.seat&&r===round)
    eq(n,view.offset??-1)
    if(n===-1){
      eq(paths[arm].hash,paths[pool[0]].hash)
      continue
    }
    eq(digest(trace.slice(0,n)),view.prefix)
    if(arm===pool[0])continue
    const diff=diffs[pool[0]+'/'+arm]
    if(diff)assert.ok(diff.offset>=n&&diff.seat===t.seat)
    eq(first.slice(0,n),trace.slice(0,n))
  }
}
function generate(M,mask,index,verify){
  const s=source(index),{plan,dir,stamp}=s,old=get(dir,'rows'),rows=[],refs=[]
  eq(digest(old),stamp.hash)
  const cache=new Map()
  for(const [j,t] of old.entries()){
    if(!eligible(t))continue
    const {i,seat,group}=t,map=plan.maps.find(m=>m.i===i)
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
    const open=group.startsWith('eliminate/open/')
    if(!cache.has(i)){
      const d=load(s,j,'base',t,map)
      cache.set(i,{d,link:t.links.base,obs:views(M,mask,map,d,map.seats,open?[5,6]:[5])})
    }
    const {d,link,obs}=cache.get(i)
    eq([t.links.base,t.results.base],[link,terminal(d,seat)])
    const menu=arms(group),paths={base:d},diffs={},links={}
    for(const arm of menu){
      links[arm]=t.links[arm]
      if(arm!=='base')paths[arm]=load(s,j,arm,t,map)
    }
    for(const [k,a] of menu.entries())for(const b of menu.slice(k+1)){
      const diff=difference(paths[a].trace,paths[b].trace)
      if(diff)eq(diff.seat,seat)
      diffs[a+'/'+b]=diff
      if(b==='raid'&&a==='needle')diffs['raid/needle']=diff
    }
    const row={i,seat,group,...(obs.get(seat+'/5')??missing())}
    verifyPrefix(t,5,row,paths,diffs)
    if(open){
      row.r6=obs.get(seat+'/6')??missing()
      row.r7=views(M,mask,map,paths.raid,[seat],[7]).get(seat+'/7')??missing()
      verifyPrefix(t,6,row.r6,paths,diffs)
      verifyPrefix(t,7,row.r7,paths,diffs)
    }
    rows.push(row)
    refs.push({i,seat,links,diffs})
  }
  const count=f=>rows.filter(f).length
  const page={revision,index,grid:s.grid,source:stamp.hash,schema:digest(schema()),
    hash:digest(rows),n:rows.length,missing:count(t=>!t.x),six:count(t=>t.r6?.x),seven:count(t=>t.r7?.x),refs}
  save(root,String(index),rows,verify)
  save(root,'page-'+index,page,verify)
  eq(read(index),rows)
}
export function run(verify=false,limit=210){
  assert.ok(Number.isInteger(limit)&&limit>=184&&limit<=210)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const plan={revision,engine:environment(),split:'search',schema:digest(schema()),train:[184,200],
      calibration:[201,204],test:[205,210],limited,siege,later,follow,
      observation:'Actual first command boundary: base at 5 and 6, raid at 7. Never cold-start needle at 7.'}
    console.log(root)
    save(root,'plan',plan,verify)
    save(root,'features',schema(),verify)
    const pages=[]
    for(let j=184;j<=limit;j++){
      if(!verify&&existsSync(join(root,'STOP')))return
      if(verify||!existsSync(join(root,'page-'+j+'.json')))generate(M,mask,j,verify)
      else read(j)
      const page=get(root,'page-'+j),{n,missing,six,seven}=page
      pages.push({index:j,key:digest(page),n,missing,six,seven})
      console.log(j,n,missing,six,seven)
    }
    if(limit===210){
      const total=k=>pages.reduce((n,p)=>n+p[k],0)
      const seal={plan:digest(plan),pages,n:total('n'),missing:total('missing'),six:total('six'),seven:total('seven')}
      save(root,'summary',seal,verify)
      console.log(JSON.stringify({...seal,pages:pages.length,key:digest(seal)}))
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify',Number(process.argv[3]??210))
}
