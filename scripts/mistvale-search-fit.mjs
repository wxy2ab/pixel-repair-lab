// Pairwise preference distillation. Compare a strong action to a random
// alternative and to the current one-ply favorite. Fit only on train.
import '../games/mistvale/super-search.js'
const {searchValue}=globalThis.MV
const round=n=>+n.toFixed(6)
const predict=(row,m)=>searchValue(row.x,m)
const choose=(rows,f)=>rows.reduce((best,r)=>f(r)>f(best)?r:best)
export function measure(data,model){
  const result={n:data.length}
  const score={greedy:r=>r.simple,student:r=>predict(r,model),
    combined:r=>r.simple+model.scale*Math.tanh(predict(r,model)/3)}
  for(const [name,value] of Object.entries(score)){
    let correct=0,regret=0
    for(const {rows} of data){
      const best=choose(rows,r=>r.score),picked=choose(rows,value)
      correct+=Number(best.score===picked.score)
      regret+=best.score-picked.score
    }
    result[name]={correct,meanRegret:round(regret/data.length)}
  }
  return result
}

function examples(data){
  return data.map(({rows})=>{
    const sorted=rows.slice().sort((a,b)=>b.score-a.score)
    const worst=sorted.at(-1)
    return {sorted,top:sorted[0],hard:choose(sorted,r=>r.simple),worst}
  }).filter(g=>g.top.score>g.worst.score)
}
export function fit(train,validation){
  let seed=421097
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const pairs=examples(train)
  const width=pairs[0].top.x.length,hidden=16,stride=width+2
  const init=()=>new Float64Array(hidden*stride)
  const w=init(),grad=init(),v=init(),h=init()
  for(let k=0;k<w.length;k++)w[k]=(random()-.5)*.32
  const model=()=>({version:1,width,hidden:Array.from({length:hidden},(_,i)=>
    Array.from(w.slice(i*stride,(i+1)*stride),x=>+x.toFixed(7))),scale:6})
  let time=0,batch=0
  function update(){
    if(!batch)return
    time++
    const lr=.009*Math.sqrt(1-.999**time)/(1-.9**time)
    for(let k=0;k<w.length;k++){
      const d=grad[k]/batch+.00008*w[k]
      v[k]=.9*v[k]+.1*d
      h[k]=.999*h[k]+.001*d*d
      w[k]-=lr*v[k]/(Math.sqrt(h[k])+1e-8)
      grad[k]=0
    }
    batch=0
  }
  const act=()=>new Float64Array(hidden)
  const left=act(),right=act()
  function forward(x,out){
    let score=0
    for(let i=0,k=0;i<hidden;i++,k+=stride){
      let z=w[k+width]
      for(let j=0;j<width;j++)z+=w[k+j]*x[j]
      out[i]=Math.tanh(z)
      score+=out[i]*w[k+width+1]
    }
    return score
  }
  function contrast(a,b){
    if(a===b)return
    const {x}=a,y=b.x
    const delta=forward(x,left)-forward(y,right)
    // Soft preferences include ties. Tiny differences between equivalent
    // positions matter less than missing a decisive reply.
    const label=1/(1+Math.exp((b.score-a.score)/6))
    const error=(1/(1+Math.exp(-delta))-label)*(.25+Math.abs(label-.5)*1.5)
    for(let i=0,k=0;i<hidden;i++,k+=stride){
      const L=left[i],R=right[i]
      const dl=error*w[k+width+1]*(1-L*L),dr=error*w[k+width+1]*(1-R*R)
      for(let j=0;j<width;j++)grad[k+j]+=dl*x[j]-dr*y[j]
      grad[k+width]+=dl-dr
      grad[k+width+1]+=error*(L-R)
    }
    if(++batch>=96)update()
  }
  let best,loss=Infinity,epoch=0
  for(let pass=1;pass<=14;pass++){
    for(let i=pairs.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1)),t=pairs[i]
      pairs[i]=pairs[j]
      pairs[j]=t
    }
    for(const {top,hard,sorted} of pairs){
      const randomRow=()=>sorted[Math.floor(random()*sorted.length)]
      contrast(top,randomRow())
      contrast(top,hard===top?sorted[1]:hard)
      contrast(randomRow(),randomRow())
    }
    update()
    const candidate=model()
    const check=measure(validation,candidate).student.meanRegret
    if(check<loss){best=candidate;loss=check;epoch=pass}
  }
  // Select the strength of a bounded correction on validation, once.
  let scale=0,regret=Infinity
  for(const value of [0,2,4,6,8]){
    best.scale=value
    const r=measure(validation,best).combined.meanRegret
    if(r<regret){scale=value;regret=r}
  }
  best.scale=scale
  return {model:best,validation:{epoch,pairs:pairs.length,...measure(validation,best)}}
}
