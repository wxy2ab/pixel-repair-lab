// Offline only. Quantities in this report never enter the UI or save.
import {parseArgs} from 'node:util'
import {lesson,M} from './mistvale-strategy-runtime.mjs'
await import('../games/mistvale/strategy-calibration.js')
await import('../games/mistvale/strategy-weights.js')
const {positionals,values}=parseArgs({allowPositionals:true,options:{
  all:{type:'boolean'},json:{type:'boolean'},samples:{type:'string',default:'2'},
  depth:{type:'string',default:'4'},replies:{type:'string',default:'2'}}})
const seed=Number(positionals[0]??331010000),index=seed-331000000
if(!Number.isInteger(index)||index<0||index>40000000)throw Error('Expected expedition seed 331000000–371000000')
const {s}=lesson(index)
const before=M.strategyParts(s)
const balance=M.strategyBalance(before)
const plans=values.all?M.strategyChoices(s):M.strategyShortlist(s,6)
const {ranked,stats}=M.strategySearch(s,{plans,depth:+values.depth,replies:+values.replies,samples:+values.samples})
const labels=['units','position','objective','economy','supplies']
const digits=n=>Math.round(n*1000)/1000
const choices=ranked.map(({plan,line,score,values:rolls})=>{
  const copy=M.strategyFork(s,0x9e3779b9)
  if(!M.act(copy,plan.action))throw Error('Invalid order')
  const after=copy.phase==='playing'?M.strategyParts(copy):null
  const delta=after?.map((v,i)=>digits((v-before[i])*M.strategyWeights.conversion[i]))
  return {...plan,immediate:digits(M.strategyDelta(s,plan.action,16)),
    change:delta?Object.fromEntries(labels.map((k,i)=>[k,delta[i]])):copy.phase,
    search:digits(score),samples:rolls.map(digits),line}
})
const result={seed,round:s.round,mode:s.config.mode,config:s.config,depth:+values.depth,
  balance,stats,distilled:M.strategyDecision(s),choices}
if(values.json)console.log(JSON.stringify(result,null,2))
else{
  console.log('Expedition',seed,s.config.mode,'round',s.round,'balance',balance)
  console.log('Search work',stats,'model proposal',result.distilled)
  console.log('Delta is the mean normalized change over 16 rolls. Components show the first roll in force units.')
  console.table(choices.map(({name,action,immediate,search,change,line})=>({
    order:[name,action.op??action.kind,action.type??action.item??action.id].filter(Boolean).join(' / '),
    immediate,search,...(typeof change==='object'?change:{result:change}),plan:line.join(' / ')})))
}
