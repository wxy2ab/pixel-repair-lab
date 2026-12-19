// Online, observer-only policy. Never uses archived availability or results.
import {trigger,propose,second} from './mistvale-evolution-inlet-lance-osprey-moves.mjs'
export const options=['evade','escort','once','initiative']
export const channel=k=>k==='once'?'initiative':k
export function features(c){
  return ['all','size/'+c.n,'goal/'+c.goal,'phase/'+c.phase,'keep/'+c.keep,
    'load/'+Number(c.load>=1),'mobile/'+c.mobile,'risk/'+Number(c.risk>=.4),
    'wave/'+Number(c.count>=2),'early/'+Number(c.round<=12)]
}
export function select(table,c,choice){
  const keys=features(c)
  let best=0,arm='keep'
  for(const k of options){
    if(!choice.includes(channel(k)))continue
    const bonus=k==='initiative'?.015:0
    const value=keys.reduce((v,key)=>{
      const r=table[key]?.[k]
      return r?v+(r.sum-.35*Math.sqrt(r.flips))/(r.count+5):v
    },0)/keys.length+bonus
    if(value>best){best=value;arm=k}
  }
  return arm
}
export function driver(build,{arm,net,player},ask=propose,follow=second){
  if(!['keep','auto',...options].includes(arm))throw Error('Unknown intervention')
  return (M,ctx,base,record=()=>{})=>{
    let queue,selected=arm,used=0
    const notify=e=>ctx.notify(e)
    // The arena verifies opening selection synchronously, before next().
    const send=(fn,e)=>queue&&e?.stage!=='routing'?queue.push([fn,e]):fn(e)
    const original=build(M,{...ctx,notify:e=>send(notify,e)},base,e=>send(record,e))
    function issue(e,action){
      record(e);notify({...e,action})
      return action
    }
    return initial=>{
      if(selected==='keep'||used>=(selected==='initiative'?3:1))return original(initial)
      queue=[]
      const turn=original(initial)
      let changed=false,resume,end,aim
      return {next(v=initial){
        if(changed){
          if(end)return end
          if(aim){
            const a=follow(M,v,aim)
            aim=null
            if(a)return issue({stage:'osprey-second',round:v.round,arm:selected},a)
          }
          resume??=base(v)
          return resume.next(v)
        }
        queue??=[]
        const a=turn.next(v),calls=queue
        queue=null
        const release=()=>{
          for(const [fn,e] of calls)fn(e)
          return a
        }
        if(selected==='keep'||!trigger(a)||a.kind!=='end'&&['evade','escort'].includes(selected))return release()
        const p=ask(M,v,a,net)
        if(!p)return release()
        if(selected==='auto')selected=select(player,p.ctx,Object.keys(p))
        const pick=p[channel(selected)]
        if(!pick)return release()
        changed=true;used++
        if(a.kind==='end')end=a
        if(pick.kind==='focus')aim=pick
        const {action,...detail}=pick
        return issue({stage:'osprey',round:v.round,arm:selected,proposed:a,ctx:p.ctx,...detail},action)
      }}
    }
  }
}
