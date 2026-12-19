import {rate,contexts,options,unique,play} from './mistvale-evolution-inlet-lance-merlin-route.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'

export function create(){return {player:{},search:{},dry:0,explore:0,steps:0}}
const bins=(ctx,b)=>contexts(ctx).map(k=>Number(b.win)+'/'+k)
export function plan(s,c,b){
  if(!c)return {arm:'keep',queue:[],explore:false}
  const arm=play(s.player,c),keys=bins(c,b),explore=s.dry>=3
  const score=a=>rate(s.search,keys,a,true)+.04*Number(a===arm)
  const queue=unique(c).sort((a,z)=>score(z)-score(a))
  if(explore){
    const a=unique(c)[s.explore%queue.length]
    queue.unshift(...queue.splice(queue.indexOf(a),1))
  }
  return {arm,queue,explore}
}
function add(table,keys,a,value,mass,changes=0){
  for(const key of keys){
    const t=table[key]??={}
    const u=t[a]??={value:0,mass:0,changes:0}
    u.value+=value;u.mass+=mass;u.changes+=changes
  }
}
// The arena pays for every distinct experiment. Duplicate histories do
// not become additional independent evidence for the same movement.
export function update(s,c,b,p,ys){
  if(!c)return
  const rows=unique(c)
  if(!b.actions||rows.some(a=>!ys[a]?.actions)||p.queue.length!==rows.length||
     new Set(p.queue).size!==rows.length||p.queue.some(a=>!rows.includes(a)))
    throw Error('Partial action panel')
  if(p.explore)s.explore++
  s.dry=strict(b,ys[p.queue[0]])?0:s.dry+1;s.steps++
  for(const a of rows){
    const y=ys[a],switches=+y.win- +b.win
    const reward=switches-.18*(+y.timeout- +b.timeout)+
      .07*(y.win&&b.win?+strict(b,y)- +strict(y,b):0)
    add(s.player,contexts(c),a,reward,1,Math.abs(switches))
    add(s.search,bins(c,b),a,+strict(b,y),Math.max(.2,Math.min(5,y.actions/b.actions)))
  }
}
export function spend(b,ys,queue){
  const cap=2*b.actions
  let best=b,spent=0
  const tried=[],hits=[]
  for(const arm of queue){
    const y=ys[arm],room=cap-spent
    if(!room)break
    const bill=Math.min(y.actions,room)
    spent+=bill
    if(bill<y.actions)break
    tried.push(arm)
    if(strict(best,y)){best=y;hits.push(arm)}
  }
  return {cap,spent,tried,hits,win:best.win}
}
