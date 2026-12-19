// The only data needed by a live decision are public rows, the turn order
// and frozen weights. Evaluating additional rivals never queries the referee.
import {scores} from './mistvale-evolution-inlet-rival-model.mjs'
import {observe} from './mistvale-evolution-inlet-rival-view.mjs'
import {wing} from './mistvale-evolution-inlet-scout-flank.mjs'
import {player} from './mistvale-evolution-inlet-refuge-counter.mjs'

export const methods=['original','initiative','nearest','threat','winner','weak','learned']
const descending=s=>s.map((_,k)=>k).sort((a,b)=>s[b]-s[a]||a-b)
export function ranking(model,n,seat,choices){
  if(![3,4].includes(n)||!choices.length||!Number.isInteger(seat)||seat<0||seat>=n)
    throw Error('Invalid rival observation')
  const {risk,win}=scores(model,choices)
  const order=choices.map(t=>(seat+t.side)%n)
  const x=choices.map(({x},i)=>{
    // Column offsets belong to the versioned observe() schema. Keep the
    // aggression forecast separate from the expected gain of changing course.
    const fog=x[6],eta=x[37],distance=x[20],enemy=win.p[i],danger=risk.p[i]
    const early=1-order[i]/(n-1)
    const row=[+(i===0),early,+!order[i],-distance,-eta,enemy,danger,
      -x[29],x[35],x[40],x[31],x[19],early*fog,enemy*fog,danger*fog,
      enemy*eta,danger*eta,enemy*+(n===4),danger*+(n===4),distance*fog]
    if(row.length!==model.gain.length||!row.every(Number.isFinite))throw Error('Invalid policy features')
    return row
  })
  const q=x.map(t=>t.reduce((v,b,i)=>v+b*model.gain[i],0))
  if(!q.every(Number.isFinite))throw Error('Invalid gain forecast')
  const list={original:choices.map((_,i)=>i),initiative:descending(order.map(i=>-i)),
    nearest:descending(choices.map(t=>-t.x[20])),threat:descending(risk.p),
    winner:descending(win.p),weak:descending(win.p.map(p=>-p)),learned:descending(q)}
  return {x,list}
}
export function decision(model,n,seat,choices){
  const {list}=ranking(model,n,seat,choices)
  const order=list[model.live]
  if(!order)throw Error('Unknown rival policy')
  return {list,rank:order[0],search:list[model.search]}
}
export function controller(model){
  return (M,ctx,base,record)=>{
    let act=base
    return v=>{
      const n=v.config.sides
      if(v.round===4&&n>=3&&v.config.victory==='leaders'&&!v.config.townLimits?.actions){
        const {choices=[]}=observe(M,v)??{}
        const arm=n===3?'marksman':'pair'
        const reply=choices.length?decision(model,n,v.seat,choices):{rank:0}
        record(reply)
        const {rank}=reply
        act=(rank?wing({arm,rank,name:arm+'-rank'+rank}):player(arm))(M,ctx,base,record)
      }
      return act(v)
    }
  }
}
