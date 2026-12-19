// The opening table is safe for real play. Fit it from paired native
// games only and isolate opponent profiles. No game ids in either model.
export const experts=['surge','salvo','rampart','watch','march']
export function opening(policy,x,domain){
  if(policy?.domain!==domain||!x.open||x.victory!=='leaders')return 'base'
  const name=policy.cells?.[x.players+'/'+Number(x.fog)]?.name
  return experts.includes(name)?name:'base'
}
const trained=(domain,history,index)=>{
  if(!domain||history.some(t=>t.domain!==domain||t.index>=index))
    throw Error('Incompatible opponent or future example')
}
export function fit(domain,history,index){
  trained(domain,history,index)
  const cells={}
  for(const players of [2,3,4])for(const fog of [false,true]){
    const sample=history.filter(t=>t.players===players)
    const options=experts.map(name=>{
      let weight=0,gain=0,harm=0,early=0,late=0
      for(const t of sample){
        const w=t.fog===fog?1:.45
        const pair=t.arms[name]
        weight+=w
        gain+=w*pair.net
        harm+=w*pair.time
        if(t.index<index-3)early+=pair.net
        else late+=pair.net
      }
      // Do not use single-batch wins as a deployment criterion. Both
      // windows must have positive net wins. A new timeout has a cost.
      const score=(gain-Math.max(0,harm))/(weight+10)
      return {name,score,early,late,eligible:early>0&&late>0&&harm<=1&&score>.025}
    }).sort((a,b)=>b.score-a.score)
    cells[players+'/'+Number(fog)]={name:options.find(a=>a.eligible)?.name??'base',options}
  }
  return {domain,through:index-1,cells}
}

// Offline scheduling may inspect the completed *anchor*. Labels for the
// proposed continuations appear only after trying the selected option.
export function features(t){
  const a=t.contact.base,r=t.results.base
  return {index:t.index,players:t.players,fog:t.fog,won:r.win,first:a.first,
    instant:!!a.out?.killed,dead:!!a.in?.killed,rapid:!!a.in?.refills,repeat:(a.in?.same??0)>1,
    sudden:(a.in?.prior?.direct??1)===0,late:(a.out?.round??99)>7,liquid:(a.six?.cash??0)>=175}
}
export function trainRow(t,domain){
  const a=t.results.base
  const arms={}
  for(const name of experts){
    const v=t.results[name]
    const good=v.win&&(!a.win||v.rounds<=a.rounds&&v.losses<=a.losses&&
      (v.rounds<a.rounds||v.losses<a.losses))
    arms[name]={good,net:+v.win-Number(a.win),time:+v.timeout-Number(a.timeout)}
  }
  return {domain,...features(t),arms}
}
export function rank(history,domain,x,failed=[],mode='joint'){
  trained(domain,history,x.index)
  const options=[]
  for(const name of experts){
    if(failed.includes(name))continue
    let total=0,n=0,success=0,count=0
    for(const t of history){
      if(t.won!==x.won)continue
      const y=t.arms[name]
      count++;total+=+y.good
      if(mode==='history'||failed.some(k=>t.arms[k].good))continue
      let w=(x.players===t.players?1:.20)*(x.fog===t.fog?1:.68)
      for(const key of ['first','instant','dead','rapid','repeat','sudden','late','liquid'])
        if(x[key]!==t[key])w*=.82
      success+=w*y.good
      n+=w
    }
    const prior=(1+total)/(5+count)
    options.push({name,value:(success+3*prior)/(n+3)})
  }
  return options.sort((a,b)=>b.value-a.value)
}
export function search(history,domain,x,attempt,mode='joint'){
  const tried=[]
  for(let i=0;i<2;i++){
    const arm=mode==='fixed'?experts[i]:rank(history,domain,x,tried,mode)[0].name
    tried.push(arm)
    if(attempt(arm))return {tried,success:true}
  }
  return {tried,success:false}
}
