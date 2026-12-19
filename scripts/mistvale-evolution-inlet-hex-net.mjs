// Portable inference. Values are signed quantized channels. Use the
// identical odd-column adjacency table in Python and the browser.
import {adjacency} from './mistvale-evolution-inlet-hex-plane.mjs'
function dense(x,w,b,tanh){
  if(x.length!==w.length)throw Error('Mistvale feature width changed')
  const out=b.slice()
  for(let i=0;i<x.length;i++){
    const z=x[i],v=w[i]
    if(z===0)continue
    for(let j=0;j<out.length;j++)out[j]+=z*v[j]
  }
  if(tanh)for(let j=0;j<out.length;j++)out[j]=Math.tanh(out[j])
  return out
}
export function prepare({w,h,c,values:v,anchor}){
  const n=w*h
  if(c!==32||v.length!==c*n||v[32*anchor+15]!==127)throw Error('Invalid ground plane')
  const edges=adjacency(w,h),matrix=new Float32Array(n*64),pool=new Float32Array(n*6)
  let wave=new Float32Array(n),next=new Float32Array(n)
  const known=[]
  for(let i=0;i<n;i++){
    const j=32*i
    if(!v[j])continue
    known.push(i)
    for(let k=0;k<32;k++)matrix[2*j+k]=v[j+k]/127
    for(let a=0;a<6;a++){
      const p=edges[6*i+a]
      if(p<0||!v[32*p])continue
      for(let k=0;k<32;k++)matrix[2*j+32+k]+=v[32*p+k]/762
    }
    pool[i*6]=1
    pool[i*6+1]=+(v[j+15]>95)
    pool[i*6+2]=wave[i]=+(v[j+14]>95)
    pool[i*6+3]=+(v[j+14]<-95)
    pool[i*6+4]=+(v[j+10]>0||v[j+7]>0)
  }
  for(let r=0;r<3;r++){
    for(const i of known){
      let count=0
      for(let a=0;a<6;a++)count+=wave[edges[6*i+a]]??0
      next[i]=wave[i]+count/6
    }
    const old=next;next=wave;wave=old
  }
  const totals=new Float64Array(6)
  for(const i of known){
    pool[6*i+5]=wave[i]
    for(let j=0;j<6;j++)totals[j]+=pool[6*i+j]
  }
  for(const i of known)for(let j=0;j<6;j++)pool[6*i+j]/=Math.max(1,totals[j])
  return {known,matrix,pool}
}
export function forward(m,x,g){
  if(m.G){
    const {known,matrix,pool}=g
    const v=new Float64Array(48)
    for(const i of known){
      const z=dense(matrix.subarray(i*64,i*64+64),m.G,m.a,true)
      for(let j=0;j<6;j++){
        const weight=pool[i*6+j]*2
        if(!weight)continue
        for(let k=0;k<8;k++)v[j*8+k]+=weight*z[k]
      }
    }
    x=[...x,...v]
  }
  const out=dense(dense(x,m.U,m.b,true),m.W,m.d,false)
  if(out.length!==13||!out.every(Number.isFinite))throw Error('Invalid paired outputs')
  return out
}
export function scores(models,view){
  if(!view)return null
  const board=models.some(m=>m.G)?prepare(view.board):null
  const out=new Array(13).fill(0)
  for(const m of models){
    const z=forward(m,view.x,board)
    for(let j=0;j<13;j++)out[j]+=z[j]/models.length
  }
  return out
}
export const arms=['base','caravan','foundry','guild','line']
export function opening(q,v,purse='base'){
  if(!v)return 'base'
  if(q.mode==='draft')return 'wait'
  const p=arms.indexOf(purse)
  if(p<0)throw Error('Unknown reference')
  const j=+(v[1]>v[0])
  if(q.mode==='retain'&&(p===1||p===2))return v[j]>v[p-1]+q.margin?arms[j+1]:purse
  const future=q.mode==='commit'?0:Math.max(0,v[2],v[3])
  return v[j]>future+q.margin?arms[j+1]:'wait'
}
export function recruit(q,v,purse='base'){
  if(!v)return 'base'
  const j=v[3]>v[2]?3:2
  const p=arms.indexOf(purse)
  if(q.mode==='retain'&&p>=3&&! (v[j]>v[p-1]+q.margin))return purse
  return v[j]>q.margin?arms[1+j]:'base'
}
// The online caller passes a function, so an early commitment cannot
// inspect the later view even if the caller has already stored both.
export function play(q,first,later,purse='base'){
  const a=opening(q,first,purse)
  return a==='wait'?recruit(q,later(),purse):a
}
