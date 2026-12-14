// Examine a saved lesson, or run the public policy against a named opponent
// with the real engine. Teacher scores never enter the policy.
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {shards,unpack} from './mistvale-front-data.mjs'
import {searchFront} from './mistvale-front-search.mjs'
import {readReturns} from './rollout-mistvale-front.mjs'
await import('../games/mistvale/front-weights.js')
await import('../games/mistvale/front-ai.js')
const M=globalThis.MV
const {values,positionals}=parseArgs({allowPositionals:true,options:{
  sample:{type:'boolean'},enemy:{type:'string',default:'line'},all:{type:'boolean'}}})
const seed=Number(positionals[0]??(values.sample?112000000:16))
if(positionals.length>1||!Number.isInteger(seed)||seed<0||seed>4294967295||!M.frontStyles.includes(values.enemy))
  throw Error('Expected a uint32 seed and --enemy line|spear|screen|wings|rally')
if(values.sample&&(values.all||process.argv.some(x=>x==='--enemy'||x.startsWith('--enemy='))))
  throw Error('Use --sample for a saved board or --all --enemy STYLE for a full game')
const lesson=M.makeFront(seed)
let s=lesson.s,returns,example
if(values.sample){
  const part=shards.find(j=>j.start<=seed&&seed<j.start+j.size)
  if(!part)throw Error('No archived sample for '+seed)
  const {bytes,rows}=unpack(part)
  example=rows[seed-part.start]
  for(const actions of example.path)for(const action of actions)
    if(!M.act(s,action))throw Error('Invalid saved action')
  if(!isDeepStrictEqual(JSON.parse(JSON.stringify(s)),example.s))throw Error('State mismatch')
  if(part.split==='train')returns=readReturns(part,bytes)[seed-part.start]
}
console.log(seed,lesson.meta,lesson.map.tiles.join('\n').replace(/^/,'\n'))
function show(){
  const plan=M.frontPlan(s)
  const {ranked}=searchFront(M,s)
  const data=M.frontStyles.map((style,i)=>{
    const r=ranked.find(item=>item.style===style)
    if(example&&r.score!==example.alternatives[i].score)throw Error('Teacher mismatch')
    return {style,model:plan.scores[style],search:r.score,path:r.line.join(' / '),
      ...(returns?{result:returns.games[i][0]?'won':'lost'}:{})}
  })
  console.log('Round',s.round,plan.style,plan.reason.zh)
  if(returns)console.log('Stored continuations, blue',returns.follow,'red',returns.rival)
  console.table(data)
  return plan.style
}
if(!values.all)show()
else{
  for(let n=0;s.phase==='playing';n++){
    if(n>30)throw Error('Turn limit exceeded')
    const style=show(),round=s.round
    for(let k=0;s.phase==='playing'&&s.round===round;k++){
      if(k>120||!M.act(s,M.frontAction(s,s.side?values.enemy:style)))throw Error('Invalid action')
    }
  }
  console.log('Result',s.phase,s.reason,s.round)
}
