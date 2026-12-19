// Public composite player. Stage one may change one target by round 21.
// The next stage becomes eligible on the following turn, or at round 22.
// Never use a suffix length, terminal result, combat seed or hidden stock.
import {intervene} from './mistvale-evolution-inlet-watchtower-driver.mjs'
import {decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {live,value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {inspect,follow} from './mistvale-evolution-inlet-ladder-volley.mjs'
export const modes=['handoff','focus']
export function primary(build,model){
  return (M,ctx,base,record)=>{
    let choice
    const match=(M,v,a)=>{
      if(v.round>21)return null
      const e=decide(M,v,a)
      if(!e)return null
      choice=live(model,v.config,e)
      return choice?e:null
    }
    return intervene(build,()=>choice,match)(M,ctx,base,record)
  }
}
export function vector(c,e,k){
  const x=e.options[0]
  const pair=[1,x.allyKill,x.kill,x.allyLoss,x.loss,x.swing/15,x.finish,
    x.saved/15,x.damage/15,x.ranged,x.counter,x.first,x.guard,x.hp/50,x.allyHP/50,
    +(x.role===x.other),+(['line','armor'].includes(x.role)),+(['line','armor'].includes(x.other)),
    +(['bow','spell'].includes(x.other)),e.targetHP/50,e.lord,+(c.victory==='leaders'),
    +(c.mode==='city'),+(c.sides===3),+(c.sides===4),+(c.fog!=='off'),e.round/40]
  return pair.concat(k==='focus'?[1,x.allyKill,x.finish,x.loss,x.guard]:[0,0,0,0,0])
    .map(n=>Math.max(-2,Math.min(2,n)))
}
export function pick(c,e,model){
  const x=e.options[0]
  const prior=Math.min(.04,.003*x.swing)
  const estimates=modes.map(k=>prior+value(model.team,vector(c,e,k)))
  const index=estimates[1]>estimates[0]?1:0
  return estimates[index]>=model.threshold?modes[index]:null
}
export function replace(e){
  const t=e.options[0]
  return {kind:'attack',id:t.id,target:e.prior.target,attack:t.attack}
}
export function team(build,model,forced=null){
  return (M,ctx,base,record)=>{
    let used=false,after=21,which=-1
    const pending=[],start=build(M,{...ctx,notify:e=>pending.push(e)},base,record)
    return live=>{
      let turn=start(live),repeat
      return {next(v=live){
        if(repeat){
          const a=follow(M,v,repeat)
          repeat=null
          if(a){
            ctx.notify({stage:'ladder-focus',round:v.round,action:a})
            return a
          }
        }
        turn??=base(v)
        const a=turn.next(v)
        if(pending.some(t=>t.stage==='watchtower'))after=Math.min(after,v.round)
        if(!used&&v.round>after&&a?.kind==='attack'){
          const e=inspect(M,v,a)
          if(e){
            which++
            if(!forced||which===forced.ordinal){
              // The live policy sees just this first opportunity. Declining
              // it is final, independent of any later discoveries.
              used=true
              const mode=forced?forced.k:pick(v.config,e,model)
              if(mode){
                if(!modes.includes(mode))throw Error('Unknown follow-up style')
                const action=replace(e)
                pending.length=0
                ctx.notify({stage:'ladder',action,mode,ordinal:which,round:v.round,event:e})
                if(mode==='focus')repeat=a
                turn=null
                return action
              }
            }
          }
        }
        for(const e of pending)ctx.notify(e)
        pending.length=0
        return a
      }}
    }
  }
}
export function player(build,model){
  return team(primary(build,model),model)
}
