// Follow saved actions on the engine, including the original AI's orders.
// Commander HP is an after-the-fact label and never reaches controller().
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {open} from './mistvale-v138-ffa.mjs'
import {save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root,schedule,run} from './mistvale-evolution-inlet-shoal-column.mjs'
const eq=assert.deepEqual
export function label(map,seat,one){
  const game=open(map.config)
  const outgoing=[],incoming=[],moves=[],boost=[],refill=[]
  try{
    eq(game.s.rng>>>0,one.data.combat)
    for(const [offset,[k,round,a]] of one.data.trace.entries()){
      eq([game.side,game.s.round],[k,round])
      const actor=game.s.units.find(u=>u.id===a.id)
      const foe=a.kind==='attack'&&game.s.units.find(u=>u.id===a.target&&u.type==='leader')
      const before=foe&&{offset,round,id:actor.id,unit:actor.type,hp:foe.hp}
      if(k===seat){
        if(a.kind==='move'&&actor.type==='leader')moves.push([round,a.x,a.y])
        if(a.kind==='order')boost.push([round,a.order])
        if(a.kind==='use'&&a.item==='tailwind')refill.push(round)
      }
      assert.ok(game.act(a))
      if(foe){
        const after=game.s.units.find(u=>u.id===a.target)?.hp??0
        const list=k===seat?outgoing:incoming
        list.push({...before,after})
      }
    }
    eq(game.result(),one.data.result)
    return {outgoing,incoming,moves,boost,refill}
  }finally{game.dispose()}
}
export function totals(rows){
  const out={}
  for(const arm of ['base','column','screen']){
    const v=rows.map(t=>t[arm]),n=f=>v.filter(f).length
    out[arm]={seats:v.length,leaderMoved:n(t=>t.moves.length>0),charged:n(t=>t.boost.some(a=>a[1]==='charge')),
      usedWind:n(t=>t.refill.length>0),attackedLeader:n(t=>t.outgoing.length>0),received:n(t=>t.incoming.length>0),
      exposedFirst:n(t=>t.incoming.length&&(!t.outgoing.length||t.incoming[0].offset<t.outgoing[0].offset)),
      volley:n(t=>Array.from(Map.groupBy(t.outgoing,e=>e.round).values()).some(g=>g.length>=3)),
      chiefFired:n(t=>t.outgoing.some(e=>e.unit==='leader'))}
  }
  return out
}
export function audit(verify=false){
  const {jobs}=schedule(),{rows:main,result}=run('--read'),rows=[]
  for(const [k,{map,group,j}] of jobs.entries()){
    const base=artifact(group,j,'base')
    const dir=join(root,'map-'+(k+1)),ticket=get(dir,'plan')
    eq(ticket.ref,base.link)
    for(const seat of map.seats){
      const source=main.find(t=>t.i===map.i&&t.seat===seat)
      const row={i:map.i,seat,base:label(map,seat,base.one)}
      for(const arm of ['column','screen']){
        const {link,one}=verified(join(dir,'seat-'+seat),digest(ticket),map,seat,arm)
        eq(link,source[arm].link)
        row[arm]=label(map,seat,one)
        if(!source[arm].diff)eq(row[arm],row.base)
      }
      rows.push(row)
    }
  }
  const out={source:digest(result),totals:totals(rows),rows}
  save(root,'audit',out,verify)
  return out
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  console.log(audit(process.argv.includes('--verify')).totals)
}
