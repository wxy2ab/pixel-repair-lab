// Reassess each observer's own turn, including long sieges after first
// contact. Only the previous public frame and resource cooldowns persist.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sense} from './mistvale-evolution-truce-frames.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {following} from './mistvale-evolution-pressure-hold.mjs'
import {opening} from './mistvale-evolution-detach-policy.mjs'
import {bank} from './mistvale-evolution-ledger-team.mjs'
import {gale,initial} from './mistvale-evolution-ledger-gale.mjs'

export function posture({p,state},lethal,attack,cooldown){
  if(lethal)return 'finish'
  const q=state.deployment
  const danger=p.direct>0||p.urgent||p.fronts>1&&p.pressure>=.55
  if(danger&&state.strong&&q&&
    (q.after.screens>q.before.screens||q.after.risk+3<=q.before.risk||
     q.after.evasion>=q.before.evasion+6))return 'guard'
  if(danger)return 'base'
  if(attack&&attack.canWind&&attack.army>=4&&p.round>=5&&p.hp>=.75&&
    attack.funds>=95&&attack.eta<=3.5&&(!cooldown.attack||p.round-cooldown.attack>=3)){
    if(attack.targets>=2&&attack.visible>=2&&attack.army>=9&&attack.far<=3.5)return 'split'
    return 'focus'
  }
  if(p.players>=3&&p.round>=4&&p.army>=6&&p.hp>=.9&&!p.firing&&p.direct===0&&
     p.eta>=2&&p.eta<=5&&p.gold<26&&(!cooldown.bank||p.round-cooldown.bank>=4))return 'bank'
  return 'base'
}
export function watch(M,ctx,intent,record){
  const P=masked(M),base=truce(M,ctx,intent,()=>'base'),cooldown={}
  let previous
  return live=>{
    const now=sense(P,live,previous)
    if(!now)return base(live)
    const {p,state}=now
    previous=state
    const s=P.v4Visible(live),lethal=opening(P,s)
    const attack=!lethal&&!p.town&&p.round>=5?initial(P,live):null
    const mode=s.eco?posture(now,lethal,attack,cooldown):'base'
    const note={p,mode,intent:state.teams.map(t=>[t.side,t.intent]),zones:state.zones,
      roles:state.roles.map(r=>[r.id,r.role,r.partner??null]),target:lethal?.target??null}
    record(note)
    const round=p.round
    if(mode==='guard'){
      const a=state.move
      if(M.moves(live,a.id,false).some(t=>!t.z&&t.x===a.x&&t.y===a.y)){
        note.hold={planning:0,released:[]}
        note.guard=state.deployment
        let posted=false,driver
        return {next(v=live){
          if(!posted){
            posted=true
            ctx.notify({round,stage:'watch',reason:'guard',action:a})
            return a
          }
          driver??=following(M,ctx,{round,id:a.id},v,note.hold)
          return driver.next(v)
        }}
      }
      note.mode='base'
    }
    if(mode==='focus'||mode==='split'){
      cooldown.attack=round
      return gale(M,ctx,intent,round,()=>mode,data=>{note.attack=data})(live)
    }
    if(mode==='bank'){
      cooldown.bank=round
      const driver=ctx.fallback(bank(live))
      return {next(v=live){return driver.next(bank(v))}}
    }
    return base(live)
  }
}
