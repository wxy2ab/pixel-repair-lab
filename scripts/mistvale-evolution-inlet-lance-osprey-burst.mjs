// A second hazard model for contacts outside visible one-move reach.
// The actor has no access to attack histories, future labels or opponents' bags.
import {predict} from './mistvale-evolution-inlet-lance-osprey-risk.mjs'
export const threshold=.055
export function features({r,k,x,free}){
  if(x.length!==27||x[1]!==0||!Number.isInteger(r)||r<2||!Number.isInteger(k)||k<0||
    k>=2+x[19]||![0,1].includes(free))throw Error('Invalid pre-contact view')
  const t=Math.min(3,(r+k/(2+x[19]))/6)
  const waves=[.5,1,1.5,2].map(c=>Math.max(0,1-Math.abs(t-c)*2))
  const near=Math.max(0,2-x[14])
  return [1,x[4],x[5],x[6],x[13],near,x[15],x[16],x[17],x[18],x[19],x[20],
    x[21],x[22],x[23],x[26],free,k/(1+x[19]),Math.log1p(r),...waves,
    near*x[18],x[13]*x[20],x[13]*(1-x[4])]
}
export const eligible=t=>t.r>=2&&t.x[1]===0
export function chance(net,t){
  if(!eligible(t))return null
  return predict(net,features(t))[1]
}
export function alert(net,t){
  const p=chance(net,t)
  return p!==null&&p>=threshold?p:null
}
