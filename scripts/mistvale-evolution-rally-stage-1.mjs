import {reinforce,columns} from './mistvale-evolution-rally-policy.mjs'
export function proposals(t){
  if(t.role==='wounded'){
    const start=t.prefix.round+1,base={start,stop:start+4,heal:false,tide:0,potion:0,defense:0,
      stock:5,launch:start+5,axis:-2,gate:0}
    return [{},{heal:true},{tide:2},{potion:9},{heal:true,potion:8},
      {tide:2,heal:true,axis:1},{tide:2,gate:10,axis:0},{heal:true,gate:9,axis:2,stock:4}]
      .map(p=>({...base,...p}))
  }
  const start=t.prefix.round+1
  const base={start,stop:start+15,split:0,race:false,reverse:false,stock:5,launch:start+3,gate:12,axis:0,
    size:10,bows:7,keep:4,risk:.2,position:.15,routes:true}
  return [{},{gate:9,axis:-2},{gate:0,stock:6,axis:2},{gate:8,stock:6,axis:0},
    {split:2,gate:10,stock:6},{split:3,gate:10,stock:6,axis:2,race:true},
    {split:4,gate:8,stock:5,axis:-2},{split:3,gate:9,stock:5,axis:-3,reverse:true}]
    .map(p=>({...base,...p}))
}
export function driver(M,ctx,task,log){
  return task.role==='wounded'?reinforce(M,ctx,task.origin,task.spec,log):columns(M,ctx,task.origin,task.spec,log)
}
