// Browser-safe R4 decision. Neighbours are whole maps so two seats on a
// single terrain cannot provide two votes for a risky change.
export const choices=['west','ring','refuge']
const bounded=(n,cap)=>Math.max(0,Math.min(1,n/cap))
export function features(M,v){
  const s=M.v4Visible(v)
  if(s.round!==4||s.config.sides!==2||s.config.victory!=='leaders')return null
  const alive=s.units.filter(u=>u.hp>0&&!u.guard&&!u.z&&!u.transport&&(!u.side||!s.fog||M.explored(s,u)))
  const own=alive.filter(u=>!u.side),foes=alive.filter(u=>u.side)
  const leader=own.find(u=>u.type==='leader')
  if(!leader)return null
  const target=foes.find(u=>u.type==='leader'),team=own.filter(u=>u!==leader)
  const stock=s.bag.tailwind??0
  function arrival(units,goal){
    if(!goal)return []
    return units.map(u=>{
      const a=M.stats(u)
      return bounded((M.distance(u,goal)-a.reach)/Math.max(1,a.mp),6)
    }).sort((a,b)=>a-b)
  }
  const attack=arrival(team,target),danger=arrival(foes,leader)
  const near=team.filter(u=>M.distance(u,leader)<=3)
  return [Number(!!s.fog),Number(s.config.fog==='partial'),Number(s.config.mode==='city'),
    bounded(s.config.richness,4),bounded(s.config.size,5),bounded(stock,4),
    bounded(team.length,10),bounded(team.filter(u=>M.stats(u).reach>1).length,5),
    bounded(near.length,6),bounded(foes.length,10),Number(!!target),
    attack[0]??1,attack[3]??1,danger[0]??1,danger[1]??1,
    bounded(attack.filter(t=>t<1&&t*6<=stock+1).length,6)]
}
// The game sees gains relative to the reference player. Only the search
// may condition on a completed loss and a prepaid V13.12 prefix.
export function example(x,results,offset){
  const b=results.base
  const gains=choices.map(k=>Number(results[k].win)-Number(b.win))
  const rescue=choices.map(k=>Number(offset>=0&&!b.win&&results[k].win&&results[k].actions-offset<=b.actions))
  return {x,gains,rescue,lost:!b.win}
}
function distance(a,b){
  return a.reduce((s,t,j)=>s+(t-b[j])**2,0)
}
export function pick(model,x,retry=false){
  if(!x)return 'base'
  const neighbours=[]
  for(const pair of model){
    let best,dist=Infinity
    for(const t of pair){
      if(!t.x||(retry&&!t.lost))continue
      const d=distance(t.x,x)
      if(d<dist){dist=d;best=t}
    }
    if(best)neighbours.push({dist,best})
  }
  const local=neighbours.sort((a,b)=>a.dist-b.dist).slice(0,6)
  // A switch must still be profitable if we drop its best supporting
  // terrain. A failed search has no incumbent victory left to lose.
  let threshold=retry?-1:1,answer=retry?choices[0]:'base'
  for(const [j,k] of choices.entries()){
    const score=local.reduce((s,{best})=>s+(retry?best.rescue:best.gains)[j],0)
    if(score>threshold){threshold=score;answer=k}
  }
  return answer
}
