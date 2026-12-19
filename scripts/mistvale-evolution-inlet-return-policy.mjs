// Each quote is checked again after an actual trade or move. The reference
// controller owns the rest of the turn and all subsequent turns after exit.
import {priority,routes} from './mistvale-evolution-tideline-growth.mjs'
import {value} from './mistvale-evolution-tideline-draft.mjs'
import {clear} from './mistvale-evolution-tideline-gate.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'

const wall=(M,u)=>['armor','line'].includes(M.formation(u))
export function condition({round,direct,waves,lines,liquid,team,market,near,weak}){
  if(round<4)return 'invest'
  if(direct||weak)return 'defend'
  if(waves>1||lines>=2)return 'guard'
  if(market&&round>=5&&liquid>=80&&team>=7)return 'convert'
  if(near<=3&&round>=5)return 'guard'
  return round>=7?'handoff':'invest'
}
export function assess(M,b){
  const {s,friends,foes,lord,direct}=b
  const arrive=foes.map(({u,r})=>({side:u.side,n:Math.ceil((M.distance(lord,u)-r.reach)/Math.max(1,r.mp))}))
  const lines=arrive.filter(t=>t.n<=3)
  const x={round:s.round,direct,waves:new Set(lines.map(t=>t.side)).size,lines:lines.length,
    liquid:M.v11Orders.funds(s),team:friends.length,near:Math.min(60,...arrive.map(t=>t.n)),
    market:!!M.economy.has(s,0,'market'),weak:lord.hp<.7*M.stats(lord).hp}
  return {...x,mode:condition(x)}
}
function recruit(M,b,v,mode,freed){
  const {s,lord,friends,foes}=b,d=M.distance
  if(M.atCapacity?.(v)||friends.length>=15||b.direct)return
  const nearby=friends.filter(u=>d(lord,u)<=4)
  const need=nearby.filter(u=>wall(M,u)).length<2
  const keep=mode==='guard'?5:9
  const choices=[]
  for(const type of M.recruitTypes(s)){
    const u=M.twilightUnit(s,{side:0,type}),r=M.stats(u),shield=wall(M,u)
    if(!shield&&r.reach<2)continue
    if(r.cost+keep>s.gold[0]&&M.townBlocked(s,'trade'))continue
    const rank=value(r,r.cost,shield,need)*(need&&shield?1.85:!need&&r.reach>=3?1.5:1)
    choices.push({type,cost:r.cost,rank,shield})
  }
  const cells=M.recruitCells(v).filter(p=>!p.z&&(!s.fog||M.explored(s,p)))
  if(!cells.length){
    if(!freed&&choices.some(t=>t.cost+keep<=s.gold[0]))return clear(M,v)
    return
  }
  const target=foes.map(t=>t.u).sort((a,b)=>d(lord,a)-d(lord,b))[0]??M.v7Context(s).ranked.find(t=>t.goal)?.goal
  for(const {type,cost,shield} of choices.sort((a,b)=>b.rank-a.rank)){
    const score=p=>(target?-d(p,target)*(shield?1:-.25):0)+
      nearby.filter(t=>d(t,p)===1&&wall(M,t)!==shield).length*1.5
    const cell=cells.slice().sort((a,b)=>score(b)-score(a))[0]
    const a=M.v11Orders.pay(s,{kind:'recruit',type,...cell},{gold:cost},keep)
    if(a)return a
  }
}
// Promote a market by default. In the quarry line the only early leverage
// allowed is a real surplus sale when ordinary market funding stalls.
export function liquidate(M,b){
  const action=priority(M,b,routes.caravan)
  if(action)return action
  const sale=priority(M,b,routes.foundry)
  return sale?.op==='sell'?sale:undefined
}
export function returnToField(M,ctx,base,record){
  let exit=false
  return live=>{
    if(exit||!M.townLimits(live).actions)return base(live)
    const b=situation(M,live)
    if(!b)return base(live)
    const x=assess(M,b),{round,mode}=x
    record({stage:'return',...x})
    exit=mode!=='invest'
    if(mode==='handoff'||mode==='defend')return base(live)
    let turn,freed=false,n=0,bought=false
    return {next(v=live){
      if(!turn&&!bought&&n++<6){
        const state=situation(M,v)
        const a=state&&(exit?recruit(M,state,v,mode,freed):liquidate(M,state))
        if(a){
          if(a.kind==='recruit')bought=true
          if(a.kind==='move')freed=true
          ctx.notify({stage:'return',mode,round,action:a})
          return a
        }
      }
      turn??=base(v)
      return turn.next(v)
    }}
  }
}
