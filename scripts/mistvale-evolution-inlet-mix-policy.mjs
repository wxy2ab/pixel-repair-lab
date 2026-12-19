// Vary the valuation of the prospective pair independently from the
// partner's instructions once the first exchange is resolved.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {firstRound} from './mistvale-evolution-inlet-salvo-policy.mjs'
import {tactic} from './mistvale-evolution-inlet-closure-policy.mjs'
import {plan,follow,controller} from './mistvale-evolution-inlet-volley-policy.mjs'

export const hybrids={redirect:['relay','screen'],commit:['screen','relay']}
export function programme(label){
  if(label==='relay'||label==='screen')return controller(label)
  if(!Object.hasOwn(hybrids,label))throw Error('Unknown firing rule')
  const [assess,respond]=hybrids[label]
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    const pair=live=>{
      if(live.round<firstRound||!P.townLimits(live).actions)return base(live)
      let driver,opening,done=false
      return {next(v=live){
        if(!driver&&!done){
          const s=P.v4Visible(v),first=!opening
          if(first)opening=plan(P,s,assess)
          const a=first?opening?.action:follow(P,s,opening,respond)
          if(a){
            const why=first?'opening':a.target===opening.target?'finish':'redirect'
            const info={stage:'volley',round:v.round,why}
            record({...info,mode:label,...(first?opening:{action:a})})
            ctx.notify({...info,action:a})
            done=!first
            return a
          }
        }
        driver??=base(v)
        return driver.next(v)
      }}
    }
    return tactic(M,ctx,pair,'rush')
  }
}
