// Offline only. Each seat has a completed parent. Historical panels can
// have different parents per seat. Pay once per alternative, sequentially. A seat never receives
// another seat's controller, result or private observation as live input.
import {arms,better} from './mistvale-evolution-inlet-lance-market-learn.mjs'
export const modes=['even','relay','value','rescue']
export function state(){return {global:{},groups:{},maps:0}}
export function policy(record,key){
  const g=record.groups[key]??{}
  const score=k=>(record.global[k]??0)/(24+record.maps)+(g[k]??0)/(9+(g.n??0))
  return ['relay','even','value','rescue'].sort((a,b)=>score(b)-score(a))[0]
}
export function feedback(record,key,runs){
  const g=record.groups[key]??={n:0}
  for(const mode of modes){
    const q=runs[mode],v=q.hit+.1*q.rescue+.02*q.again
    record.global[mode]=(record.global[mode]??0)+v
    g[mode]=(g[mode]??0)+v
  }
  record.maps++;g.n++
}
export function measure(rows){
  return {seats:rows.length,hit:rows.filter(r=>r.steps>0).length,
    rescue:rows.filter(r=>!r.b.win&&r.best.win).length,polish:rows.filter(r=>r.b.win&&r.steps>0).length,
    again:rows.filter(r=>r.steps>1).length,wins:rows.filter(r=>r.best.win).length}
}
function offer(q,mode){
  const a=q.ranking[q.next]
  if(!a)return -Infinity
  const prob=Math.max(.01,a.value)
  if(mode==='even')return -q.next
  if(mode==='relay')return (q.steps?-10:0)-q.next
  // Let the probability choose the order inside a wave and protect first
  // wins before repeats. Equal parent costs are not required.
  if(mode==='value')return (q.steps?-10:0)+prob/(1+q.next)**.65
  if(mode==='rescue')return (q.steps?-10:0)+(q.b.win?0:1)-q.next+prob*.25
  throw Error('Unknown allocator')
}
function valid(t){
  return Number.isSafeInteger(t.rounds)&&t.rounds>0&&Number.isSafeInteger(t.losses)&&t.losses>=0&&
    typeof t.win==='boolean'&&typeof t.timeout==='boolean'&&!(t.win&&t.timeout)
}
export function pool(inputs,mode,pay){
  if(!modes.includes(mode)||inputs.length<2||inputs.length>4)throw Error('Bad panel')
  const work=inputs.map(({seat,incumbent,b,ranking},k)=>{
    const keys=new Set(ranking.map(u=>u.arm))
    if(seat!==k||!Number.isSafeInteger(b.actions)||b.actions<=0||!valid(b)||
       keys.size!==4||ranking.length!==4||keys.has(incumbent)||!arms.includes(incumbent)||
       ranking.some(u=>!arms.includes(u.arm)||!Number.isFinite(u.value)))throw Error('Invalid menu')
    return {seat,b,ranking,best:b,bestArm:incumbent,next:0,steps:0}
  })
  const cap=work.reduce((s,t)=>s+2*t.b.actions,0),calls=[]
  let spent=0
  while(spent<cap){
    let selected,top=-Infinity
    for(const q of work){
      const z=offer(q,mode)
      if(z>top){selected=q;top=z}
    }
    if(!selected)break
    const {seat}=selected,{arm}=selected.ranking[selected.next++],left=cap-spent
    const out=pay(seat,arm,left)
    if(!out){spent+=left;calls.push({seat,arm,paid:left,complete:false});break}
    const paid=out.actions
    if(!Number.isSafeInteger(paid)||paid<1||paid>left||!valid(out))throw Error('Over budget or incomplete')
    const improved=better(selected.best,out)
    if(improved){selected.best=out;selected.bestArm=arm;selected.steps++}
    spent+=paid
    calls.push({seat,arm,paid,complete:true,improved})
  }
  const rows=work.map(({seat,b,best,bestArm,steps})=>({seat,b,best,bestArm,steps}))
  return {mode,...measure(rows),cap,spent,calls,rows}
}
export function complete(y,left){
  if(!Number.isSafeInteger(y?.actions)||y.actions<1)throw Error('Missing trajectory length')
  return y.actions>left?null:y
}
