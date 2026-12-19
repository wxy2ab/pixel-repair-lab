// Paired differences by whole maps. Draws/timeouts remain in the denominator.
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {contrast} from './mistvale-evolution-inlet-lance-sentry-stats.mjs'
import {entries} from './mistvale-evolution-inlet-lance-starling-policy.mjs'

export function pack(rows,cap,spent){
  let rescued=0,polished=0,again=0
  for(const r of rows){
    const hits=r.hits??r.steps
    if(!Number.isInteger(hits)||hits<0)throw Error('Invalid step count')
    rescued+=+(!r.b.win&&hits>0)
    polished+=+(r.b.win&&hits>0)
    again+=Math.max(0,hits-1)
  }
  return {hits:rescued+polished,rescued,polished,again,spent,cap}
}
export function outcome(parents,plans,ys,harbor){
  // For reporting only, never feed this score back into the learner.
  let possible=0,rescues=0
  const play={}
  for(const [k,{incumbent,b}] of parents.entries()){
    const good=Object.values(ys[k]).some(t=>strict(b,t))
    possible+=+good;rescues+=+(good&&!b.win)
    const decisions={...plans[k],base:'base',harbor:harbor[k]}
    for(const [key,a] of Object.entries(decisions)){
      const y=ys[k][a],t=play[key]??={wins:0,saved:0,lost:0,timeout:0,changed:0}
      t.wins+=+y.win;t.saved+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win)
      t.timeout+=+y.timeout;t.changed+=+(y.hash!==b.hash)
    }
  }
  return {possible,rescues,play}
}
const sum=(a,f)=>a.reduce((s,t)=>s+f(t),0)
export function report(all){
  if(!all.length)return null
  const total=(group,key)=>entries(Object.keys(all[0][group][key]),a=>sum(all,t=>t[group][key][a]))
  const many=group=>entries(Object.keys(all[0][group]),key=>total(group,key))
  const search=many('search'),play=many('play')
  const delta=(a,b,group,what)=>contrast(all.map(t=>t[group][a][what]-t[group][b][what]))
  return {maps:all.length,seats:sum(all,t=>t.n),possible:sum(all,t=>t.possible),rescues:sum(all,t=>t.rescues),
    search,play,sharedVsSerial:delta('share','serial','search','hits'),
    pricedVsShared:delta('price','share','search','hits'),playVsKeep:delta('auto','keep','play','wins'),
    pricedVsOld:search.previous?delta('price','previous','search','hits'):null}
}
