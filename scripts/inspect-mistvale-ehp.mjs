// Offline comparison only. Never display strategic units during play.
import {parseArgs} from 'node:util'
import {M,lesson} from './mistvale-ehp-runtime.mjs'
for(const n of ['ehp-weights','ehp-model','ehp-network','ehp-six'])await import('../games/mistvale/'+n+'.js')
const {positionals,values}=parseArgs({allowPositionals:true,options:{
  detail:{type:'boolean'},json:{type:'boolean'},action:{type:'string'},samples:{type:'string',default:'2'},
  depth:{type:'string',default:'2'},width:{type:'string',default:'6'}}})
const seed=Number(positionals[0]??331110000),index=seed-331000000
if(!Number.isInteger(index)||index<0||index>40000000)throw Error('Expected expedition seed 331000000–371000000')
const {s}=lesson(index)
const search=(values.detail?M.ehpSearch:M.ehpSixSearch)(s,{depth:+values.depth,width:+values.width,samples:+values.samples})
const action=values.action?JSON.parse(values.action):search.ranked[0].plan.action
const result=(values.detail?M.ehpProject:M.ehpAction)(s,action,16)
if(!result)throw Error('Illegal order for this position')
const rows=search.ranked.map(({plan,score,line})=>({plan,score,line}))
const data={seed,round:s.round,mode:s.config.mode,action,result,search:rows,stats:search.stats}
const rounded=(_,x)=>typeof x==='number'?Math.round(x*10000)/10000:x
if(values.json)console.log(JSON.stringify(data,rounded,2))
else{
  console.log('Seed',seed,'round',s.round,'action',action)
  if(!values.detail)console.table(['before','after','delta'].flatMap(when=>result[when].map((team,side)=>
    JSON.parse(JSON.stringify({when,side,...team},rounded)))))
  else console.table(['before','after'].flatMap(when=>result[when].map((t,side)=>{
    const {hp,threat,incoming,retaliation,healing,forecast,next,reserve}=t
    return JSON.parse(JSON.stringify({when,side,hp,threat,incoming,retaliation,healing,forecast,next,reserve},rounded))
  })))
  console.log('Value change',result.change,'winning outcomes',result.winProbability)
  console.table(rows.map(({plan,score,line})=>({action:JSON.stringify(plan.action),score,path:line.join(' / ')})))
}
