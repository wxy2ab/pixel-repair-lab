// Matched potential outcomes. Each arm is trained on exactly the offers
// on which it is legal. The public rule can leave the original plan intact.
export const roles=['archer','striker','medic']
export const arms=['joint','solo']
function fields(x){
  const role=x.archer?'archer':x.role
  if(!roles.includes(role))throw Error('Unknown duty')
  return [role,role+'/move/'+x.changed,role+'/kill/'+Number(x.kill>=.5),role+'/size/'+x.players]
}
export function possible(x,arm){
  return arm==='joint'||arm==='solo'&&!!x.changed
}
export function features(pick){
  const {archer,kill,changed,players}=pick.x
  return {role:pick.role,archer,kill,changed,players}
}
export function moment(model,x,k){
  if(!possible(x,k))return {gain:0,edge:0,seen:0}
  const [role,...keys]=fields(x),t=model[k]
  const r=t[role]??{n:0,net:0,flips:0}
  // Pool within duty. A class with two swings in opposite directions
  // has more downside than a class where nothing changed.
  const base=r.net/(r.n+10)
  let gain=base,weight=1
  for(const key of keys){
    const a=t[key]
    if(!a)continue
    const w=a.n/(a.n+20)
    gain+=w*(a.net+12*base)/(a.n+12)
    weight+=w
  }
  gain/=weight
  const penalty=.6*Math.sqrt(1+r.flips)/(10+r.n)
  return {gain,edge:gain-penalty,seen:r.n}
}
export function decide(model,x){
  let best=0,pick=false
  for(const k of arms){
    const {edge}=moment(model,x,k)
    if(edge>best){pick=k;best=edge}
  }
  return pick
}
export function update(model,{x,base,k,win}){
  if(!possible(x,k)||typeof base!=='boolean'||typeof win!=='boolean')throw Error('Bad matched pair')
  const delta=Number(win)-Number(base)
  for(const name of fields(x)){
    const t=model[k][name]??={n:0,net:0,flips:0}
    t.n++;t.net+=delta;t.flips+=Math.abs(delta)
  }
}
export const empty=()=>({joint:{},solo:{}})
