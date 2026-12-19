// The chronological unit is one closed SEARCH map, including all seats.
// The first three positions of the stream are pilots (54,18,27).
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as retry,series} from './mistvale-evolution-inlet-refuge-retry.mjs'
import {root as prior} from './mistvale-evolution-inlet-refuge-all.mjs'
import {root as input} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {learn,arms,summary,select,queue} from './mistvale-evolution-inlet-refuge-retry-learn.mjs'
import {options} from './mistvale-evolution-inlet-refuge-vanguard.mjs'

const eq=assert.deepEqual
export const revision='3b33e794795b145b9127360e8c6b55239d103b705ab5ab99109a6a4fdb983427'
export function boundary(last){
  assert.ok(Number.isSafeInteger(last)&&last>=0&&last<72,'Only the first 72 SEARCH maps')
  const indices=series(72).slice(0,last+1)
  eq(new Set(indices).size,indices.length)
  assert.ok(indices.every(j=>j>=0&&j<72))
  return indices
}
export function fit(last=52){
  const indices=boundary(last),plan=get(retry,'plan'),parent=get(prior,'plan'),original=get(input,'plan')
  eq([basename(retry),plan.revision,plan.split,plan.source,plan.unseen,plan.options],
    [revision,revision,'search',digest(parent),72,options])
  eq([parent.split,parent.source,original.split,plan.order.slice(0,indices.length)],
    ['search',digest(original),'search',indices])
  let chain=digest(plan)
  const history=[],maps=[],seen=new Set()
  for(const [k,j] of indices.entries()){
    const seal=get(retry,'closed-'+k),up=get(prior,'closed-'+j),old=get(input,'closed-'+j)
    const header=get(join(input,'map-'+j),'ticket'),{m}=header
    eq([seal.k,seal.j,seal.chain,seal.source,up.j,up.source,old.j,old.ticket,header.j,m.i],
      [k,j,chain,digest(up),j,digest(old),j,digest(header),j,468000+j])
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&!seen.has(m.terrain))
    seen.add(m.terrain)
    if(m.config.victory==='leaders'&&!m.config.townLimits?.actions){
      const dir=join(retry,'map-'+j),ticket=get(dir,'ticket'),rows=get(dir,'rows')
      const before=get(join(prior,'map-'+j),'rows')
      eq([ticket.k,ticket.j,ticket.chain,ticket.upstream,ticket.m,digest(ticket),digest(rows),digest(before)],
        [k,j,chain,seal.source,m,seal.key,seal.rows,up.rows])
      const model=learn(history)
      eq(ticket.model,model)
      eq(rows.map(t=>t.seat),Array.from({length:m.players},(_,i)=>i))
      eq(ticket.jobs.length,m.players)
      for(const row of rows){
        const {seat,b,v}=row,base=before[seat]
        eq([row.i,row.n,seat,b,v],[m.i,m.players,base.seat,base.b,base.v])
        eq(row,get(dir,'seat-'+seat))
        eq(ticket.jobs[seat],{seat,b,v,live:select(model,v),order:queue(model,v,b)})
        eq([row.live,row.order],[ticket.jobs[seat].live,ticket.jobs[seat].order])
        assert.ok(v===null||v.length===31&&v.every(Number.isFinite))
        eq(Object.keys(row.arms).sort(),arms.slice().sort())
        for(const name of arms){
          const branch=row.arms[name]
          if(base.arms[name])eq(branch,base.arms[name])
          assert.match(branch.link,/^[0-9a-f]{64}$/)
          eq(branch.y.win,branch.y.winner===seat)
          assert.ok(branch.y.actions>0&&branch.y.rounds>0)
        }
      }
      maps.push(m.i)
      history.push(...rows)
    }else eq([seal.key,seal.rows],[null,digest([])])
    eq(seal.stats,summary(history))
    chain=digest(seal)
  }
  const full=learn(history)
  const model=Object.fromEntries(arms.map(k=>[k,{live:full[k].live.slice()}]))
  const receipt={revision,split:'search',last,chain,indices,maps,seats:history.length,
    usable:history.filter(t=>t.v).length,rows:digest(history),full:digest(full),weights:digest(model)}
  return {model,receipt}
}
