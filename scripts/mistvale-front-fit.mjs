// Each example contributes two centered targets over exactly the same
// five actions. A common opponent and initial state cancel board difficulty.
// Validation chooses the epoch. The mix is calibrated by playing new games.
import {createHash} from 'node:crypto'
import {dir,shards,unpack} from './mistvale-front-data.mjs'
import {readReturns} from './rollout-mistvale-front.mjs'
await import('../games/mistvale/front-ai.js')
const M=globalThis.MV
const round=x=>+x.toFixed(7)
const mean=a=>a.reduce((sum,n)=>sum+n,0)/a.length
const index=a=>a.indexOf(Math.max(...a))
const center=a=>{const avg=mean(a);return a.map(x=>x-avg)}
const bump=(o,k)=>o[k]=(o[k]??0)+1

export function loadFrontData(test=false){
  const data={train:[],validation:[],test:[]},hash=createHash('sha256')
  const count={boards:0,nodes:0,commands:0,pairs:0,terminal:0,distinct:0,switches:0,
    tasks:{},terrain:{},races:{},rounds:{},openings:{}}
  for(const job of shards){
    if((job.split==='test')!==test)continue
    const {rows,bytes}=unpack(job)
    hash.update(bytes)
    const games=job.split==='train'?readReturns(job,bytes):null
    if(games)hash.update(JSON.stringify(games))
    for(const [i,row] of rows.entries()){
      const {alternatives,meta,s}=row,returns=games?.[i]
      if(returns&&returns.seed!==row.seed)throw Error('Mismatched return')
      if(!alternatives.every((p,j)=>p.style===M.frontStyles[j]&&p.x.length===82&&
        p.x.every(Number.isFinite)&&Number.isFinite(p.score)))throw Error('Bad board '+row.seed)
      count.boards++
      count.commands+=row.commands
      count.nodes+=row.nodes
      count.pairs+=alternatives.length
      count.terminal+=returns?.games.length??0
      bump(count.tasks,meta.task)
      bump(count.terrain,meta.terrain)
      bump(count.races,meta.race)
      bump(count.rounds,s.round)
      const scores=alternatives.map(k=>k.score)
      const preferred=alternatives[index(scores)]
      if(preferred.line.length>=3&&preferred.line[0]!==preferred.line[2])count.switches++
      if(new Set(scores).size>1){
        bump(count.openings,preferred.style)
        count.distinct++
      }
      data[job.split].push({task:meta.task,first:s.round===1,scores,x:alternatives.map(k=>k.x),
        results:returns?.games.map(([won])=>won)})
    }
  }
  return {data,stats:{...count,sha256:hash.digest('hex')}}
}
export function measure(boards,model,mix){
  let hit=0,gap=0,distinct=0,hits=0,line=0,mission=0
  const openings={}
  for(const {x,scores,task} of boards){
    const predictions=x.map(v=>{
      const [a,b]=M.frontValues(v,model)
      return (1-mix)*a+mix*b
    })
    const choice=index(predictions)
    const top=Math.max(...scores)
    const ok=Number(scores[choice]===top)
    const specific=task==='hold'?2:task==='commander'?1:3
    hit+=ok
    if(new Set(scores).size>1){distinct++;hits+=ok}
    gap+=top-scores[choice]
    line+=top-scores[0]
    mission+=top-scores[specific]
    bump(openings,M.frontStyles[choice])
  }
  const n=boards.length
  return {n,hit,distinct,hits,openings,meanGap:round(gap/n),lineGap:round(line/n),missionGap:round(mission/n)}
}

export function fitFront(train,validation){
  let rng=36277217
  const random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296)
  const width=train[0].x[0].length,hidden=24,stride=width+3
  const all=train.flatMap(g=>g.x)
  const avg=Array.from({length:width},(_,i)=>round(mean(all.map(x=>x[i]))))
  const scale=avg.map((n,i)=>round(1/Math.max(.08,Math.sqrt(mean(all.map(x=>(x[i]-n)**2))))))
  const examples=train.map(({x,scores,results})=>({
    x:x.map(row=>Float64Array.from(row,(v,i)=>Math.max(-4,Math.min(4,(v-avg[i])*scale[i])))),
    q:center(scores.map(s=>s/50)),r:center(results.map(r=>r*2))
  }))
  const init=()=>new Float64Array(stride*hidden)
  const w=init(),grad=init(),moment=init(),variance=init()
  for(let i=0;i<w.length;i++)w[i]=(random()-.5)*.15
  const snapshot=()=>({version:1,width,mean:avg,scale,network:Array.from({length:hidden},(_,h)=>
    Array.from(w.slice(h*stride,(h+1)*stride),round))})
  const output=Array.from({length:5},()=>new Float64Array(hidden))
  const a=new Float64Array(5),b=new Float64Array(5)
  let batch=0,t=0
  function update(rate){
    if(!batch)return
    const step=rate*Math.sqrt(1-.999**++t)/(1-.9**t)
    for(let j=0;j<w.length;j++){
      const g=grad[j]/batch+.00065*w[j]
      moment[j]=.9*moment[j]+.1*g
      variance[j]=.999*variance[j]+.001*g*g
      w[j]-=step*moment[j]/(Math.sqrt(variance[j])+1e-8)
      grad[j]=0
    }
    batch=0
  }
  function add({x,q,r}){
    let ma=0,mb=0
    for(let n=0;n<5;n++){
      const row=x[n],out=output[n]
      let y=0,z=0
      for(let i=0,k=0;i<hidden;i++,k+=stride){
        let h=w[k+width]
        for(let j=0;j<width;j++)h+=w[k+j]*row[j]
        out[i]=Math.tanh(h)
        y+=out[i]*w[k+width+1]
        z+=out[i]*w[k+width+2]
      }
      a[n]=y;b[n]=z
      ma+=y/5;mb+=z/5
    }
    // Subtract board means to fit relative values. The second loss is
    // downweighted because a single terminal continuation is noisy.
    for(let n=0;n<5;n++){
      const da=a[n]-ma-q[n],db=(b[n]-mb-r[n])*.6,row=x[n]
      for(let i=0,k=0;i<hidden;i++,k+=stride){
        const y=output[n][i]
        const dh=(da*w[k+width+1]+db*w[k+width+2])*(1-y*y)
        for(let j=0;j<width;j++)grad[k+j]+=dh*row[j]
        grad[k+width]+=dh
        grad[k+width+1]+=da*y
        grad[k+width+2]+=db*y
      }
    }
    batch++
  }
  let best,epoch,loss=Infinity
  const curve=[]
  for(let pass=1;pass<=18;pass++){
    for(let i=examples.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1)),first=examples[i]
      examples[i]=examples[j];examples[j]=first
    }
    const rate=pass<=9?.006:.002
    for(const row of examples){
      add(row)
      if(batch===48)update(rate)
    }
    update(rate)
    const model=snapshot()
    const check=measure(validation,model,0)
    curve.push([pass,check.hit,check.meanGap])
    if(check.meanGap<loss){loss=check.meanGap;epoch=pass;best=model}
  }
  return {model:best,epoch,curve}
}
