// Compare a restored suffix with a previously played full native game,
// including all other seats, planner notifications and terminal details.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as input} from './mistvale-evolution-inlet-ladder-climb.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {read} from './mistvale-evolution-inlet-ladder-source.mjs'
import {prepare} from './mistvale-evolution-inlet-splice-game.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {drive} from './mistvale-evolution-inlet-ladder-climb.mjs'
const eq=assert.deepEqual
export function source(j){
  const dir=join(input,'map-'+j),seal=get(input,'closed-'+j),ticket=get(dir,'ticket'),rows=get(dir,'rows')
  const plan=get(input,'plan')
  eq([plan.split,j,seal.ticket,seal.rows,seal.chain],['search',seal.j,digest(ticket),digest(rows),
    digest(j?get(input,'closed-'+(j-1)):plan)])
  const s=read(j,j?get(input,'closed-'+(j-1)).source:plan.source)
  eq([ticket.m,seal.source,ticket.source],[s.m,s.source,s.source])
  return {dir,seal,rows,s}
}
export async function benchmark(indices,verify=false,full=false){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),results=[]
  try{
    for(const j of indices){
      const {dir,seal,rows,s}=source(j),{m}=s
      for(const r of rows){
        if(!r.start||!r.steps[0].trials.length)continue
        const parent=s.traces[r.seat].find(x=>x.q.link===r.start.link).q
        eq(terminal(parent.one.data,r.seat),r.start.y)
        const start=performance.now(),fork=prepare(M,mask,m,parent.one,r.seat,[r.start.edit])
        const setup=performance.now()-start
        eq(fork.options.length,r.steps[0].choices)
        try{
          for(const t of r.steps[0].trials){
            const q=verified(dir,seal.ticket,m,r.seat,t.arm)
            eq(q.link,t.link)
            eq(q.receipt.repairs,0)
            const a=performance.now()
            const {cost,one}=fork.branch(t.edit,1000000,{prune:false})
            const split=performance.now()-a
            eq(cost,t.y.actions-t.edit.offset)
            eq(one.data.hash,q.one.data.hash)
            eq(digest(one),digest(q.one))
            eq(check(M,m,one,r.seat),q.receipt)
            let whole
            if(full){
              const b=performance.now()
              const run=game(M,mask,m,r.seat,drive([r.start.edit,t.edit]))
              whole=performance.now()-b
              eq(digest(run),digest(one))
            }
            const row={i:m.i,seat:r.seat,arm:t.arm,source:r.start.link,link:t.link,hash:one.data.hash,
              count:fork.options.length,prefix:t.edit.offset,cost,total:t.y.actions}
            results.push(row)
            console.log(j,r.seat,t.arm,cost,t.y.actions,'ms',Math.round(setup),Math.round(split),Math.round(whole??0))
          }
        }finally{fork.close()}
      }
    }
    const key=digest(results)
    assert.ok(results.length>0)
    save(join(home,'splice-check',key),'summary',{indices,results},verify)
    console.log('verified',key,results.length)
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]
  assert.ok(['--verify','--run','--time'].includes(mode))
  const indices=process.argv.slice(3).map(Number)
  assert.ok(indices.length&&indices.every(n=>Number.isSafeInteger(n)&&n>=0))
  await benchmark(indices,mode==='--verify',mode==='--time')
}
