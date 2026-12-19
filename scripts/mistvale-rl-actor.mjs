import {kinds,menu,newTurn,record,random,sample,encode} from './mistvale-rl-menu.mjs'
import {observe,G,T,U} from './mistvale-rl-observe.mjs'

export const S=1+2*(G+4+kinds.length)+9*T+2*U
export const A=1+kinds.length+10+64+12+36+T
// Single-precision parameters, row major. Ragged legal actions share
// the action projection. Each physical seat owns its own recurrent state.
function add(out,x,m){
  const n=out.length
  if(m.length!==x.length*n)throw Error('RL projection shape')
  for(let i=0;i<x.length;i++){
    const z=x[i]
    if(z!==0)for(let k=0,j=i*n;k<n;k++)out[k]+=z*m[j+k]
  }
}
export function network(model){
  const {hidden:H,action:D}=model
  if(model.s!==S||model.a!==A||model.format!==1)throw Error('RL schema')
  const weights={}
  for(const [k,size] of Object.entries({W:S*H,R:H*H,K:(H+1)*D,F:A*D,V:H+1})){
    const v=Float32Array.from(model.weights[k])
    if(v.length!==size||!v.every(Number.isFinite))throw Error('RL weights '+k)
    weights[k]=v
  }
  return {H,D,...weights}
}
export function infer(net,input,previous,rand){
  const {H,D,W,R,K,F,V}=net,{state,features,bias}=input
  const h=new Float64Array(H)
  add(h,state,W)
  if(previous)add(h,previous,R)
  for(let j=0;j<H;j++)h[j]=Math.tanh(h[j])
  const z=[1,...h],context=new Float64Array(D)
  add(context,z,K)
  const prediction=new Float64Array(1)
  add(prediction,z,V)
  const value=1/(1+Math.exp(-prediction[0]))
  const scores=[],tmp=new Float64Array(D)
  for(const [i,row] of features.entries()){
    tmp.fill(0)
    add(tmp,row,F)
    let s=bias[i]
    for(let k=0;k<D;k++)s+=Math.tanh(tmp[k])*context[k]
    scores.push(s)
  }
  const max=Math.max(...scores),p=scores.map(x=>Math.exp(x-max)),sum=p.reduce((a,b)=>a+b)
  if(!Number.isFinite(sum+value))throw Error('Invalid RL forecast')
  let chosen=scores.indexOf(max)
  if(rand){
    let draw=rand()*sum
    for(let j=0;j<p.length;j++)if((draw-=p[j])<=0){chosen=j;break}
  }
  return {h,chosen,value,logp:scores[chosen]-max-Math.log(sum)}
}
export function player(M,net,{seed=1,greedy=false,cap=64,onDecision=null,onLimit=null}={}){
  const history={},rand=random(seed),proposals=random(seed^0xbde1a5)
  let hidden
  return initial=>{
    const turn=newTurn(initial)
    return {next(v=initial){
      const raw=menu(M,v,turn)
      if(raw.length===1){
        if(turn.n>=turn.limit)onLimit?.(v.round)
        return raw[0]
      }
      const options=sample(raw,proposals,cap)
      const input=encode(M,v,observe(M,v),turn,options,history)
      const y=infer(net,input,hidden,greedy?null:rand)
      const a=options[y.chosen]
      onDecision?.({input,options,raw:raw.length,round:v.round,seat:v.seat,previous:hidden,...y})
      hidden=y.h
      record(turn,a)
      return a
    }}
  }
}
