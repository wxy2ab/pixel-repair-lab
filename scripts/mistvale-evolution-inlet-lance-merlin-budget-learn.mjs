// Fixed-price replay of previously verified prefixes. Do not expose an
// unfinished game's length, branches, moves, score or result to learning.
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {bins,caps,choose} from './mistvale-evolution-inlet-lance-merlin-student.mjs'

export const fresh=()=>({player:{},search:{},dry:0,cursor:0})
const slots=(c,b)=>bins(c).map(k=>Number(b.win)+'/'+k)
export function quote(s,c,b){
  const selected=choose(s.player,c)
  if(!c)return {selected,queue:[],explore:false}
  const keys=slots(c,b),explore=s.dry>=3
  function score(k){
    let bid=0
    for(const key of keys){
      const x=s.search[key]?.[k]
      bid+=(.65+(x?.hits??0))/(4+(x?.paid??0))
    }
    return bid/keys.length+.025*Number(k===selected)
  }
  const queue=caps.slice().sort((a,z)=>score(z)-score(a))
  if(explore){
    const k=caps[s.cursor%4]
    queue.unshift(...queue.splice(queue.indexOf(k),1))
  }
  return {selected,queue,explore}
}
export function pay(b,queue,execute){
  const cap=2*b.actions
  let best=b,spent=0,end=5,cut=null
  const episodes=[],hits=[]
  for(const k of queue){
    if(k>=end)continue
    const room=cap-spent
    if(!room)break
    const {y,count}=execute(k)
    if(!Number.isInteger(y.actions)||y.actions<1)throw Error('Missing bill')
    if(y.actions>room){cut={k,paid:room};spent=cap;break}
    if(!Number.isInteger(count)||count<1||count>k)throw Error('Invalid intervention count')
    spent+=y.actions
    episodes.push({k,count,y})
    if(count<k)end=count
    if(strict(best,y)){hits.push(k);best=y}
  }
  return {cap,spent,cut,episodes,hits,win:best.win}
}
function search(s,c,b,k,bill,hit){
  for(const key of slots(c,b)){
    const a=s.search[key]??={},r=a[k]??={paid:0,hits:0}
    r.paid+=bill/b.actions;r.hits+=+hit
  }
}
export function train(s,c,b,p,r){
  if(!c)return
  const seen=new Set()
  for(const {k,count,y} of r.episodes){
    const flip=+y.win- +b.win
    const reward=flip-.15*(+y.timeout- +b.timeout)+
      .09*(b.win&&y.win?+strict(b,y)- +strict(y,b):0)
    search(s,c,b,k,y.actions,strict(b,y))
    // A complete shorter game under a longer cap proves equivalence
    // of its unused suffix, but does not provide independent samples.
    for(const depth of count===k?[k]:caps.filter(t=>t>=count)){
      if(seen.has(depth))continue
      seen.add(depth)
      for(const key of bins(c)){
        const row=s.player[key]??={},t=row[depth]??={v:0,flips:0,mass:0}
        t.v+=reward;t.mass++;t.flips+=Math.abs(flip)
      }
    }
  }
  if(r.cut)search(s,c,b,r.cut.k,r.cut.paid,false)
  if(p.explore)s.cursor++
  s.dry=r.hits.includes(p.queue[0])?0:s.dry+1
}
export const totals=()=>({maps:0,offers:0,base:0,player:{wins:0,gains:0,lost:0,changed:0,better:0},ceiling:0})
export function collect(t,b,y,available,runs){
  t.maps++;t.offers+=+(available.length>1);t.base+=+b.win
  t.ceiling+=+(!b.win&&available.some(y=>y.win))
  const u=t.player
  u.wins+=+y.win;u.gains+=+(!b.win&&y.win);u.lost+=+(b.win&&!y.win)
  u.changed+=+(b.hash!==y.hash);u.better+=+strict(b,y)
  for(const [key,r] of Object.entries(runs)){
    const z=t[key]??={hit:0,again:0,gain:0,cap:0,spent:0,complete:0,cut:0}
    z.hit+=+!!r.hits.length;z.gain+=+(!b.win&&r.win);z.again+=Math.max(0,r.hits.length-1)
    z.cap+=r.cap;z.spent+=r.spent;z.complete+=r.episodes.length;z.cut+=+!!r.cut
  }
}
