// The full expedition generator and the normal hard opponent. Different
// seed blocks share a balanced design, not terrain, armies or histories.
import {M} from './mistvale-v4-runtime.mjs'
import {mix} from './mistvale-budget-drills.mjs'
export function wide(index){
  if(!Number.isSafeInteger(index)||index<0||index>=10000)throw Error('Invalid wide index')
  const seed=581000000+index,i=index%1000,block=Math.floor(i/12)
  const draw=(k,n)=>mix(seed^Math.imul(k,0x9e3779b9))%n
  const mode=(Math.floor(i/2)+block)%2?'city':'war'
  const config={seed,length:1,size:3+i%2,sides:2+(i+block)%3,difficulty:2,
    race:(i+block*5+Math.floor(i/6))%6,mode,
    victory:(Math.floor(i/4)+block)%2?'eliminate':'leaders',
    buildings:4+draw(1,3),richness:1+draw(2,3),
    neutral:'off',frontier:'off',fog:['off','partial','off','all'][(Math.floor(i/3)+block)%4]}
  if(mode==='city')config.project=['trade','beacon','either','off'][(Math.floor(i/3)+block*3)%4]
  if(draw(3,4)===0)config.townLimits={actions:2+draw(4,2),trade:1+draw(5,2)}
  const s=M.createExpedition(config),m=M.mapOf(s)
  const meta={...config,w:m.w,h:m.h,limit:m.limit}
  return {s,meta}
}
