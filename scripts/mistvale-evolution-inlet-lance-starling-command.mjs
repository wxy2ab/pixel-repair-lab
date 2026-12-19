// Each ruleset has independent learning and recovery counters. The public
// player never receives a terminal, an action count or another seat's view.
import {activate,options} from './mistvale-evolution-inlet-lance-starling-contact.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
const blank=()=>Object.fromEntries(options.map(k=>[k,{n:0,gain:0,lost:0,time:0,hit:0,bill:0}]))
const group=()=>({play:{},search:{},maps:0,dry:0,explore:0})
export const create=()=>({leaders:group(),eliminate:group()})
const rules=f=>f.leaders?'leaders':'eliminate'
function contexts(f){
  return ['all','players/'+f.n,'exposed/'+Number(f.near>0),
    'flank/'+Number(f.fronts>=2||f.third),'target/'+Number(f.ready>0),
    'guard/'+Number(f.guards>=2)+'/crew/'+Number(f.crew>=10)]
}
function rate(table,keys,a,paid){
  let num=0,den=0
  for(const [i,key] of keys.entries()){
    const t=table[key]?.[a]
    if(!t)continue
    const weight=i===0?.45:.11
    if(paid){num+=weight*t.hit;den+=weight*t.bill}
    else{num+=weight*(t.gain-t.lost-.2*t.time);den+=weight*t.n}
  }
  return paid?(num+.4)/(den+2):(num-.55)/(den+6)
}
export function play(model,f){
  if(!f)return 'base'
  const s=model[rules(f)],keys=contexts(f)
  let out='base',top=.012
  for(const a of options){
    const score=rate(s.play,keys,a,false)
    if(score>top){top=score;out=a}
  }
  return out
}
export function queue(model,f,b){
  if(!f)return []
  const s=model[rules(f)],keys=contexts(f).map(k=>Number(b.win)+'/'+k)
  const sorted=options.slice().sort((a,z)=>rate(s.search,keys,z,true)-rate(s.search,keys,a,true))
  if(s.dry>=3){
    const start=s.explore%options.length
    const a=options[start]
    return [a,...sorted.filter(k=>k!==a)]
  }
  return sorted
}
export const driver=(build,model)=>activate(build,model,play)
export function learn(model,f,b,results,initial){
  if(!f)return
  if(options.some(a=>!results[a])||!options.includes(initial))throw Error('Incomplete counterfactuals')
  const s=model[rules(f)]
  if(s.dry>=3)s.explore++
  s.dry=strict(b,results[initial])?0:s.dry+1
  s.maps++
  for(const k of contexts(f)){
    const play=s.play[k]??=blank()
    const search=s.search[Number(b.win)+'/'+k]??=blank()
    for(const a of options){
      const q=play[a],z=search[a],y=results[a]
      q.n++;q.gain+=+(!b.win&&y.win);q.lost+=+(b.win&&!y.win);q.time+=+y.timeout- +b.timeout
      z.hit+=+strict(b,y);z.bill+=Math.min(6,y.actions/b.actions)
    }
  }
}
export function replay(b,results,order){
  const cap=b.actions*2
  let spent=0,best=b
  const path=[],hits=[]
  for(const a of order){
    if(spent>=cap)break
    const y=results[a],bill=Math.min(y.actions,cap-spent)
    spent+=bill
    path.push({a,bill,done:bill===y.actions})
    if(bill<y.actions)break
    if(strict(best,y)){best=y;hits.push(a)}
  }
  return {cap,spent,path,hits}
}
