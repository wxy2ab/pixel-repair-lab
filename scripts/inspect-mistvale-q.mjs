// Inspect only the public observations, through the exact browser policy.
// Usage: node scripts/inspect-mistvale-q.mjs 72000 --full --round 3 --json
import {parseArgs} from 'node:util'
import {M,qMap,step,full,round} from './mistvale-q-runtime.mjs'
await import('../games/mistvale/q-policy.js')
await import(full?'../games/mistvale/q-full-weights.js':'../games/mistvale/q-weights.js')
const {values,positionals}=parseArgs({options:{
  full:{type:'boolean'},json:{type:'boolean'},round:{type:'string',default:'1'}
},allowPositionals:true})
const index=Number(positionals[0]??(full?72000:70000)),turn=Number(values.round)
if(positionals.length>1||!Number.isInteger(turn)||turn<1)throw Error('Specify one map index and a positive round')
const s=qMap(index),model=full?M.qFullModel:M.qModel
while(s.phase==='playing'&&s.round<turn)step(s,M.qDecision(s,model).plan,index)
if(s.phase!=='playing')throw Error('Game finished on round '+s.round+' ('+s.reason+')')
const o=M.qObserve(s,full),choice=M.qBest(o,model)
const ranked=choice.values.flatMap((q,i)=>q===null?[]:[{
  id:i,name:o.plans[i].name,style:o.plans[i].style,q:round(q),opening:o.plans[i].action??null
}]).sort((a,b)=>choice.values[b.id]-choice.values[a.id])
const result={index,seed:s.config.seed,mode:s.config.mode,full,turn,features:o.x.length,
  potential:o.phi,mask:o.mask,choice:choice.plan.name,ranked}
if(values.json)console.log(JSON.stringify(result,null,2))
else {
  console.log('Map',index,'round',turn,'mode',s.config.mode,'policy',full?'full':'formation')
  for(const r of ranked)console.log(r.id===choice.index?'*':' ',r.name.padEnd(9),r.q.toFixed(5),
    r.opening?JSON.stringify(r.opening):r.style)
}
