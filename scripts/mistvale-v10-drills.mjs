// Full-fog four-way curriculum, using the regular hard expedition generator.
// The archived Sky panel predates this curriculum and overrides the faction
// and the action budget of a few V9 drills, as in inspect-mistvale-v9-wing.
import {M} from './mistvale-v4-runtime.mjs'
import {wide9} from './mistvale-v9-drills.mjs'
import {mix} from './mistvale-budget-drills.mjs'
export function wide10(index){
  if(!Number.isSafeInteger(index)||index<0||index>=16000)throw Error('Invalid V10 index')
  let config
  if(index<12000){
    const old=wide9(index)
    const trade=index>=8340&&index<=8361
    if(!trade&&(index<8300||index>8311))return old
    const {w,h,limit,...cfg}=old.meta
    config={...cfg,race:5,sides:4,townLimits:trade?{actions:2,trade:2}:{actions:2+Math.floor(index/4)%2,trade:1},
      fog:index%4?'all':'off'}
  }else{
    const seed=731000000+index,i=index%1000,g=Math.floor(i/72),j=i%72,k=Math.floor(j/12)
    const draw=(x,n)=>mix(seed^Math.imul(0x9e3779b9,x))%n
    const u=Math.floor(j/2)%6
    const mode=(Math.floor(u/3)+g)%2?'war':'city'
    const race=(Math.floor(j/2)+k*5+(j%2)*3+g)%6
    config={seed,length:1,size:3+i%2,sides:4,race,mode,difficulty:2,fog:'all',
      neutral:'off',frontier:'off',victory:(Math.floor((u+2*k)/3)+j+g)%2?'eliminate':'leaders',
      buildings:4+draw(1,3),richness:1+draw(2,3)}
    if(mode==='city')config.project=['trade','beacon','either','off'][draw(3,4)]
    if(j>=36)config.townLimits={actions:2+((j+k+g+Number(u%3===0))%2),trade:1+(Math.floor(j/2)+g)%2}
    // Additional development-only capped Sky matches.
    if(index>=14000&&index<14500){
      config.race=5
      config.townLimits={actions:2,trade:1+Math.floor(i/2)%2}
    }
    // Additional low-mobility and coastal openings. Equal numbers for
    // both trade quotas, both victory rules, all three income settings.
    if(index>=14500&&index<14548){
      const a=(index-14500)%24
      config.race=index<14524?4:3
      config.size=index<14524?3:4
      config.richness=1+Math.floor(a/8)
      config.mode=a%2?'city':'war'
      config.victory=a%4<2?'leaders':'eliminate'
      config.townLimits={actions:2,trade:1+Math.floor(a/4)%2}
      if(config.mode==='city')config.project=['trade','beacon','either','off'][draw(4,4)]
      else delete config.project
    }
  }
  const s=M.createExpedition(config),m=M.mapOf(s)
  return {s,meta:{...config,w:m.w,h:m.h,limit:m.limit}}
}
