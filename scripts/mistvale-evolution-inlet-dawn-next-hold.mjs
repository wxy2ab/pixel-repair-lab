import {search,hunt} from './mistvale-evolution-inlet-dawn-next-pass.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

const previous='ee84138673e2a2fe7a09093fa4054ce5c7a6587242948635bd01db6675225718'
const menu=[
  {name:'bank'},
  {name:'school',school:true},
  {name:'forge',forge:true},
  {name:'pincer',focus:true},
  {name:'break',focus:true,school:true},
  {name:'finish',direct:true,school:true},
  {name:'finish-gear',direct:true,forge:true},
  {name:'finish-pair',direct:true,focus:true}
].map(t=>({...t,start:4,go:6,raider:'bow',gate:.35}))

// Hold cash for a complete sixth-turn attack. In the focused branch, skip
// spending on the other opponent until the strike package is exhausted.
function hold(M,ctx,original,q){
  const P=masked(visible(M))
  const reserve=live=>{
    if(live.round!==5&&!(q.focus&&live.round===6))return original(live)
    let n=0
    return {next(v=live){
      const s=P.v4Visible(v)
      if(n++<45&&live.round===5){
        const {craft,build}=P.v11Orders
        const action=q.school&&build(s,'academy',2)||q.forge&&build(s,'forge',2)||
          !s.bag.skyhorn&&craft(s,'skyhorn')
        if(action){
          ctx.notify({stage:'dawn',action,round:v.round,role:'reserve'})
          return action
        }
      }
      return {kind:'end'}
    }}
  }
  return hunt(M,ctx,reserve,q)
}
if(import.meta.main)search('mistvale-evolution-inlet-dawn-next-hold.mjs',menu,hold,previous)
