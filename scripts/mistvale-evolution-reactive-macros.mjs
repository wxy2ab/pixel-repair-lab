// Mutate sustained decisions, not just one order. A genome consists of
// four independent choices: positioning, recruitment, economy, exchanges.
// Every choice is made again on the current public observations.
export const sizes=[5,6,5,4]
const starts=[
  [1,1,1,1],[2,2,0,2],[3,0,2,3],[0,3,3,1],[4,4,4,0],[1,5,0,3]
]
export function macro([axis,army,town,duel]){
  return function pick(kind,plans){
    const find=f=>Math.max(0,plans.findIndex((p,i)=>i>0&&f(p.x,p.name,p.plan?.actions[0])))
    const best=f=>{
      let j=0,high=-Infinity
      for(let i=1;i<plans.length;i++){
        const n=f(plans[i].x,plans[i].name)
        if(n>high){high=n;j=i}
      }
      return j
    }
    if(kind==='edit-axis'){
      if(axis===1)return find((x,n)=>n==='concentrate'&&x.span===1&&x.visible&&x.ready>=2)
      if(axis===2)return find((x,n)=>n==='concentrate'&&x.span===3&&x.near>5)
      if(axis===3)return find((x,n)=>n==='redirect'&&x.span===3&&x.ready>=2)||
        find((x,n)=>n==='concentrate'&&x.span===1&&x.visible)
      if(axis===4)return best((x,n)=>x.span===1&&x.ready>=2&&x.visible?
        3*x.region-x.guarded-x.near+(n==='redirect'?2:0):-Infinity)
    }
    if(kind==='edit-army'){
      if(army<=4)return find((x,n)=>n===['','force','speed','guard','saving'][army])
      if(army===5)return best(x=>x.reach>=3?2*x.reach+.1*x.power+.4*x.mp-.08*x.cost:-Infinity)
    }
    if(kind==='edit-capital'&&town){
      const index=best(x=>town===1?(x.yield_gem??0):town===2?(x.yield_gold??0):
        town===3?x.saving+(x.yield_wood??0):x.reserve)
      if(index)return index
    }
    if(kind==='edit-upgrade'&&town){
      if(town===1)return find((x,n,a)=>n==='branch'&&a.type==='market'&&a.branch===2)
      if(town===2)return find((x,n,a)=>n==='branch'&&a.branch===2)
      if(town===3)return find((x,n,a)=>n==='branch'&&a.branch===1)
      if(town===4)return find((x,n,a)=>n==='branch'&&x.saving>=0)
    }
    if(kind==='edit-levelHero'&&town===2)return find((x,n,a)=>a.method==='resources'&&x.reserve>=x.price)
    if(kind==='edit-promote'&&town===3)return find(x=>x.powerGain>0&&x.reachGain>=0)
    if(kind==='edit-strike'&&duel){
      if(duel===1)return find(x=>x.lord&&(x.gain>=0||x.kill>.5)&&x.loss<=.25)
      if(duel===2)return best(x=>x.lord&&x.loss<.65?x.kill*100+x.dealt-x.taken*.25:-Infinity)
      if(duel===3)return find(x=>x.gain>0&&x.loss<=.1&&(x.lord||x.kill>=.65))
    }
    return 0
  }
}

const clip=x=>Math.min(1,Math.max(-1,x))
export function reward(base,t){
  if(t.win)return 1
  if(t.duplicate)return -.35
  return .13*clip((t.turns-base.turns)/7)+.08*clip((t.attacks-base.attacks)/18)+
    .08*clip((t.attrition-base.attrition)/6)+.05*clip(t.share-base.share)
}
const all=sizes.reduce((rows,n)=>rows.flatMap(a=>Array.from({length:n},(_,k)=>a.concat(k))),[[]]).slice(1)
const id=a=>a.join('')
export function nextGenome(histories,index){
  const local=histories[index],used=new Set(local.map(t=>id(t.genome)))
  const first=starts[index%starts.length]
  if(!used.size)return [...first]
  const bank=histories.flat()
  const evidence=sizes.map((n,i)=>Array.from({length:n},(_,v)=>{
    const subset=bank.filter(t=>t.genome[i]===v)
    const own=local.filter(t=>t.genome[i]===v)
    const sum=a=>a.reduce((s,t)=>s+t.reward,0)
    const average=(sum(subset)+2*sum(own))/(5+subset.length+2*own.length)
    return average+.16/Math.sqrt(subset.length+1)+.15/Math.sqrt(own.length+1)
  }))
  const elite=local.toSorted((a,b)=>b.reward-a.reward)[0].genome
  let best,high=-Infinity
  for(const genome of all){
    if(used.has(id(genome)))continue
    const distance=genome.filter((v,i)=>v!==elite[i]).length
    const adjacent=local.length%3===2
    const diversity=local.reduce((min,t)=>Math.min(min,genome.filter((v,i)=>v!==t.genome[i]).length),4)
    const value=genome.reduce((s,v,i)=>s+evidence[i][v],0)+
      (adjacent?(distance===1?1:0):.09*diversity)
    if(value>high){high=value;best=genome}
  }
  if(!best)throw Error('Strategy space exhausted')
  return [...best]
}
