// Matched training. All four defences can depart only when the original
// driver would end round 7 or later. Hold out BOTH seats of each board.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {replayEnds} from './mistvale-evolution-inlet-corridor-round.mjs'
import {observe,families,vector} from './mistvale-evolution-inlet-corridor-view.mjs'
import {root as pilot} from './mistvale-evolution-inlet-corridor-pilot.mjs'
import {modes} from './mistvale-evolution-inlet-corridor-close.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
const revision=version([...sources('mistvale-evolution-inlet-corridor-pairs.mjs')])
const root=join(home,'corridor-pairs',revision)
const eq=assert.deepEqual
export const orders=modes.flatMap(a=>modes.filter(b=>a!==b).map(b=>[a,b]))
const dot=(v,w)=>v.reduce((s,x,j)=>s+x*w[j],0)
const value=t=>+t.win-.18*t.timeout
export function targets(r){
  const hit=a=>improves(r.base,r[a])
  return [...modes.map(a=>value(r[a])-value(r.base)),...orders.map(([a,b])=>
    +(hit(a)||hit(b))+.25*hit(a)-.04*(r[a].hash===r[b].hash)-.02*(r[a].hash===r.base.hash))]
}
export function fit(rows,kind){
  const train=rows.filter(t=>t.x).map(t=>({v:vector(kind,t.x),w:1,y:targets(t),win:t.base.win}))
  const heads=ts=>ridge(ts,32,t=>t.y)
  return {kind,live:heads(train).slice(0,modes.length),
    search:[false,true].map(win=>heads(train.filter(t=>t.win===win)).slice(modes.length))}
}
export function route(model,x){
  const fallback=['ward','ring']
  if(!x)return {arm:'base',tryLose:fallback,tryWin:fallback}
  const v=vector(model.kind,x)
  const gains=model.live.map(w=>dot(v,w)),best=Math.max(...gains)
  const pair=ws=>{const q=ws.map(w=>dot(v,w));return orders[q.indexOf(Math.max(...q))]}
  return {arm:best>.05?modes[gains.indexOf(best)]:'base',tryLose:pair(model.search[0]),tryWin:pair(model.search[1])}
}
function read(){
  const db=readLedger(),p=get(pilot,'plan'),s=get(pilot,'summary')
  eq([p.modes,p.split,s.stats.n],[modes,'search',96])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),start=new Map()
  try{
    for(const r of db.records.filter(t=>t.seat===0)){
      const {data}=db.trace(r.i,0,r.traces[0].hash)
      const rows=replayEnds(M,mask,r.map,data,observe,7,7)
      start.set(r.i,{data,rows})
    }
  }finally{mask.close();undo()}
  let chain=digest(p)
  const rows=p.jobs.map(([i,seat],j)=>{
    const d=join(pilot,'seat-'+(j+1)),t=get(d,'plan'),z=get(d,'done'),r=db.seat(i,seat)
    eq([t.chain,t.i,t.seat,t.j,digest(t),z.row.i,z.row.seat],[chain,i,seat,j,z.key,i,seat])
    const {data,rows}=start.get(i),state=rows.find(t=>t.seat===seat)
    const out={i,seat,x:state?.x??null,base:z.row.base}
    eq(out.base,terminal(data,seat))
    for(const a of modes){
      const {one,link}=verified(d,z.key,r.map,seat,a)
      const g=one.data
      verifyTrace(g)
      eq([g.combat,link,terminal(g,seat)],[data.combat,z.row[a].link,z.row[a].y])
      if(!state)eq(g.hash,data.hash)
      else eq(g.trace.slice(0,state.offset),data.trace.slice(0,state.offset))
      out[a]=z.row[a].y
    }
    chain=digest(z)
    return out
  })
  eq([chain,new Set(rows.map(t=>t.i+'/'+t.seat)).size,start.size],[s.chain,96,48])
  return {rows,chain}
}
export function summarize(rows,picks){
  const t={base:0,wins:0,saved:0,lost:0,timeout:0,changed:0,rescued:0,improved:0,calls:0,
    possibleRescue:0,possibleImprovement:0}
  for(const [j,r] of rows.entries()){
    const p=picks[j],b=r.base,y=r[p.arm]
    t.base+=+b.win;t.wins+=+y.win;t.saved+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win)
    t.timeout+=+y.timeout;t.changed+=+(y.hash!==b.hash)
    const hit=a=>improves(b,r[a])
    if(modes.some(hit))t[b.win?'possibleImprovement':'possibleRescue']++
    for(const a of b.win?p.tryWin:p.tryLose){
      t.calls++
      if(hit(a)){t[b.win?'improved':'rescued']++;break}
    }
  }
  return t
}
export function run(verify){
  const {rows,chain}=read()
  const ids=[...new Set(rows.map(t=>t.i))].sort((a,b)=>a-b)
  const folds=Array.from({length:6},(_,j)=>ids.slice(j*8,j*8+8))
  const plan={revision,split:'search',usage:'retrospective',source:chain,folds,modes,families,
    lambda:32,threshold:.05,inputs:digest(rows)}
  save(root,'plan',plan,verify)
  save(root,'rows',rows,verify)
  const stats={fixed:summarize(rows,rows.map(()=>route(null,null)))}
  for(const k of families){
    const models=folds.map(ids=>fit(rows.filter(t=>!ids.includes(t.i)),k))
    const picks=rows.map(t=>route(models[folds.findIndex(f=>f.includes(t.i))],t.x))
    save(root,k,{models,picks,all:fit(rows,k)},verify)
    stats[k]=summarize(rows,picks)
  }
  save(root,'summary',{plan:digest(plan),eligible:rows.filter(t=>t.x).length,stats},verify)
  console.log(root,JSON.stringify(stats))
}
if(import.meta.main)run(process.argv.includes('--verify'))
