// Browser-only entry. Public feature vectors are supplied by the host.
// Neither the game engine nor replay readers are needed for inference.
import {choose,risk} from './mistvale-evolution-inlet-avenue-policy.mjs'
import {likelihood,sites} from './mistvale-evolution-inlet-avenue-sites.mjs'

export const schema=Object.freeze({
  invest:'round players team cash',
  x:'round players full fog city size rich actions first capital team cash gold income visible ranged heal free approach gap',
  stats:'walls medics powerNow market academy far quick shelteredBack restoredWall',
  metrics:'failed bodies clear traded left used free cost paid cash liquid guards medics shots hp screened sustained speed healing power',
  avenue:'found known eta lead confirmed guessed pressure hostile visible lord ours theirs choke exposed vulnerable unhealed backed advantage fast',
  intent:'out behind farthest enemyOut closing raiders remote front danger'
})
const fields=Object.fromEntries(Object.entries(schema).map(([k,v])=>[k,v.split(' ')]))
function copy(name,source){
  const out={}
  for(const k of fields[name]){
    const v=source?.[k]
    if(!Number.isFinite(v))throw TypeError('Invalid '+name+'.'+k)
    out[k]=v
  }
  return out
}
// Odd-column offset coordinates on the single surface layer.
const hex={distance(a,b){
  const q=a.x-b.x,r=a.y-(a.x>>1)-b.y+(b.x>>1)
  return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
}}
export function project(t){
  const {rule,race,field,zone}=t
  const invest=copy('invest',t.invest),x=copy('x',t.enlist?.x),stats=copy('stats',t.enlist?.stats)
  if(!['leaders','eliminate'].includes(rule)||!Number.isInteger(race)||race<0||race>5||
    invest.round!==1||x.round!==5||invest.players!==x.players||![2,3,4].includes(x.players)||
    !Number.isInteger(x.actions)||x.actions<1)throw RangeError('Expected a limited turn-five position')
  const {w,h}=field??{}
  if(!Number.isSafeInteger(w)||w<1||!Number.isSafeInteger(h)||h<1||
    !Array.isArray(field.rivals)||field.rivals.length!==x.players-1||
    !Array.isArray(zone)||zone.length>12)throw RangeError('Invalid public map geometry')
  function point({x,y}){
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=w||y<0||y>=h)
      throw RangeError('Public position outside the board')
    return {x,y}
  }
  const home=point(field.home),rivals=field.rivals.map(point)
  rivals.sort((a,b)=>hex.distance(home,a)-hex.distance(home,b)||a.x-b.x||a.y-b.y)
  const offers={}
  for(const arm of ['guild','line'])offers[arm]={metrics:copy('metrics',t.offers?.[arm]?.metrics)}
  return {rule,race,invest,enlist:{x,stats},offers,avenue:copy('avenue',t.avenue),
    intent:copy('intent',t.intent),zone:zone.map(point),field:{w,h,home,rivals}}
}
export function client(weights){
  const {timing,guarded,aim}=weights
  function decide(input){
    const t=project(input),intent=likelihood(aim,t)
    return {arm:choose({timing,guarded},t,'guarded'),chance:risk(timing,t),
      intent,sites:sites(hex,t.field,t.zone,intent)}
  }
  return Object.freeze({schema,decide})
}
