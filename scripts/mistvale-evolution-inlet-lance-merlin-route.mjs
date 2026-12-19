// Pure portable routing. Logged outcomes are only used by the learner.
export const options=['cover','push','follow']
export function contexts(c){
  const role=c.chief?'chief':c.wall?'wall':c.back?'back':c.fast?'fast':'other'
  return ['all','size/'+c.n,'goal/'+c.goal,'role/'+role,'contact/'+Number(c.foes>0),
    'timing/'+Number(c.round<=6),'cover/'+Number(c.guards>0||c.ground>0),
    'risk/'+Number(c.fall>.2)+'/'+Number(c.fire3>.5),'shared/'+c.both]
}
export function unique(c){
  return c.both?['cover','follow']:options.slice()
}
export function rate(table,keys,a,paid){
  let score=0
  for(const [i,k] of keys.entries()){
    const row=table[k]?.[a]
    const value=paid?(row?.value??0)+.45:
      (row?.value??0)-.38*Math.sqrt(row?.changes??0)
    score+=(i===0?.32:.085)*value/((row?.mass??0)+(paid?3:10))
  }
  return score
}
export function play(table,c){
  const keys=contexts(c)
  let best=.009,arm='keep'
  for(const a of unique(c)){
    const p=rate(table,keys,a,false)
    if(p>best){best=p;arm=a}
  }
  return arm
}
