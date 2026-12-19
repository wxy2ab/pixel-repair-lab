import {labels,size,pass,combine} from './mistvale-evolution-inlet-lance-merlin-joint.mjs'
import {forward} from './mistvale-evolution-inlet-lance-merlin-net.mjs'
const init=(n,f)=>Array.from({length:n},(_,i)=>f(i))
export function outcome(y,{repeat,stationary}){
  const [incoming,fire,fall,lost3,c3,c5,ambush,f3]=y
  if(y.length!==8||![...y,stationary,repeat].every(x=>x===0||x===1)||
    fall>lost3||fire>f3||f3>c3||c3>c5||ambush!==incoming*(1-fire)||incoming>c3||
    stationary>fire||fire-stationary>repeat)throw Error('Inconsistent trajectory labels')
  return [...y,stationary,fire-stationary,repeat]
}
// Cross entropy on two softmax groups and only the observed branches of
// the five conditional Bernoulli heads. A masked branch has zero gradient.
export function residual(p,y){
  const [incoming,fire,fall,lost3,c3,c5,,f3,stationary,,repeat]=y
  const route=repeat?(stationary?3:fire?4:2):stationary
  p[route]--;p[fall?5:lost3?6:7]--
  p[8]=fire?0:p[8]-incoming
  p[9]=fire?p[9]-incoming:0
  p[10]=fire||incoming?0:p[10]-c3
  p[11]=c3?0:p[11]-c5
  p[12]=!c3||fire?0:p[12]-f3
  return p
}
export function fit(train,validation,epochs=9,h=24){
  if(!train.length||!validation.length)throw Error('Need calibration')
  const n=train[0].x.length
  let rng=74235
  const rand=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296)
  const w=init(n*h+size*(h+1),()=>Math.sqrt(3/n)*(2*rand()-1))
  const net={n,h,w},indices=train.map((_,i)=>i)
  const z=new Float64Array(h),dz=new Float64Array(h),p=new Float64Array(size)
  const g=new Float64Array(w.length),m=g.slice(),v=g.slice()
  const curve=[]
  let best,minimum=Infinity,step=0
  for(let e=0;e<epochs;e++){
    for(let i=indices.length-1;i>0;i--){
      const k=Math.floor(rand()*(i+1)),a=indices[i]
      indices[i]=indices[k];indices[k]=a
    }
    for(let i=0;i<indices.length;i+=96){
      const end=Math.min(i+96,indices.length)
      g.fill(0)
      for(let j=i;j<end;j++){
        const {x,y}=train[indices[j]]
        residual(pass(net,x,z,p),y)
        dz.fill(0)
        let a=n*h
        for(let k=0;k<size;k++){
          const d=p[k]
          g[a++]+=d
          for(let l=0;l<h;l++){
            dz[l]+=w[a]*d;g[a++]+=z[l]*d
          }
        }
        a=0
        for(let k=0;k<h;k++){
          const d=dz[k]*(z[k]<0?.08:1)
          for(let l=0;l<n;l++)g[a++]+=d*x[l]
        }
      }
      step++
      const lr=.004*Math.sqrt(1-.999**step)/(1-.9**step)
      for(let a=0;a<w.length;a++){
        const d=g[a]/(end-i)+.0003*w[a]
        m[a]=.9*m[a]+.1*d;v[a]=.999*v[a]+.001*d*d
        w[a]-=lr*m[a]/(Math.sqrt(v[a])+1e-8)
      }
    }
    let error=0
    for(const {x,y} of validation){
      const q=combine(pass(net,x,z,p))
      for(let i=0;i<q.length;i++)error+=(q[i]-y[i])**2
    }
    error/=validation.length*labels.length
    if(!Number.isFinite(error))throw Error('Bad calibration')
    curve.push(error)
    if(error<minimum){minimum=error;best={n,h,w:w.slice(),epoch:e+1}}
  }
  return {net:best,curve}
}
export function violation(y){
  const [incoming,fire,fall,lost3,c3,c5,ambush,f3]=y
  return Math.max(0,ambush-incoming,incoming-ambush-fire,ambush+fire-c3,fall-lost3,c3-c5,fire-f3,f3-c3)
}
export const blank=()=>({moves:0,inconsistent:0,rawIssues:0,correctedIssues:0,
  actual:labels.map(()=>0),prior:labels.map(()=>0),plain:labels.map(()=>0),travel:labels.map(()=>0)})
export function compare(s,raw,plain,travel,y){
  s.moves++
  const d=violation(raw),v=violation(travel)
  s.inconsistent+=+(d>.05)
  s.rawIssues+=+(d>1e-10);s.correctedIssues+=+(v>1e-10)
  if(v>1e-10||!travel.every(Number.isFinite))throw Error('Contradictory forecast')
  for(let i=0;i<labels.length;i++){
    s.actual[i]+=y[i]
    if(i<8)s.prior[i]+=(y[i]-raw[i])**2
    s.plain[i]+=(y[i]-plain[i])**2;s.travel[i]+=(y[i]-travel[i])**2
  }
}
export function assess(models,old,rows){
  const all=blank(),eligible=blank()
  for(const {x,y,width} of rows){
    const original=x.slice(0,width),a=forward(old,original),
      b=combine(pass(models.plain,original)),c=combine(pass(models.travel,x))
    compare(all,a,b,c,y)
    if(x[4]>=.25&&x[9]&&x[42]<=1.5&&!x[58]&&x[47]>0)compare(eligible,a,b,c,y)
  }
  return {all,eligible}
}
export function summarize(groups){
  const t=blank()
  for(const g of groups)for(const k in t){
    if(typeof t[k]==='number')t[k]+=g[k]
    else for(let i=0;i<t[k].length;i++)t[k][i]+=g[k][i]
  }
  const mean=v=>+(v/Math.max(t.moves,1)).toFixed(6)
  const scores=Object.fromEntries(labels.map((k,i)=>[k,{count:t.actual[i],prior:i<8?mean(t.prior[i]):null,
    plain:mean(t.plain[i]),travel:mean(t.travel[i])}]))
  return {moves:t.moves,inconsistent:t.inconsistent,rawIssues:t.rawIssues,correctedIssues:t.correctedIssues,scores}
}
