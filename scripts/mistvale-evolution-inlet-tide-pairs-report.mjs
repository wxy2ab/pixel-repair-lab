// Descriptive same-seat contrasts. No selection, no rollouts, no
// allocation of different counterfactuals to different folds.
import {digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,root} from './mistvale-evolution-inlet-tide-pairs.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
const count=(a,f)=>a.filter(f).length
const hist=(a,key)=>Object.fromEntries([...Map.groupBy(a,key)].map(([k,v])=>[k,v.length]))
const id=t=>t.i+'/'+t.seat
const names=['guild','line']
export function contrast(pairs){
  const n=f=>count(pairs,([a,b])=>f(a,b))
  return {n:pairs.length,initial:n(a=>a.win),final:n((a,b)=>b.win),
    rescued:n((a,b)=>!a.win&&b.win),lost:n((a,b)=>a.win&&!b.win),
    shared:n((a,b)=>a.win&&b.win),missed:n((a,b)=>!a.win&&!b.win),
    polished:n((a,b)=>a.win&&improves(a,b)),worse:n((a,b)=>b.win&&improves(b,a)),
    timeoutIn:n((a,b)=>!a.timeout&&b.timeout),timeoutOut:n((a,b)=>a.timeout&&!b.timeout),
    repeated:n((a,b)=>a.hash===b.hash)}
}
function outcome(t,z,a){return t.byArm[z.labels[a].label].y}
function pairStats(rows,initial,current,arm){
  return contrast(rows.map(t=>[outcome(t,t.contexts[initial],current),outcome(t,t.contexts[1],arm)]))
}
function execution(rows,index,a){
  const arms=rows.map(t=>t.contexts[index].labels[a]),hero=a==='guild'
  const realized=q=>hero?q.heroes:q.troops
  return {changed:hist(arms,q=>q.diff?.round??'none'),controllerPurchase:count(arms,realized),
    anyPurchase:count(arms,q=>hero?q.actual.heroes:q.actual.units),
    total:arms.reduce((n,q)=>n+realized(q),0)}
}
function compare(rows){
  return Object.fromEntries(names.map(a=>[a,{
    otherOpening:pairStats(rows,0,a,a),sameOpening:pairStats(rows,1,'continue',a),
    ordinary:execution(rows,0,a),economic:execution(rows,1,a)
  }]))
}
function examples(rows){
  return rows.map(t=>{
    const {i,seat,side,pair,rule,players,contexts}=t
    const route=z=>{
      const {opening,observed:{x,preview},labels}=z
      const outcomes=Object.fromEntries(Object.keys(labels).map(a=>{
        const {win,timeout,rounds,losses}=outcome(t,z,a)
        return [a,{win,timeout,rounds,losses}]
      }))
      return {opening,gold:x.gold,free:x.free,preview,outcomes}
    }
    return {i,seat,side,pair,rule,players,contexts:contexts.map(route)}
  })
}
export function analyze(rows){
  const focus=rows.filter(t=>t.contexts.length===2)
  const split=f=>Object.fromEntries([...Map.groupBy(focus,f)].map(([k,group])=>[k,compare(group)]))
  const labels=t=>t.contexts[1].labels
  const extra=t=>names.map(k=>t.byArm[labels(t)[k].label].y)
  const old=t=>['base','guild','line','caravan','foundry'].map(k=>t.byArm[k].y)
  const recovery=t=>extra(t).some(y=>y.win)&&!outcome(t,t.contexts[1],'continue').win
  const improvement=t=>extra(t).some(y=>y.win&&old(t).some(b=>b.win)&&
    !old(t).some(b=>b.win&&b.rounds<=y.rounds&&b.losses<=y.losses))
  const strict=t=>extra(t).some(y=>y.win&&old(t).some(b=>b.win&&improves(b,y)&&!old(t).some(o=>improves(b,o))))
  const change=t=>names.some(a=>outcome(t,t.contexts[0],a).win!==outcome(t,t.contexts[1],a).win)
  const opposite=t=>names.every(a=>outcome(t,t.contexts[0],a).win!==outcome(t,t.contexts[1],a).win)&&
    outcome(t,t.contexts[0],'guild').win!==outcome(t,t.contexts[0],'line').win
  const oldWin=t=>old(t).some(y=>y.win)
  return {n:focus.length,openings:hist(focus,t=>t.contexts[1].opening),focus:compare(focus),
    byRule:split(t=>t.rule),bySize:split(t=>t.players),
    byRoom:split(t=>t.contexts[1].observed.x.free?'free':'full'),
    guildToLine:pairStats(focus,1,'guild','line'),
    changedAtLeastOne:focus.filter(change).map(id),preferenceReversed:focus.filter(opposite).map(id),
    economicLossRescued:focus.filter(recovery).map(id),oldSolved:count(focus,oldWin),
    newSolved:focus.filter(t=>!oldWin(t)&&extra(t).some(y=>y.win)).map(id),
    expandsFrontier:focus.filter(improvement).map(id),beatsOldFrontier:focus.filter(strict).map(id),
    comparison:examples(focus)}
}
if(import.meta.main){
  const {rows,ticket}=read(),report={ticket:digest(ticket),...analyze(rows)}
  save(root,'report',report,process.argv.includes('--verify'))
  const {comparison,bySize,byRoom,byRule,...overall}=report
  console.log(JSON.stringify({overall,byRule},null,2))
}
