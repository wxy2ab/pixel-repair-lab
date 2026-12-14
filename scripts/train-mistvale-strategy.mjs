import {jobs,readJob} from './mistvale-strategy-samples.mjs'
import {M,dir} from './mistvale-strategy-runtime.mjs'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
await import('../games/mistvale/strategy-calibration.js')
const verify=process.argv.includes('--verify'),write=process.argv.includes('--write'),dev=process.argv.includes('--dev')
if(verify&&write||dev&&verify)throw Error('Use a single output mode')
const round=x=>Math.round(x*1e6)/1e6
const mean=a=>a.reduce((b,c)=>b+c,0)/a.length
const argmax=a=>a.indexOf(Math.max(...a))
const reports={}
function load(split){
  const hash=createHash('sha256'),data=[]
  const counts={boards:0,plans:0,commands:0,turns:0,leaves:0,cuts:0,outcomes:0}
  const types={},rounds={},sizes={}
  const bump=(obj,k)=>obj[k]=(obj[k]??0)+1
  for(const job of jobs.filter(j=>j.split===split)){
    for(const row of readJob(job)){
      hash.update(JSON.stringify(row)+'\n')
      counts.boards++
      for(const k in row.stats)counts[k]+=row.stats[k]
      counts.plans+=row.trials.length
      bump(rounds,row.s.round)
      bump(sizes,row.s.config.size)
      for(const trial of row.trials){
        const {action}=trial.plan
        bump(types,action.op??(action.kind==='move'?trial.plan.name:action.kind))
        if(trial.won!==undefined)counts.outcomes++
        if(!Number.isFinite(trial.score)||trial.x.length!==57||!trial.x.every(Number.isFinite))
          throw Error('Bad trial '+row.index)
      }
      data.push(row.trials.map(({x,score,won,plan})=>({x,score,won,name:plan.name})))
    }
  }
  reports[split]={...counts,rounds,sizes,types,sha256:hash.digest('hex')}
  return data
}
function check(data,model){
  const n=data.length
  let agree=0,distinct=0,hit=0,gap=0,baseGap=0,wins=0,baseWins=0,teacherWins=0,gained=0,lost=0
  const use={}
  for(const group of data){
    const scores=group.map(t=>t.score)
    const best=group[argmax(scores)]
    const choice=group[argmax(group.map(t=>M.strategyRank(t.x,model)))]
    if(new Set(scores).size>1){distinct++;hit+=Number(best.score===choice.score)}
    agree+=Number(choice.score===best.score)
    gap+=best.score-choice.score
    baseGap+=best.score-group[0].score
    wins+=choice.won
    baseWins+=group[0].won
    teacherWins+=best.won
    gained+=Number(choice.won>group[0].won)
    lost+=Number(choice.won<group[0].won)
    use[choice.name]=(use[choice.name]??0)+1
  }
  return {n,agree,distinct,hit,gap:round(gap/n),baseGap:round(baseGap/n),wins,baseWins,teacherWins,gained,lost,use}
}

// Regression on within-board differences. Easy and impossible maps cannot
// dominate by teaching the model to recognize only the starting advantage.
function fit(train,validation){
  const rows=train.flat().map(t=>t.x),d=rows[0].length,h=20,stride=d+2
  const avg=rows[0].map((_,k)=>round(mean(rows.map(x=>x[k]))))
  const scale=avg.map((m,k)=>round(1/Math.max(.11,Math.sqrt(mean(rows.map(x=>(x[k]-m)**2))))))
  const groups=train.map(group=>{
    const center=mean(group.map(t=>t.score))
    return group.map(({x,score})=>({x:x.map((v,j)=>Math.max(-4,Math.min(4,(v-avg[j])*scale[j]))),
      a:new Float64Array(h),target:score-center,y:0}))
  })
  let seed=137952
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const vec=()=>new Float64Array(h*stride)
  const w=vec().map(()=>(random()-.5)*.15),m=vec(),v=vec(),grad=vec()
  let batch=0,step=0,best,epoch,loss=Infinity
  const curve=[]
  function update(rate){
    step++
    const factor=rate*Math.sqrt(1-.999**step)/(1-.9**step)
    for(let j=0;j<w.length;j++){
      const g=grad[j]/batch+.0008*w[j]
      m[j]=.9*m[j]+.1*g
      v[j]=.999*v[j]+.001*g*g
      w[j]-=factor*m[j]/(Math.sqrt(v[j])+1e-8)
      grad[j]=0
    }
    batch=0
  }
  for(let pass=1;pass<=24;pass++){
    for(let i=groups.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1))
      const tmp=groups[j];groups[j]=groups[i];groups[i]=tmp
    }
    for(const group of groups){
      let center=0
      for(const row of group){
        row.y=0
        for(let i=0,k=0;i<h;i++,k+=stride){
          let a=w[k+d]
          for(let j=0;j<d;j++)a+=row.x[j]*w[k+j]
          row.a[i]=Math.tanh(a)
          row.y+=row.a[i]*w[k+d+1]
        }
        center+=row.y/group.length
      }
      for(const {a,x,y,target} of group){
        const error=y-center-target
        for(let i=0,k=0;i<h;i++,k+=stride){
          const g=error*w[k+d+1]*(1-a[i]*a[i])
          for(let j=0;j<d;j++)grad[k+j]+=g*x[j]
          grad[k+d]+=g
          grad[k+d+1]+=error*a[i]
        }
      }
      if(++batch===32)update(pass<12?.005:.002)
    }
    if(batch)update(.002)
    const net={version:1,mean:avg,scale,network:Array.from({length:h},(_,i)=>Array.from(w.slice(i*stride,(i+1)*stride),round))}
    const {gap,agree}=check(validation,net)
    curve.push({pass,gap,agree})
    if(gap<loss){best=net;epoch=pass;loss=gap}
  }
  return {best,epoch,curve}
}
const train=load('train'),validation=load('validation')
const {best,epoch,curve}=fit(train,validation)
const results={epoch,curve,reports,validation:check(validation,best)}
console.log('Selected epoch',epoch,results.validation)
if(!dev){
  results.test=check(load('test'),best)
  console.log('Unseen maps',results.test)
}
const save=(file,text)=>{
  if(verify&&readFileSync(file,'utf8').replaceAll('\r\n','\n')!==text)throw Error('Mismatch '+file)
  if(write)writeFileSync(file,text)
}
save(new URL('../games/mistvale/strategy-weights.js',import.meta.url),
  '// Generated by scripts/train-mistvale-strategy.mjs\n;globalThis.MV.strategyModel='+JSON.stringify(best)+'\n')
if(!dev)save(new URL('metrics.json',dir),JSON.stringify(results,null,2)+'\n')
if(verify)console.log('Verified search corpus, policy, metrics and weights')
