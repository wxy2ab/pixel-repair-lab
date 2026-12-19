// Learn from paired outcomes against Shoal. The R1 gate knows only the
// original public plan and the proposed opening, never the delayed view.
import {recruit,keyed,menu} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
export function create(){return {gates:{},rank:{},dry:0,rotations:0,samples:0}}
function bins(c,b,a){
  const kind=k=>recruit.includes(k)?'wait':k
  return ['all','size/'+c.n,'goal/'+c.goal+'/'+Number(c.slots===1),
    'change/'+kind(b)+'/'+kind(a),'route/'+c.n+'/'+kind(a)]
}
function add(table,k,x){
  const t=table[k]??={n:0,value:0,bill:0}
  t.n++;t.value+=x.value;t.bill+=x.bill
}
export function admit(s,c,b,a){
  const cells=bins(c,b,a).map(k=>s.gates[k]).filter(t=>t)
  const value=cells.reduce((n,t)=>n+t.value/(t.n+12),0)
  return value>.05
}
export function order(s,c,b,arm,pred,proposal){
  const q=menu.filter(a=>a!==arm).map(a=>{
    const seen=s.rank[+b.win+'/'+c.n+'/'+a],all=s.rank[+b.win+'/*/'+a]
    const score=t=>(t?.value??0)/((t?.bill??0)+5)
    const prior=pred.find(t=>t.arm===a)?.hit??.23
    return {a,value:.35*prior+.35*score(all)+.30*score(seen)+.08*(proposal===a)}
  }).sort((a,b)=>b.value-a.value)
  if(s.dry>=3)q.unshift(...q.splice(s.rotations%q.length,1))
  return q.map(t=>t.a)
}
export function update(s,c,b,first,proposal,ys,queue){
  if(!menu.every(a=>ys[a])||!menu.includes(proposal)||queue.length!==4||new Set(queue).size!==4||
    queue.some(a=>a===b||!menu.includes(a)))throw Error('Missing trial')
  const p=ys[b],q=ys[proposal]
  if(q.hash!==p.hash)for(const key of bins(c,b,first))
    add(s.gates,key,{value:+q.win- +p.win-.2*(+q.timeout- +p.timeout),bill:1})
  for(const a of queue){
    const y=ys[a]
    for(const g of [c.n,'*'])add(s.rank,+p.win+'/'+g+'/'+a,{value:+strict(p,y),bill:Math.min(5,y.actions/p.actions)})
  }
  if(s.dry>=3)s.rotations++
  s.dry=strict(p,ys[queue[0]])?0:s.dry+1
  s.samples++
}
export function tally(s,view,first,arm,ys,queue){
  const b=view.incumbent,parent=ys[b],accept=admit(s,view.c,b,first)
  const attempts=keyed(['fixed','learned'],name=>{
    const order=name==='learned'?queue:menu.filter(a=>a!==b)
    let room=2*parent.actions,hits=0,best=parent
    for(const a of order){
      const y=ys[a]
      if(y.actions>room)break
      room-=y.actions
      if(strict(best,y)){best=y;hits++}
    }
    return {hits,win:best.win}
  })
  return {accept,trial:ys[arm],selected:accept?ys[arm]:parent,attempts}
}
