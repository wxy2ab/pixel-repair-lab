// Offline Double DQN with paired, same-state alternatives. The network
// predicts shaped Q, so the bootstrap has to restore the next potential.
import {M,mix,gamma,round,full} from './mistvale-q-runtime.mjs'
await import('../games/mistvale/q-policy.js')
const actions=M.qPlanNames.length
export function qTarget(row,result,next,online,target){
  if(result)return result-row.phi
  const a=M.qArgmax(online,next.mask)
  return gamma*Math.max(-1,Math.min(1,target[a]+next.phi))-row.phi
}
export function replay(episodes){
  const examples=[],counts=Array(actions).fill(0)
  const n=episodes[0].path[0].x.length
  function validate(s){
    if(!s||!Number.isFinite(s.phi)||s.x.length!==n||!s.x.every(Number.isFinite)||
      !(s.mask&1)||s.mask>>actions)throw Error('Corrupt state')
  }
  for(const {won,path} of episodes){
    if(!path.length)throw Error('Missing episode')
    const end=won?1:-1
    for(const [i,s] of path.entries()){
      validate(s)
      const next=path[i+1]??null
      const played={a:s.a,result:s.result,next}
      const pair=[played,...s.alternatives]
      if((next?0:end)!==s.result||pair.length>2||pair[1]?.a===s.a)throw Error('Corrupt path')
      for(const v of pair){
        if(!(s.mask&(1<<v.a))||!Number.isInteger(v.a)||v.a<0||v.a>=actions||
          ![-1,0,1].includes(v.result)||(!v.next)!==!!v.result)throw Error('Bad transition')
        if(v.next)validate(v.next)
        counts[v.a]++
      }
      examples.push({s,pair,mc:end*gamma**(path.length-1-i)-s.phi})
    }
  }
  return {examples,counts,n,episodes:episodes.length,wins:episodes.filter(r=>r.won).length,
    transitions:counts.reduce((a,b)=>a+b)}
}
function metrics(model,data){
  let bellman=0,mc=0,mae=0,choices=0,correct=0
  const {examples,transitions}=data
  for(const {s,pair,mc:ret} of examples){
    const predicted=M.qForward(s.x,model,[],[],s.phi)
    mc+=(predicted[s.a]-ret)**2
    mae+=Math.abs(predicted[s.a]-ret)
    const t=pair.map(({a,result,next})=>{
      const q=next&&M.qForward(next.x,model,[],[],next.phi)
      const y=qTarget(s,result,next,q,q)
      bellman+=(predicted[a]-y)**2
      return y
    })
    if(t.length===2&&Math.abs(t[0]-t[1])>.05){
      choices++
      correct+=Number((predicted[s.a]-predicted[pair[1].a])*(t[0]-t[1])>0)
    }
  }
  return {tdRMSE:round(Math.sqrt(bellman/transitions)),mcRMSE:round(Math.sqrt(mc/examples.length)),
    mcMAE:round(mae/examples.length),pairs:choices,pairAgreement:round(correct/Math.max(1,choices))}
}
export function fit(train,dev,initial=null){
  const n=train.n,h=32,seed=initial?3774:3773
  let seq=seed
  const rand=()=>mix(++seq)/4294967296
  const size=(n+1)*h+(actions+1)*(h+1)
  const w=initial?[...initial.w]:Array.from({length:size},(_,i)=>(2*rand()-1)*(i<(n+1)*h ? .135:.06))
  if(w.length!==size||dev.n!==n||initial&&(initial.n!==n||initial.h!==h))throw Error('Model shape')
  const model={n,h,w,full}
  const g=new Float64Array(size),m=new Float64Array(size),v=new Float64Array(size)
  const dh=new Float64Array(h),hidden=[],out=[],tmp=[],selection=[],valuation=[]
  const deltas=new Float64Array(actions),errors=[0,0],batch=96,epochs=initial?10:16
  const examples=train.examples.slice(),history=[]
  let tick=0,best=Infinity,weights,epoch
  function update(div,rate){
    tick++
    const c1=1-.9**tick,c2=1-.999**tick
    for(let i=0;i<size;i++){
      const d=g[i]/div
      m[i]=.9*m[i]+.1*d
      v[i]=.999*v[i]+.001*d*d
      w[i]-=rate*(m[i]/c1/(Math.sqrt(v[i]/c2)+1e-8)+.0001*w[i])
      g[i]=0
    }
  }
  for(let ep=1;ep<=epochs;ep++){
    // Selection follows the online net after each mini-batch. Evaluation
    // uses this frozen copy until the next complete pass over replay.
    const target={...model,w:w.slice()}
    for(let i=examples.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1)),row=examples[i]
      examples[i]=examples[j]
      examples[j]=row
    }
    const rate=(initial ? .0014:.0022)*(1-.75*(ep-1)/epochs)
    let div=0
    for(const {s,pair,mc} of examples){
      M.qForward(s.x,model,hidden,out,s.phi)
      let total=0
      for(let k=0;k<pair.length;k++){
        const {a,result,next}=pair[k]
        if(next){
          M.qForward(next.x,model,tmp,selection,next.phi)
          M.qForward(next.x,target,tmp,valuation,next.phi)
        }
        const y=qTarget(s,result,next,selection,valuation)
        errors[k]=(out[a]-y)/pair.length
        total+=errors[k]
      }
      // An auxiliary MC loss anchors the common value stream to complete
      // games. The counterfactual never borrows the played action's outcome.
      const anchor=(!initial&&ep<=2 ? .8:.22)*(out.reduce((a,b)=>a+b,0)/actions-mc)
      const gap=pair.length>1 ? .85*(errors[0]-errors[1]):0
      if(full){
        // Backpropagate through tanh for every head before subtracting
        // the mean advantage. The MC term is on the mean prediction.
        total=0
        for(let a=0;a<actions;a++){
          let d=anchor/actions
          if(a===s.a)d+=errors[0]+gap
          if(a===pair[1]?.a)d+=errors[1]-gap
          deltas[a]=d*(1-(out[a]+s.phi)**2)
          total+=deltas[a]
        }
      }
      dh.fill(0)
      let p=(n+1)*h
      for(let a=-1;a<actions;a++){
        let grad
        if(full)grad=a<0?total:deltas[a]-total/actions
        else {
          grad=a<0?total+anchor:-total/actions
          if(a===s.a)grad+=errors[0]+gap
          if(a===pair[1]?.a)grad+=errors[1]-gap
        }
        for(let j=0;j<h;j++){
          dh[j]+=w[p]*grad
          g[p++]+=hidden[j]*grad
        }
        g[p++]+=grad
      }
      p=0
      for(let j=0;j<h;j++){
        const d=dh[j]*(1-hidden[j]*hidden[j])
        for(let i=0;i<n;i++)g[p++]+=d*s.x[i]
        g[p++]+=d
      }
      if(++div===batch){update(div,rate);div=0}
    }
    if(div)update(div,rate)
    const stats=metrics(model,dev)
    history.push({ep,...stats})
    const criterion=stats.mcRMSE+.4*stats.tdRMSE
    if(ep>=3&&criterion<best){
      epoch=ep
      weights=w.map(round)
      best=criterion
    }
    if(ep%4===0)console.log('Epoch',ep,'dev TD',stats.tdRMSE,'MC',stats.mcRMSE)
  }
  if(!weights?.every(Number.isFinite))throw Error('Q training failed')
  const chosen={n,h,w:weights,...(full?{full:true}:{})}
  const summary=({episodes,wins,examples,transitions,counts})=>({episodes,wins,states:examples.length,transitions,counts})
  return {model:chosen,report:{seed,gamma,actions:M.qPlanNames,n,h,parameters:size,batch,epochs,epoch,
    train:summary(train),dev:summary(dev),selected:metrics(chosen,dev),history}}
}
