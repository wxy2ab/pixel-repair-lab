// At each observed divergence, group all continuations sharing the same
// actual next command. A later loss after a winning move is not a reason
// to teach that move as a negative. Preserve ties and all raw provenance.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
export function forks(records,seat){
  const events=[]
  function visit(group,start){
    if(group.length<2)return
    let i=start
    const anchor=group[0].trace
    while(i<anchor.length&&group.every(t=>isDeepStrictEqual(t.trace[i],anchor[i])))i++
    if(i===anchor.length){
      assert.ok(group.every(t=>t.trace.length===i))
      return
    }
    const [s,round]=anchor[i]
    assert.ok(s===seat&&group.every(t=>t.trace[i]?.[0]===s&&t.trace[i][1]===round))
    const children=[]
    for(const item of group){
      const action=item.trace[i][2]
      let child=children.find(t=>isDeepStrictEqual(t.action,action))
      if(!child){child={action,items:[]};children.push(child)}
      child.items.push(item)
    }
    const moves=children.map(({action,items})=>{
      const wins=items.filter(t=>t.y.win)
      const front=wins.filter(t=>!wins.some(q=>q.y.rounds<=t.y.rounds&&q.y.losses<=t.y.losses&&
        (q.y.rounds<t.y.rounds||q.y.losses<t.y.losses)))
      return {action,plans:items.map(t=>t.name),won:wins.map(t=>t.name),front:front.map(t=>t.name)}
    })
    const pairs=[]
    for(const [a,m] of moves.entries())if(m.front.length){
      for(const [b,v] of moves.entries())if(a!==b){
        if(!v.front.length)pairs.push({a,b,why:'win'})
        else{
          // Only strict Pareto gains; do not choose between time and losses.
          const dominates=children[a].items.some(x=>x.y.win&&children[b].items.filter(t=>t.y.win)
            .every(z=>x.y.rounds<=z.y.rounds&&x.y.losses<=z.y.losses&&
              (x.y.rounds<z.y.rounds||x.y.losses<z.y.losses)))
          if(dominates)pairs.push({a,b,why:'quality'})
        }
      }
    }
    events.push({offset:i,seat,round,ref:group[0].name,moves,pairs})
    for(const c of children)visit(c.items,i+1)
  }
  visit(records,0)
  return events
}
export function counts(rows){
  const sum=f=>rows.reduce((q,t)=>q+f(t),0)
  return {forks:rows.length,supervised:sum(t=>+!!t.pairs.length),
    win:sum(t=>t.pairs.filter(p=>p.why==='win').length),
    quality:sum(t=>t.pairs.filter(p=>p.why==='quality').length),
    mixed:sum(t=>t.moves.filter(m=>m.won.length>0&&m.won.length<m.plans.length).length)}
}
