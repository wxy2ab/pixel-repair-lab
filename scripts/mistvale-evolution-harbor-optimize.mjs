// Only for improving an already completed game. A label includes the
// realized first assault in that anchor, never an outcome of a new plan.
import {improve} from './mistvale-evolution-toll-learn.mjs'
export const older=['draft','save','supply','focus6','split6','focus7','split7','shield','wait','toll','left','right']
export const extra=['forward','surge','rampart','forest','salvo','muster']

export function anchor(g,event){
  if(g.original.hash!==event.hash)throw Error('Foreign anchor')
  const first=event.first??'none',six=event.six,hit=event.in,shot=event.out
  return {index:g.index,players:g.players,open:!g.town,fog:g.fog,won:g.original.win,
    first,saved:!!six&&six.cash>=175,cover:!!six?.guards,
    shot:!shot?'none':shot.killed?'kill':'survived',
    loss:!hit?'none':hit.killed?'fatal':'survived',
    rush:!!hit&&hit.round<=7&&hit.refills>0,repeat:!!hit&&hit.same>1,
    paired:(g.six?.change.partners??0)>=2}
}

export function example(g,event){
  const x=anchor(g,event),labels={}
  for(const t of g.cards){
    if(!older.includes(t.name)&&!extra.includes(t.name))continue
    if(t.name in labels)throw Error('Repeated treatment')
    labels[t.name]={improved:improve(g.original,t),win:t.win,actions:t.actions}
  }
  return {x,labels}
}

// The marginal gain of a second proposal can differ from its overall
// success rate. Compare arms on prior boards where the first plan failed.
// Smooth sparse observations toward all completed matches of that outcome.
export function propose(history,x,available,failed=[],mode='context'){
  if(history.some(t=>t.x.index>=x.index))throw Error('Future batch in ranking')
  const rows=history.filter(t=>t.x.won===x.won)
  const rank=[]
  for(const name of available){
    if(failed.includes(name))continue
    let n=0,hits=0,total=0,good=0
    for(const t of rows){
      const y=t.labels[name]
      if(!y)continue
      total++
      good+=Number(y.improved)
      if(mode==='past')continue
      if(mode==='context'&&failed.some(k=>t.labels[k]?.improved))continue
      const a=t.x
      let w=(a.open===x.open?1:.15)*(a.players===x.players?1:.32)
      if(mode==='context'){
        w*=a.first===x.first?1:.63
        w*=a.shot===x.shot?1:.7
        w*=a.loss===x.loss?1:.74
        w*=a.fog===x.fog?1:.9
        w*=a.rush===x.rush?1:.8
        w*=a.repeat===x.repeat?1:.83
        w*=a.saved===x.saved?1:.9
        w*=a.cover===x.cover?1:.93
        w*=a.paired===x.paired?1:.93
      }
      n+=w
      hits+=w*y.improved
    }
    const prior=(good+1)/(total+6)
    rank.push({name,total,good,n,hits,value:(hits+4*prior)/(n+4)})
  }
  return rank.sort((a,b)=>b.value-a.value)
}
export function attempt(history,sample,allowed,mode,limit=2){
  const {x,labels}=sample
  const menu=allowed.filter(k=>Object.hasOwn(labels,k))
  const path=[]
  let actions=0
  while(path.length<limit&&path.length<menu.length){
    const arm=mode==='fixed'?menu[path.length]:propose(history,x,menu,path,mode)[0].name
    const r=labels[arm]
    path.push(arm)
    actions+=r.actions
    if(r.improved)return {path,actions,success:true}
  }
  return {path,actions,success:false}
}
