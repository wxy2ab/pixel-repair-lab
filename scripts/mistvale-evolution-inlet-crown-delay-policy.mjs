// A single optional diversion after the incumbent has explored and bought.
// A proposal is observed before issue, never after applying its outcome.
import {select} from './mistvale-evolution-inlet-shoal-pilot.mjs'
import {choose} from './mistvale-evolution-inlet-ford-strike-policy.mjs'
import {scan} from './mistvale-evolution-inlet-crown-threat.mjs'

export const arms=['direct','brace']
export const windowOpen=r=>r>=6&&r<=20
export const boundary=a=>a?.kind==='attack'||a?.kind==='end'
const active=u=>u.hp>0&&!u.z&&!u.transport&&!u.guard
export function inspect(M,v,a,arm){
  if(!arms.includes(arm)||!windowOpen(v.round)||!boundary(a))throw Error('Expected a decision boundary')
  const s=M.v4Visible(v)
  const visible=t=>active(t)&&(!s.fog||M.explored(s,t))
  const leaders=s.units.filter(t=>t.side&&t.type==='leader'&&visible(t))
  const verdict={arm,round:v.round,proposal:a,visible:leaders.length,choice:null}
  const stop=reason=>({...verdict,reason})
  if(!s.units.some(t=>!t.side&&t.type==='leader'&&visible(t)))return stop('orphan')
  if(a.kind==='attack'&&leaders.some(t=>t.id===a.target))return stop('lord')
  if(a.kind==='attack'&&!s.units.some(t=>t.side&&visible(t)&&t.id===a.target))return stop('unavailable')
  const p=arm==='direct'?select(M,v,'direct'):choose(M,v)
  if(!p)return stop('abstain')
  if(leaders.some(t=>t.id===p.target))return stop('leaveLordToBase')
  if(leaders.length){
    const fire=scan(M,v)
    if(fire.some(t=>t.shots.some(q=>q.id===p.id)||t.prob>=.20||arm==='brace'&&t.damage>0))
      return stop('reserveFire')
  }
  if(a.kind==='attack'&&arm==='brace'){
    const base=M.v1311Exchange(s,a)
    if(!base||p.score<=base.score+2)return stop('keepProposal')
  }
  return {...verdict,choice:p,reason:'redirect'}
}

export function controller(arm){
  return (M,ctx,base,record)=>{
    let used=false
    return v=>{
      if(used||!windowOpen(v.round))return base(v)
      let turn=base(v),reviewed=false,pending=null
      return {next(s){
        function issue(action){
          ctx.notify({stage:'delayed',round:s.round,action})
          return action
        }
        if(pending){
          const {id,target,attack}=pending
          pending=null
          const action={kind:'attack',id,target,attack}
          const f=M.v1311Exchange(M.v4Visible(s),action)
          if(f&&f.dealt>f.taken&&f.loss<=(arm==='brace'?.045:.15))return issue(action)
        }
        // Never continue a turn with an abandoned queued command.
        turn??=base(s)
        const proposal=turn.next(s)
        if(reviewed||!boundary(proposal))return proposal
        reviewed=true
        const mark=inspect(M,s,proposal,arm)
        if(!mark.choice)return proposal
        record(mark)
        used=true;pending=mark.choice;turn=null
        const {id,x,y}=pending
        return issue({kind:'move',id,x,y,z:0})
      }}
    }
  }
}
