// The quote for a level-4 sanctum is gated by a level-3 capital.
// Preserve the previous two launch policies to isolate that dependency.
import {run} from './mistvale-evolution-inlet-retry.mjs'
import {drive as saved} from './mistvale-evolution-inlet-retry-horn.mjs'

export const previous='c4981465596665bef7937490d94d6822abaf6a37ffd97dda8e2295b22fd227bc'
export function menu(history,paid){
  const old=k=>paid.find(t=>t.key===previous&&t.q.mode===k)
  const adjust=k=>({...old(k).q,mode:'gate-'+k,prior:old(k).link})
  const reserve=old('reserve')
  const fire=Math.min(6,Math.max(4,(reserve.report.hit??7)-1))
  const mobile=paid.find(t=>t.q.mode==='rider')
  const hero=mobile.report.kills?'lark':'kiri'
  return [adjust('reserve'),adjust('double'),
    {mode:'gate-rider',start:3,fire,kind:'rider',hero,budget:1,after:'wings'},
    {mode:'gate-near',start:3,fire:Math.max(4,fire-1),kind:'team',budget:1,after:'counter'}]
}
export function withPrerequisites(M){
  const old=M.v11Orders
  const build=(s,type,n,...rest)=>{
    if(type==='capital'){
      const recipe=M.economy.recipes.skyhorn
      n=Math.max(n,M.buildingGate(s,recipe.need,recipe.level).capital)
    }
    return old.build(s,type,n,...rest)
  }
  return Object.create(M,{v11Orders:{value:{...old,build}}})
}
export function drive(M,ctx,base,record,risk,q){
  return saved(withPrerequisites(M),ctx,base,record,risk,q)
}
await run({url:new URL(import.meta.url),main:import.meta.main,stage:'capital',menu,drive,previous,stop:true})
