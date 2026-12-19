// Portable correction for the three proximity counts on a public board.
// No IDs, future orders, hidden opponent holdings or archived inputs.
import {point,distance} from './mistvale-evolution-inlet-tide-field.mjs'
export const keys=['enemy_shielded','enemy_restored','enemy_supported']
export function teams(M,v){
  const s=M.v4Visible(v),{w,h}=M.mapOf(s),units=[]
  let lord=false
  for(const u of s.units){
    if(u.hp<=0||u.z||u.transport||u.guard||u.x<0||u.y<0||u.x>=w||u.y>=h||s.fog&&!M.explored(s,u))continue
    if(!u.side){
      if(u.type==='leader')lord=true
      continue
    }
    const r=M.stats(u),role=M.formation(u)
    units.push({side:u.side,cell:u.y*w+u.x,front:role==='armor'||role==='line',bow:r.reach>=2,heal:r.heal>0})
  }
  return lord?{w,units}:null
}
export function audit({w,units}){
  const initial=()=>Object.fromEntries(keys.map(k=>[k,0]))
  const merged=initial(),same=initial(),disputed=[]
  for(const u of units){
    const close=units.filter(v=>v!==u&&distance(point(v.cell,w),point(u.cell,w))<=2)
    function count(k,field){
      const candidates=close.filter(q=>q[field])
      if(!candidates.length)return
      merged[k]++
      if(candidates.some(q=>q.side===u.side))same[k]++
      else disputed.push({k,unit:[u.side,u.cell],across:candidates.map(q=>[q.side,q.cell])})
    }
    if(u.bow)count(keys[0],'front')
    if(u.front)count(keys[1],'heal')
    count(keys[2],'heal')
  }
  return {merged,same,disputed}
}
export function corrected(x,team){
  if(!team&&!x)return null
  if(!team||!x)throw Error('Mismatched public observer')
  const {merged,same}=audit(team)
  if(keys.some(k=>x[k]!==merged[k]))throw Error('Incompatible public feature schema')
  return {...x,...same}
}
