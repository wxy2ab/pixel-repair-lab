// Offline analysis of a completed match. Look back from a costly interval,
// never use an unplayed alternative's outcome to price that alternative.
import {scan} from './mistvale-evolution-fork-source.mjs'
import {hero} from './mistvale-evolution-fork-hero.mjs'
import {formation} from './mistvale-evolution-fork-formation.mjs'
import {push} from './mistvale-evolution-fork-push.mjs'
import {state} from './mistvale-evolution-fork-points.mjs'
import {pathKey} from './mistvale-evolution-fork-order.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'
import {space} from './mistvale-evolution-observe-space.mjs'
import {order} from './mistvale-evolution-observe-order.mjs'
import {lanes} from './mistvale-evolution-board-lanes.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'

export function setbacks(frames,eliminated){
  return frames.map((a,i)=>{
    const next=frames[i+1]
    const lost=next?a.ids.filter(id=>!next.ids.includes(id)).length:eliminated?a.ids.length:0
    const injury=Math.max(0,1-(next?.hp??(eliminated?0:a.hp))/a.hp)
    // A late collapse must not swamp the earlier costly turn that caused it.
    const cost=.6*lost/Math.max(4,a.ids.length)+.3*injury+.1*a.pressure
    return {round:a.round,lost,injury,cost}
  })
}
export function urgency(losses,round,lead){
  let best=0
  for(const loss of losses){
    const dt=loss.round-round
    if(dt<0||dt>lead+3)continue
    best=Math.max(best,loss.cost/(1+Math.abs(dt-lead)))
  }
  return best
}
const group=x=>['hero','formation','duo','trio'].includes(x)?'policy':'tactic'
export function propose(M,record,chain,used,model,step){
  const frames=[],choices=[],purchases=new Set()
  const {base,proof:{row:{seat}}}=record
  const earliest=Math.max(5,(chain.at(-1)?.point.round??0)+1)
  scan(record,({round,offset,action,view,first})=>{
    if(round<earliest)return
    const s=M.v4Visible(view)
    const chief=s.units.find(t=>!t.side&&t.type==='leader')
    if(!chief)return
    const make=(name,features,options)=>({round,offset,kind:name,features,context:state(M,view),original:action,options})
    function offer(point,arm,score){
      const commands=point.options[arm],key=pathKey([...chain,{point,arm}])
      if(used.has(key))return
      if(commands.every((a,i)=>digest([seat,round,a])===digest(base.trace[offset+i]??null)))return
      choices.push({point,arm,key,score})
    }
    let observation
    function estimate(point){
      if(!observation){
        observation={}
        for(const [k,fn] of [['space',space],['budget',budget]])
          for(const [field,value] of Object.entries(fn(M,view)))observation[k+'/'+field]=value
      }
      for(const {arm,score} of order(model,base.win,[{point,x:observation}]))offer(point,arm,score)
    }
    if(first){
      const ids=s.units.filter(t=>!t.side&&!t.guard&&t.hp>0).map(t=>t.id)
      const pressure=Math.min(1,s.units.filter(t=>t.side&&M.distance(t,chief)<=M.stats(t).mp+M.stats(t).reach).length/3)
      frames.push({round,ids,hp:chief.hp,pressure})
      if(state(M,view).near){
        for(const t of M.v139Proposals(view)){
          const a=t.actions,kind=t.kind
          if(!['screen','aura','pincer','crossfire'].includes(kind)||a.length<2||
            a.at(-1).kind!=='attack'||!a.slice(0,-1).every(k=>k.kind==='move'))continue
          const point=make('contact',{gain:t.gain,value:t.value,target:t.target,actors:t.actors},{[kind]:a})
          offer(point,kind,Math.tanh((t.gain+.3*t.value)/25)*.25)
        }
      }
      const p=push(M,view)
      if(p){
        const trio=p.orders.map(t=>t.action)
        estimate(make('advance',p,{duo:trio.slice(0,2),trio}))
      }
    }
    if(action.kind==='recruit'&&!purchases.has(round)){
      const h=hero(M,s,action),f=formation(M,view,action)
      if(h||f){
        const options={},features={}
        if(h){options.hero=[h.action];features.hero=h.features}
        if(f){options.formation=[f.action];features.formation=f.features}
        estimate(make('purchase',features,options))
        purchases.add(round)
      }
    }
    if(action.kind==='move'){
      const [k,r,attack]=base.trace[offset+1]??[]
      if(k!==seat||r!==round||attack.kind!=='attack'||attack.id!==action.id)return
      const [best]=lanes(M,view,action,attack)
      if(best)offer(make('contact',best,{lane:[best.after.move,attack]}),'lane',Math.tanh(best.gain/12)*.25)
    }
  },['turn','recruit','move'])
  const losses=setbacks(frames,base.result.hp[seat]===0)
  const prefer=step%2===1?'tactic':'policy'
  for(const t of choices){
    t.urgency=urgency(losses,t.point.round,t.point.kind==='purchase'?2:0)
    t.family=group(t.arm)
    t.priority=t.score+.6*t.urgency
  }
  choices.sort((a,b)=>Number(b.family===prefer)-Number(a.family===prefer)||b.priority-a.priority)
  if(!choices.length)return null
  const {point,arm}=choices[0]
  return {point,arm,losses,queue:choices.map(({point,...t})=>({...t,round:point.round,offset:point.offset}))}
}
