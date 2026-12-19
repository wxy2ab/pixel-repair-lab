import {design,experiment} from './mistvale-evolution-beacon-hard-experiment.mjs'
export function setup(){
  const list=[]
  const add=(arm,start,n,heal,fast,lane=1,max=26)=>list.push({arm,blocks:[
    {start,span:12,n,heal,lane,max,fast,sweep:true}]})
  for(const r of [44,46,48,50]){
    add('care-'+r,r,0,38,false)
    add('stride-'+r,r,4,0,true)
    add('joint-'+r,r,5,42,true)
  }
  for(const r of [47,49,51])add('compact-'+r,r,3,0,false,0,20)
  return design('contact',import.meta.url,list)
}
export async function run(options={}){
  return experiment(setup(),{...options,prove:['joint-48']})
}
if(import.meta.main)await run({verify:process.argv.includes('--verify'),repeat:process.argv.includes('--repeat')})
