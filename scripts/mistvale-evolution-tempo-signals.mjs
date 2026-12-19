// Shared by the small online policy and the searcher. Only the observation
// at the decision is passed here. No map hash, seat, turn of defeat or sibling.
export const families={deployment:['muster'],exchange:['safer'],guard:['joint','solo'],rear:['march','group']}
export function signals(k,x){
  const size='players/'+x.players, fog='fog/'+Number(!!x.fog)
  if(k==='muster'){
    // A pressure distribution is a reason to prepare. It is never a route.
    const intent=x.press>=.5?'press':x.elsewhere>x.press&&x.elsewhere>=.25?'divert':
      x.probe>=.2||x.press>=.2?'probe':'uncertain'
    const role=x.screen?'screen':x.medic?'medic':x.archer?'range':x.decoy?'decoy':'strike'
    const backup=x.pair&&x.ahead>=0?'ready':x.isolation>1||x.help<2?'alone':'late'
    return [size,fog,'intent/'+intent,'role/'+role,'support/'+backup,'formation/'+intent+'/'+backup,
      'cover/'+Math.sign(x.cover),'other/'+Number(x.aux>x.press),'force/'+Number(x.balance>=1),
      'screen/'+Math.sign(x.deltaFront),'reach/'+Number(x.advance>0)]
  }
  if(k==='safer')return [size,fog,'role/'+(x.archer?'range':x.line?'line':'other'),
    'risk/'+Number(x.death>.15),'hold/'+x.baseHold,'advance/'+Math.sign(x.forwardDelta),
    'terrain/'+Math.sign(x.coverDelta),'kill/'+Number(x.kill>.5),'trade/'+Math.sign(x.immediateDelta)]
  if(k==='joint'||k==='solo')return [size,fog,'archer/'+x.archer,'shield/'+x.shield,
    'move/'+x.changed,'threat/'+Number(x.pressure>=25),'wounded/'+Number(x.hp<.6),
    'redirect/'+Math.sign(x.shift),'price/'+Math.sign(x.attack),'save/'+Number(x.safer>0),
    'reach/'+x.reach,'kill/'+Number(x.kill>.5)]
  if(k==='march'||k==='group')return [size,fog,'flank/'+x.flank,'screen/'+Number(x.guard>0),
    'support/'+Number(x.balance>1),'delay/'+Math.floor(x.delay),'enemy/'+Number(x.foes>x.n)]
  throw Error('Unknown strategy')
}
export function point(s,k){
  if(k==='muster')return s.deploy
  if(k==='safer')return s.early
  if(k==='joint'||k==='solo')return s.x
  return s.late
}
// Estimate P(original win), P(rescue | loss), P(drop | win) separately.
// Budgeted trial selection changes the class balance of the last two.
// Estimate the first from ALL prior offers, even ones that were not tried.
export function conditional(table,keys,field,prior,strength){
  const root=table.all
  const mean=((root?.[field]??0)+strength*prior)/((root?.n??0)+strength)
  let sum=0,weight=0
  for(const key of keys){
    const t=table[key]
    if(!t)continue
    const w=t.n/(t.n+8)
    sum+=w*(t[field]/t.n-mean)
    weight+=w
  }
  return mean+sum/(1+weight)
}
export function forecast(policy,k,x){
  const p=policy[k]
  if(!p||!p.loss.all||!p.win.all)return {gain:0,save:.2,drop:.2}
  const keys=signals(k,x)
  const base=conditional(p.offers,keys,'won',1/x.players,6)
  const save=conditional(p.loss,keys,'flip',.2,5)
  const drop=conditional(p.win,keys,'flip',.2,5)
  return {gain:(1-base)*save-base*drop,save,drop}
}
export function decide(policy,family,x){
  let best=0,arm=false
  for(const k of families[family]){
    if(k==='solo'&&!x.changed)continue
    const {gain}=forecast(policy,k,x)
    if(gain>best){arm=k;best=gain}
  }
  return arm
}
