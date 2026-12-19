// Rebuild public snapshots and separately label the observed endgame.
// No replay labels or original commands are passed to any controller.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-bastion-hard-source.mjs'
import {sealed} from './mistvale-evolution-bastion-hard-archive.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-bastion-hard-archive.mjs'])
function cycle(M,job,data){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set(),remnant=new Map()
  const count=config.races.length,frames=[],attacks=[],economy=[]
  let turn
  try{
    for(const [offset,[k,r,a]]of data.trace.entries()){
      assert.equal(g.side,k);assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){g.remnantTurns[k]++;remnant.set(k,r)}
      if(k===seat&&turn!==r){
        const v=g.view();v.config.seed=0
        const s=M.v4Visible(v),h=s.units.find(u=>!u.side&&u.type==='leader')
        if(h){
          const armies=Array.from({length:count},(_,i)=>{
            const units=s.units.filter(t=>(t.side+seat)%count===i&&!t.guard&&t.hp>0&&(!s.fog||M.explored(s,t)))
            const chief=units.find(t=>t.type==='leader')
            const gap=units.map(t=>M.distance(h,t))
            return {i,n:units.length,hp:units.reduce((n,u)=>n+u.hp,0),near:gap.filter(d=>d<=8).length,
              gap:Math.min(999,...gap),reach:units.filter((t,j)=>gap[j]<=M.stats(t).mp+M.stats(t).reach).length,
              ruler:chief?[chief.id,chief.x,chief.y,chief.hp]:null}
          })
          frames.push({r,offset,armies,gold:s.gold[0],income:M.income(s,0),wind:s.bag?.tailwind??0,command:s.commands?.[0]?.points,
            positions:s.units.filter(t=>!t.side&&t.hp>0).map(t=>[t.id,t.type,t.x,t.y,t.hp])})
        }
        turn=r
      }
      if(k===seat&&['recruit','hireHero','economy'].includes(a.kind))economy.push({r,offset,a})
      const target=a.kind==='attack'&&g.s.units.find(t=>t.id===a.target&&t.type==='leader')
      const hit=target&&{r,offset,seat:k,id:a.id,defender:(k+target.side)%count,target:target.id,hp:target.hp}
      g.act(a)
      if(hit){
        hit.after=g.s.units.find(t=>t.id===hit.target)?.hp??0
        attacks.push(hit)
      }
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  return {frames,attacks,economy}
}
export function audit(verify=false){
  const {games,receipts}=sealed()
  const plan={revision,receipts}
  const key=digest(plan),dir=join(home,'replay',key),rows=[],used=new Set()
  write(dir,'plan',plan,verify)
  const M=runtime(),restore=installKnownForts(M)
  try{
    for(const {kind,row,job,src,sample} of games){
      const {id,arm,split}=row
      const items=used.has(id)?[]:[['parent',src]]
      used.add(id)
      if(row.actual.result.win||['shift','same','later'].includes(arm))items.push([kind+'-'+arm,sample])
      for(const [label,{link,data,log=[]}] of items){
        const {frames,attacks,economy}=cycle(M,job,data),seat=job.proof.row.seat
        const winds=data.trace.filter(([k,r,a])=>k===seat&&a.kind==='use'&&a.item==='tailwind').map(t=>t[1])
        const detail={id,label,seat,link,winds,first:label==='parent'?null:split,frames,attacks,economy,result:data.result}
        const body={id,label,link,hash:digest(detail),seat,first:detail.first?.offset??null,actions:log.length,
          deaths:attacks.filter(t=>!t.after).map(t=>[t.r,t.seat,t.defender]),
          winner:data.result.winner,rounds:data.result.rounds,out:data.result.outAt[seat],
          loss:data.result.losses[seat],held:data.result.survivors[seat],lord:data.result.lordHP[seat]}
        write(dir,id+'-'+label,detail,verify)
        rows.push(body)
      }
    }
  }finally{restore()}
  write(dir,'rows',rows,verify)
  const summary={key,hash:digest(rows),originals:used.size,n:rows.length-used.size,
    wins:rows.filter(t=>t.seat===t.winner).map(t=>[t.id,t.label])}
  write(dir,'summary',summary,verify)
  assert.equal(read(join(dir,'summary.json')).hash,summary.hash)
  console.log(JSON.stringify(summary))
  return {rows,summary}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
