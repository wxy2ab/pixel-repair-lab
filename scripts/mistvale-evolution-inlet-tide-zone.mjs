// Inference only. Accept one public board from tide-board.inspect and a
// previous observation of the same seat, never a replay, seed or combat log.
import {field,point} from './mistvale-evolution-inlet-tide-field.mjs'
import {predict} from './mistvale-evolution-inlet-tide-sense.mjs'

const sx=Math.sqrt(.75)
function features(board,{x,refs},last,aim){
  const {w,h}=board,home=point(board.groups[0].home,w)
  const dx=(refs[6][0]-home[0])*sx,dy=refs[6][1]-home[1]
  const length=Math.hypot(dx,dy)
  if(!length)throw Error('Distinct public homes required')
  const u=dx/length,v=dy/length
  const input=[...x,w/30]
  function add([a,b],[c,d]){
    const i=(a-c)*sx,j=b-d
    input.push((u*i+v*j)/6,(-v*i+u*j)/6)
  }
  for(const p of [...refs,home,[(w-1)/2,(h-1)/2]])add(p,aim)
  for(let j=0;j<6;j++)add(refs[j],last[j])
  return {u,v,input}
}

function mix(net,{input,u,v},aim){
  if(input.length!==net.avg.length)throw Error('Unexpected zone feature width')
  let a=input.map((x,j)=>Math.max(-4,Math.min(4,(x-net.avg[j])/net.sd[j])))
  const p=net.params
  for(let k=0;k<p.length;k+=2){
    const w=p[k],b=p[k+1].slice()
    for(let i=0;i<a.length;i++){
      for(let j=0;j<b.length;j++)b[j]+=w[i][j]*a[i]
    }
    a=k+2===p.length?b:b.map(Math.tanh)
  }
  const logits=a.filter((_,i)=>i%4===0),max=Math.max(...logits)
  const scores=logits.map(x=>Math.exp(x-max)),sum=scores.reduce((a,b)=>a+b,0)
  return scores.map((s,j)=>{
    const i=j*4,x=a[i+1]*6,y=a[i+2]*6
    const inv=1/(6*Math.exp(Math.max(-2.35,Math.min(1.3,a[i+3]))))**2
    return {x:aim[0]+(u*x-v*y)/sx,y:aim[1]+(v*x+u*y),weight:s*inv/sum,inv}
  })
}

// For a 1D marginal of unit mass, turn each histogram bin into E|bin-X|.
function expected(hist){
  let acc=0,d=0
  for(let i=1;i<hist.length;i++)d+=i*hist[i]
  for(let i=0;i<hist.length;i++){
    acc+=hist[i]
    hist[i]=d
    d+=2*acc-1
  }
}

// Average hex distance = half the sum of absolute differences in cube axes.
// The prefix sums avoid a board-size squared matrix in an offline browser.
export function select(w,h,cells,alpha){
  if(cells.length!==w*h||!(alpha>=0))throw Error('Invalid zone dimensions or tradeoff')
  const a=new Float64Array(w),b=new Float64Array(h+w),c=new Float64Array(h+w)
  for(let k=0;k<cells.length;k++){
    const x=k%w,y=Math.floor(k/w),p=cells[k]
    a[x]+=p
    b[y+Math.ceil(x/2)]+=p
    c[w+y-Math.floor(x/2)]+=p
  }
  expected(a);expected(b);expected(c)
  let best=null
  for(let k=0;k<cells.length;k++){
    const x=k%w,y=Math.floor(k/w),q=y+(x&1)*.5
    const error=.5*(a[x]+b[y+Math.ceil(x/2)]+c[w+y-Math.floor(x/2)])
    let mass=0
    for(let i=Math.max(0,x-3);i<=Math.min(w-1,x+3);i++){
      const dy=3-.5*Math.abs(i-x),offset=q-(i&1)*.5
      const end=Math.min(h-1,Math.floor(offset+dy))
      for(let j=Math.max(0,Math.ceil(offset-dy));j<=end;j++)mass+=cells[j*w+i]
    }
    const value=mass-alpha*error
    if(!best||value>best.value)best={index:k,at:[x,q],mass,error,value}
  }
  return best
}

// cells[k] and mass are conditional on an inbound attack within five turns.
// Only joint includes its probability, estimated separately by the frozen teams head.
export function zone(model,board,frame,previousRefs=frame.refs){
  const {w,h,ground}=board
  if(ground.length!==w*h)throw Error('Unexpected terrain width')
  const intent=predict(model.teams,frame)
  const obs=features(board,frame,previousRefs,intent.at)
  const parts=model.nets.flatMap(net=>mix(net,obs,intent.at))
  const cells=new Float64Array(w*h)
  let sum=0
  for(let k=0;k<cells.length;k++){
    const [x,y]=point(k,w)
    let p=1e-16
    for(const t of parts){
      const d=.75*(t.x-x)**2+(t.y-y)**2
      p+=Math.exp(-.5*d*t.inv)*t.weight/model.nets.length
    }
    const t=model.terrain.indexOf(ground[k])
    if(t<0)throw Error('Unexpected public terrain')
    cells[k]=(p*model.factor[t])**model.power
    sum+=cells[k]
  }
  if(!Number.isFinite(sum)||sum<=0)throw Error('Invalid spatial prior')
  for(let k=0;k<cells.length;k++)cells[k]/=sum
  const {at,index,mass,error}=select(w,h,cells,model.alpha)
  return {at,index,mass,cells,error,inbound:intent.inbound,joint:mass*intent.inbound,intent}
}

// Use fresh memory per match and seat. Discard stale history after skipped turns.
export function zones(model,board,previous=null){
  const last=previous?.round+1===board.round?previous:null
  const frames=field(board,last?.mem)
  return {
    sides:frames.map((f,i)=>zone(model,board,f,last?.refs[i])),
    memory:{round:board.round,mem:frames.map(f=>f.mem),refs:frames.map(f=>f.refs)}
  }
}
