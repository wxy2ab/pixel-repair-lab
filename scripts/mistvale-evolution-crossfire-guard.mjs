// Count the funnel on real post-attack states, independently of which
// first intervention the online player chose. No later command is read
// until the post-attack positions and reply sets have been evaluated.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book,home} from './mistvale-evolution-crossfire-source.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {replies,protection} from './mistvale-evolution-crossfire-policy.mjs'
const revision=version([import.meta.url,'mistvale-evolution-crossfire-source.mjs','mistvale-evolution-crossfire-policy.mjs'])
const front=(M,u)=>['armor','line'].includes(M.formation(u))
const ground=u=>u&&u.hp>0&&!u.guard&&!u.transport&&!u.z
export function status(M,v,id){
  const s=M.v4Visible(v),u=s.units.find(t=>t.id===id)
  if(!ground(u)||u.side||front(M,u)&&u.type!=='leader')return null
  const all=s.units.filter(t=>!t.side&&t.id!==id&&ground(t)&&front(M,t)&&t.type!=='leader')
  const free=all.filter(t=>!t.acted&&t.mp>0&&t.hp>=.4*M.stats(t).hp)
  const ready=free.filter(t=>M.distance(t,u)<=t.mp+1)
  const counts={all:all.length,free:free.length,ready:ready.length}
  if(!ready.length)return counts
  const field=publicField(M,s)
  const cells=new Map()
  for(const a of ready){
    if(!field.safe(a))continue
    const ps=landings(M,s,a.id,{root:true}).filter(p=>!p.hold&&!p.special&&!p.z&&field.safe(p)&&M.distance(p,u)===1)
    if(ps.length)cells.set(a,ps)
  }
  if(!cells.size)return counts
  counts.reach=cells.size
  const base=replies(M,s,[id],field)
  if(!(base[0]?.value>=4))return counts
  counts.threats=base.length
  const best=base.slice(0,3)
  let n=0
  for(const [a,ps] of cells)for(const p of ps)if(best.some(t=>!M.distance(p,t)||
    t.physical&&!t.screened&&M.canScreen(t,u,{...a,x:p.x,y:p.y})))n++
  counts.intercept=n
  const cover=n?protection(M,s,u,base,field,cells):null
  return {...counts,attack:base[0],cover}
}
function scan(M,src,t){
  const old=baseline(t,src).data,g=open(src.proof.row.config),P=masked(M),samples=[]
  try{
    let id=null
    for(const [offset,[k,r,a]] of old.trace.entries()){
      if(r>35)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(id!=null&&k===t.seat&&g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
        const v=g.view()
        v.config.seed=0
        const entry=status(P,v,id)
        if(entry)samples.push({offset,r,id,...entry})
      }
      id=k===t.seat&&a.kind==='attack'?a.id:null
      assert.ok(g.act(a))
    }
    const cut=t.point?.offset
    const first=samples.find(x=>x.cover)
    if(t.point?.proposal.cover)assert.deepEqual(first?.cover,t.point.proposal.cover)
    if(first)assert.ok(cut<=first.offset)
    return {i:t.i,seat:t.seat,players:t.players,cut:cut??null,samples}
  }finally{g.dispose()}
}
export function stats(rows){
  const samples=rows.flatMap(t=>t.samples)
  const tally=k=>({states:samples.filter(t=>t[k]).length,seats:rows.filter(t=>t.samples.some(x=>x[k])).length})
  return {n:rows.length,total:samples.length,...Object.fromEntries(['all','free','ready','reach','threats','intercept','cover'].map(k=>[k,tally(k)])),
    later:rows.filter(t=>t.samples.some(x=>x.cover)&&!t.samples.some(x=>x.cover&&x.offset===t.cut)).length}
}
export function run(n,verify=false){
  const source=book(n),M=runtime(),restore=installKnownForts(M),fetch=input()
  const plan={revision,n,source:source.key,hash:source.summary.hash},key=digest(plan),dir=join(home,'guard',key)
  try{
    write(dir,'plan',plan,verify)
    const rows=source.rows.map(t=>scan(M,fetch(t),t))
    const summary={key,n,hash:digest(rows),stats:stats(rows)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{restore()}
}
if(import.meta.main)for(const n of process.argv[2].split(',').map(Number))run(n,process.argv.includes('--verify'))
