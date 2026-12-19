// Search over different attacks that can precede the same protection.
// Only the offline planner sees finished games. It emits a public trigger
// (round or number of attacks), never a sequence of archived commands.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'

export function value(t){
  const r=t.report
  const closest=Math.min(80,...r.own.filter(e=>!e.removed).map(e=>e.left))
  return 1000*r.kills+(80-closest)+Math.min(18,r.alive)*3-2*t.result.losses
}
export function seeds(options,avoid,n=4){
  const ranked=options.filter(t=>!t.duplicate&&t.link!==avoid&&t.report.early&&t.report.hit)
    .sort((a,b)=>value(b)-value(a))
  const seen=new Set(),picks=[]
  for(const t of ranked){
    const r=t.report
    const stamp=[r.hit,r.early,r.own[0].attacker,r.own[0].left,r.kills].join('/')
    if(seen.has(stamp))continue
    seen.add(stamp)
    picks.push(t)
  }
  return [...picks,...ranked.filter(t=>!picks.includes(t))].slice(0,n)
}
export function windows(t,trace){
  const {incoming,own}=t.report,seat=t.seat,stop=incoming[0].offset
  const turns=new Map()
  for(let n=0;n<stop;n++){
    const [k,r]=trace[n]
    if(k===seat&&!turns.has(r))turns.set(r,n)
  }
  const last=[...turns.keys()].at(-1)
  const shots=own.filter(e=>e.offset<stop)
  const target=shots.filter(t=>t.removed).at(-1)??shots[0]
  const out=[]
  function add(cut,q){
    if(cut===undefined||cut>=stop||out.some(t=>t.cut===cut))return
    out.push({cut,q,prefix:digest(trace.slice(0,cut))})
  }
  if(target&&trace[target.offset+1]?.[0]===seat){
    assert.equal(trace[target.offset][2].kind,'attack')
    add(target.offset+1,{shots:shots.indexOf(target)+1})
  }
  for(const at of [last-1,last-2,last,last-3])add(turns.get(at),{at,shots:0})
  return out
}
export function proposals(inputs){
  const unique=new Set(),list=[]
  for(const j of [0,1,2,3])for(const {old,windows} of inputs){
    const slot=windows[j]
    if(!slot||unique.has(slot.prefix))continue
    unique.add(slot.prefix)
    list.push({old,...slot,q:{...slot.q,mode:'escort'}})
  }
  return list.slice(0,8)
}
export function variations(attempts,menu){
  // Preserve a useful pre-contact route while changing the intervention.
  const rank=attempts.map((t,j)=>({j,t})).filter(x=>x.t.changed).sort((a,b)=>value(b.t)-value(a.t))
  if(!rank.length)return []
  const {j,t}=rank[0],choice=menu[j]
  const options=t.report.kills?['defile','recruit']:['counter','armor']
  return options.map(mode=>({...choice,q:{...choice.q,mode},basedOn:t.link}))
}
