// Short, alternating movement search up to first contact. Only root orders
// are for execution. Future positions are hypotheses on the public board.
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'
import {landings,place,begin} from './mistvale-evolution-contact-field.mjs'

const at=(s,id)=>s.units.find(u=>u.id===id)
const pos=p=>({x:p.x,y:p.y,z:p.z??0})
const same=(a,b)=>a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)
const move=(id,p)=>p.hold?null:{kind:'move',id,...pos(p)}
const front=(M,u)=>['armor','line'].includes(M.formation(u))
function reach(M,u){
  let r=M.stats(u).reach
  for(const k of M.abilities(u)){
    const v=M.skills[k]
    if(v.kind==='attack'&&v.spCost<=M.skillPoints(u))r=Math.max(r,v.reach)
  }
  return r
}

// This shortlist is heuristic. Alpha-beta below is exact only inside it.
// Keep the original command even if the geometric prior dislikes it.
function rank(M,s,u,cells,v,mate){
  const map=M.mapOf(s),d=M.distance,r=reach(M,u),guard=front(M,u)
  const gap=d(u,v),other=reach(M,v)
  const rows=[]
  for(const p of cells){
    if(p.special)continue
    const delta=d(p,v),z=p.z??0
    const terrain=(map.layers?.[z]??map).tiles[p.y][p.x]
    const ground=u.transport?0:M.groundPower(u,terrain)
    const cover=mate&&d(mate,p)===1
    const step=Math.abs(delta-r)
    const team=!mate?0:cover?(guard&&delta<d(mate,v)?2:1):-.15*Math.min(6,d(p,mate))
    const score=-step+.065*ground+team+(delta<=r?2:0)-(delta<=other&&!guard?1.5:0)
    rows.push({p,score,ground,delta,advance:gap-delta})
  }
  return rows.sort((a,b)=>b.score-a.score||a.p.cost-b.p.cost)
}
function diverse(rows,width,dist){
  const picked=[]
  const add=t=>{if(t&&picked.length<width&&!picked.includes(t))picked.push(t)}
  add(rows[0])
  add(rows.find(t=>picked.every(q=>dist(q.p,t.p)>=2)))
  for(const t of rows)add(t)
  return picked
}

export function focus(M,s,original){
  if(s.phase!=='playing'||s.side!==0||original?.kind!=='move')return null
  const u=at(s,original.id),d=M.distance
  if(!u||u.side||u.acted||!u.mp||u.guard||u.hp<=0)return null
  const foes=s.units.filter(v=>v.side&&!v.guard&&v.hp>0&&Number.isFinite(d(u,v))&&(!s.fog||M.explored(s,v)))
  const mark=v=>d(u,v)+d(original,v)-(v.type==='leader'?2:0)
  const v=foes.sort((a,b)=>mark(a)-mark(b))[0]
  if(!v)return null
  const allies=s.units.filter(t=>!t.side&&t.hp>0&&!t.guard&&t.id!==u.id&&t.type!=='leader'&&
    d(t,u)<=M.stats(t).mp+3&&(!s.fog||M.explored(s,t)))
  const cost=t=>d(t,u)+.35*d(t,v)+(front(M,t)===front(M,u)?2:0)+(t.acted||!t.mp?3:0)
  const [partner,...others]=allies.sort((a,b)=>cost(a)-cost(b))
  const second=others.find(t=>M.formation(t)!==M.formation(partner))??others[0]
  return {id:u.id,enemy:v.id,partner:partner?.id??null,alternate:second?.id??null,
    gap:d(u,v),reach:reach(M,u)}
}

export function contactSearch(M,live,original,{depth=3,roots=6,width=2,prune=true}={}){
  if(!Number.isInteger(depth)||depth<1||depth>5||!Number.isInteger(roots)||roots<2||roots>24||
    !Number.isInteger(width)||width<1||width>4)throw Error('Invalid contact search limits')
  const s=M.v4Visible(live),f=focus(M,s,original)
  if(!f)return null
  const {id,enemy}=f,d=M.distance,u=at(s,id),foe=at(s,enemy),buddy=at(s,f.partner)
  let partner=f.partner
  const cells=landings(M,s,id,{root:true}),base=cells.find(p=>same(p,original))
  if(!base||base.special||base.hold)return null
  const menu=rank(M,s,u,cells,foe,buddy)
  const candidates=diverse(menu.filter(t=>t.p!==base&&!t.p.hold),roots-1,d)
  if(!candidates.length)return null
  candidates.unshift(menu.find(t=>t.p===base))
  const stats={legal:cells.length-1,special:cells.filter(t=>t.special).length,
    roots:candidates.length,nodes:0,leaves:0,matrices:0,cuts:0,skipped:0}
  const cache=new Map()
  // Stop on the first attainable exchange involving the advancing pair.
  // Other units stay in the board for auras, screens, focus fire and risk.
  function finish(state,n,forced){
    const a=at(state,id),b=at(state,enemy),t=at(state,partner)
    const pair=[a,...(t?[t]:[])]
    const active=state.side===0
    if(!forced&&!pair.some(p=>state.units.some(q=>q.side&&q.hp>0&&
        (active?!p.acted&&d(p,q)<=reach(M,p):q.id===enemy&&d(p,q)<=reach(M,q)))))return null
    const key=[n,state.side,partner,...[...pair,b].flatMap(p=>[p.x,p.y])].join('/')
    if(cache.has(key))return cache.get(key)
    stats.matrices++
    const board=matrix(M,state)
    const local=board.pairs.filter(p=>p.a===id||p.a===partner)
    const contact=local.some(p=>active?p.forward.legal:p.b===enemy&&p.reverse.potential)
    if(!forced&&!contact)return null
    // On the reply, a future friendly strike is only potential. Keep it
    // separate from the enemy's currently available strike. A unit cannot
    // collect credit for the same attack against several different foes.
    const pairs=local.map(p=>({...p,forward:active?p.forward:{...p.forward,legal:p.forward.potential}}))
    const {features}=evaluateMatrix({...board,pairs})
    const ground=board.own.filter(o=>o.id===id||o.id===partner).reduce((sum,o)=>sum+o.ground,0)
    const distance=d(a,b),support=t?d(a,t):null
    const progress=Math.min(15,f.gap-d(a,foe))
    const shape=.45*progress+.055*ground+(t?1.3*(support===1)-.45*Math.min(5,support-1):0)
    const exchange=(active?1:.45)*features.offense-(active?.55:1)*features.danger
    const value=.92**(n-1)*(shape+exchange)
    if(!Number.isFinite(value))throw Error('Invalid contact score')
    const result={value,n,side:state.side,contact,partner,at:pos(a),target:pos(b),ally:t?pos(t):null,
      distance,support,ground,progress,...features,line:[]}
    cache.set(key,result)
    return result
  }
  function trail(best,entry){
    return {...best,line:[entry,...best.line]}
  }
  // The partner follows a formation policy at every friendly ply. Its
  // order is a prediction, not a second action forced on the real game.
  function joint(state,p,n,alpha,beta){
    let next=place(state,id,p)
    const a=at(next,id),v=at(next,enemy),h=at(next,partner)
    let q
    if(h&&!h.acted&&h.mp){
      q=rank(M,next,h,landings(M,next,partner),v,a)[0]?.p
      if(q)next=place(next,partner,q)
    }
    const leaf=finish(next,n,false)
    const result=leaf??branch(begin(M,next,v.side,next.round),n,alpha,beta)
    return trail(result,{round:state.round,side:0,unit:pos(a),ally:h?pos(at(next,partner)):null})
  }
  function branch(state,n,alpha,beta){
    stats.nodes++
    const max=state.side===0,actor=max?id:enemy
    const a=at(state,actor),b=at(state,max?enemy:id),t=at(state,partner)
    const goal=!max&&t&&d(a,t)<d(a,b)?t:b
    const rows=rank(M,state,a,landings(M,state,actor),goal,max?t:null)
    const options=diverse(rows,width,d)
    // Include waiting as a reply: a cautious opponent can deny contact.
    if(!max&&width>1&&!options.some(t=>t.p.hold))options[width-1]=rows.find(t=>t.p.hold)
    let best=null
    for(const [k,{p}] of options.entries()){
      let result
      if(max)result=joint(state,p,n,alpha,beta)
      else{
        const next=place(state,enemy,p)
        const leaf=finish(next,n,n===depth)
        const child=leaf??branch(begin(M,next,0,state.round+1),n+1,alpha,beta)
        result=trail(child,{round:state.round,side:a.side,unit:pos(p)})
      }
      if(!best||(max?result.value>best.value:result.value<best.value))best=result
      if(max)alpha=Math.max(alpha,best.value)
      else beta=Math.min(beta,best.value)
      if(prune&&alpha>=beta&&k+1<options.length){
        stats.cuts++
        stats.skipped+=options.length-k-1
        break
      }
    }
    return best
  }
  // Search each retained root with a fresh window for exact runner-up
  // scores, so the offline optimizer can revisit a different first step.
  const ranks=candidates.map(({p,score},i)=>{
    const options=f.alternate==null?[f.partner]:[f.partner,f.alternate]
    const team=options.map(id=>{
      partner=id
      return joint(s,p,1,-Infinity,Infinity)
    }).sort((a,b)=>b.value-a.value)
    return {original:i===0,action:move(id,p),cost:p.cost,prior:score,...team[0],
      teams:team.map(({partner,value,n,contact})=>({partner,value,n,contact}))}
  }).sort((a,b)=>b.value-a.value)
  stats.leaves=cache.size
  return {depth,width,focus:f,stats,ranks}
}
