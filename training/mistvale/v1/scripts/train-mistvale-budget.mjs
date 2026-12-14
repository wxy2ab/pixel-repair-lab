// Paired counterfactual rollouts for a binary contextual bandit. All commands,
// including opponents and end-of-round income, go through the game engine.
// node scripts/train-mistvale-budget.mjs [episodes=2400] [workers=7] --write (or --verify)
import {drill} from './mistvale-budget-drills.mjs'
import {writeFileSync,readFileSync} from 'node:fs'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'

const files=['campaign','units','creatures','abilities','heroes','studies','hero-ai','items','gear-advisor','pack-gear',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories',
  'library','transport','domains','world','fog-chapters','fog','super-invest','super-budget']
for(const file of files)await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV,orders={style:'balanced',heroMode:'assist',focus:0,super:true}

function reward(s){
  if(s.phase==='won')return 1
  if(s.phase==='lost')return -1
  const own=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side&&!u.guard)
  const power=army=>army.reduce((n,u)=>n+u.hp*(u.type==='leader'?2:1)+M.stats(u).reach*3,0)
  const production=Object.values(M.economy.production(s)).reduce((sum,n)=>sum+n,0)
  const progress=M.expeditionProgress(s)
  // Sample nonterminal value at income ticks. Count forces still on the board, not
  // units ever hired, and discount stock relative to recurring production.
  return .72*Math.tanh((power(own)-power(foes)/(s.gold.length-1)+5*M.income(s,0)+
    3*production+Math.min(45,s.gold[0])*.35+70*progress.current/progress.required-120)/280)
}
function apply(s,a){
  if(!M.act(s,a))throw Error('Illegal order '+JSON.stringify(a))
}
function step(s){
  try{return M.standardAI(s,s.side?undefined:orders)}
  catch(err){
    const map=M.mapOf(s)
    throw Error(JSON.stringify([s.seed,s.round,map.w,map.h,Object.keys(map),s.units.map(u=>[u.type,u.x,u.y,u.z])]),{cause:err})
  }
}
function episode(index,count){
  const stage=index<count/5?0:index<count*2/5?1:2
  const s=drill(M,50000+index,stage),seed=s.seed
  const start=stage===0?1:stage===1?1+(seed>>>8)%2:[1,1,1,2,2,3,4,6][(seed>>>12)%8]
  // Seek a real decision, varying the entry point so a policy can learn
  // different preferences in the opening, under siege and after expansion.
  for(let i=0;i<1000&&s.phase==='playing';i++){
    const a=step(s)
    if(!s.side&&s.round>=start&&M.optionalBudget(s,orders,a)){
      const plan=M.superInvestment(s,orders,a)
      if(plan&&JSON.stringify(a)!==JSON.stringify(plan.action)){
        const x=M.budgetFeatures(s,a,plan)
        function play(field){
          const state=structuredClone(s)
          let shaping=0
          for(let j=0;j<1200;j++){
            let cmd=step(state)
            if(!field&&state.round===s.round&&!state.side&&M.optionalBudget(state,orders,cmd)){
              const investment=M.superInvestment(state,orders,cmd)
              if(investment)cmd=investment.action??M.standardAI(state,orders,{exclude:b=>b.kind==='economy'||b.kind==='domain'})
            }
            const turn=state.round
            apply(state,cmd)
            const finished=state.phase!=='playing'
            if(finished||state.round>=s.round+4){
              const value=reward(state)
              return {value:finished?value:.55*value+.15*shaping,outcome:state.phase}
            }
            if(turn!==state.round)shaping+=reward(state)
          }
          throw Error('Rollout stalled')
        }
        return {index,stage,x,field:play(true),development:play(false)}
      }
    }
    if(s.round>start+2)return null
    apply(s,a)
  }
  return null
}

function fit(train){
  const w=train[0].x.map(()=>0)
  // Center using training rows alone. Without centering, a small overall
  // advantage can dominate many correlated purchasing indicators.
  const mean=w.map((_,i)=>i?train.reduce((sum,r)=>sum+r.x[i],0)/train.length:0)
  const scale=mean.map((m,i)=>Math.max(.3,Math.sqrt(train.reduce((sum,r)=>sum+(r.x[i]-m)**2,0)/train.length)))
  const samples=train.map(r=>({...r,x:r.x.map((n,i)=>(n-mean[i])/scale[i])}))
  // Expected policy gradient for a sigmoid policy. With both actions
  // evaluated from the same start the common reward baseline cancels.
  for(let epoch=0;epoch<360;epoch++){
    const limit=epoch<35?0:epoch<95?1:2
    const pool=samples.filter(row=>row.stage<=limit)
    const d=w.map(v=>-.004*v)
    for(const {x,field,development} of pool){
      const p=1/(1+Math.exp(-x.reduce((z,n,i)=>z+n*w[i],0)))
      const advantage=field.value-development.value
      for(let i=0;i<w.length;i++)d[i]+=x[i]*advantage*p*(1-p)/pool.length
    }
    for(let i=0;i<w.length;i++)w[i]+=1.4*d[i]
  }
  const output=w.map((n,i)=>n/scale[i])
  output[0]-=output.reduce((sum,n,i)=>sum+n*mean[i],0)
  return output.map(v=>Math.round(v*1e6)/1e6)
}
function report(data,w){
  const returns={field:0,development:0,policy:0}
  let mobilize=0,different=0,terminals=0
  for(const {x,field,development} of data){
    const use=x.reduce((v,n,i)=>v+n*w[i],0)>0
    mobilize+=Number(use)
    different+=Number(field.value!==development.value)
    terminals+=Number(field.outcome!=='playing')+Number(development.outcome!=='playing')
    returns.field+=field.value
    returns.development+=development.value
    returns.policy+=(use?field:development).value
  }
  for(const k in returns)returns[k]=Number((returns[k]/data.length).toFixed(5))
  return {count:data.length,different,terminals,mobilize,returns}
}
if(isMainThread){
  const args=process.argv.slice(2).filter(a=>!a.startsWith('--'))
  const count=Number(args[0]??2400),workers=Number(args[1]??7)
  if(!Number.isInteger(count)||count<30||!Number.isInteger(workers)||workers<1||workers>32)throw Error('Use 30+ episodes and 1–32 workers')
  if(process.argv.includes('--write')&&count!==2400)throw Error('Only the full curriculum can replace shipped weights')
  const rows=await Promise.all(Array.from({length:workers},(_,id)=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{count,id,workers}})
    w.on('message',resolve)
    w.on('error',reject)
  })))
  const data=rows.flat().sort((a,b)=>a.index-b.index)
  const train=data.filter(row=>row.index%5!==4),test=data.filter(row=>row.index%5===4)
  const w=fit(train)
  if(process.env.MISTVALE_BUDGET_LOG)writeFileSync(process.env.MISTVALE_BUDGET_LOG,JSON.stringify(data))
  for(const stage of [0,1,2])console.log(JSON.stringify({stage,train:report(train.filter(r=>r.stage===stage),w),holdout:report(test.filter(r=>r.stage===stage),w)}))
  console.log(JSON.stringify({train:report(train,w),holdout:report(test,w),w}))
  const output=new URL('../games/mistvale/budget-weights.js',import.meta.url)
  const file='// Fitted by scripts/train-mistvale-budget.mjs on '+train.length+' paired decisions.\n'+
    ';globalThis.MV.budgetWeights=Object.freeze('+JSON.stringify(w)+')\n'
  if(process.argv.includes('--verify')&&readFileSync(output,'utf8').replaceAll('\r\n','\n')!==file)
    throw Error('Budget policy differs from the trained model')
  if(process.argv.includes('--write'))writeFileSync(output,file)
}else{
  const rows=[]
  for(let i=workerData.id;i<workerData.count;i+=workerData.workers){
    const row=episode(i,workerData.count)
    if(row)rows.push(row)
    if(!workerData.id&&i%(workerData.workers*10)===0)console.error(i+'/'+workerData.count)
  }
  parentPort.postMessage(rows)
}
