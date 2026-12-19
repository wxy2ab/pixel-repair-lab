import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {restricted} from './mistvale-evolution-sequence-hard-menu.mjs'
const revision=version([import.meta.url,'mistvale-evolution-sequence-hard-menu.mjs','mistvale-evolution-sequence-hard-games.mjs'])
// Two separate windows on the same commander's state. Never re-create
// the driver midway through a game or reuse commands from the prefix.
export function pulse(M,ctx,model,task,log){
  const {spec:{waves},start}=task
  const spec={span:0},play=restricted(M,ctx,model,{...task,spec},log)
  return v=>{
    const dt=v.round-start,w=waves.find(t=>dt>=t[0]&&dt<t[0]+t[1])
    Object.assign(spec,{span:w?dt+1:0,radius:w?.[2],back:!!w?.[3],cover:!!w?.[4]})
    return play(v)
  }
}
export const plans={
  wave:[...[3,4,5,6].flatMap(dt=>[[dt,1,6],[dt,2,5]]).map(next=>['6-39',0,[0,2,5],next]),
    ...[3,4,5].map(dt=>['1-125',1,[0,3,5],[dt,2,7,true,true]])],
  curtain:['4-65','1-20','1-119','5-50','1-53','1-125','2-103','6-39'].flatMap(id=>
    [[id,-1,[0,2,5,true,true],[3,2,6,true,true]],[id,1,[0,1,5],[2,2,5,true,true]]])
}
export function run({group='wave',...opts}={}){
  return trials(pulse,plans[group].map(([id,offset,...waves],i)=>({id,offset,arm:group+'-'+i,spec:{waves}})),revision,opts)
}
if(import.meta.main)run(options())
