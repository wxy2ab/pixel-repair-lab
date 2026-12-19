import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,get,home} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {run,root,plan,paid,collapse,auditPath,pick,queue,checkFrame}
  from '../scripts/mistvale-evolution-inlet-lance-starling-open.mjs'

const eq=assert.deepEqual
const directory=j=>join(root,'map-'+j)

test('all signed SEARCH joins, trajectory checks and whole-board backtests reproduce',()=>{
  const result=run(true)
  eq(result,get(root,'summary'))
  const {total,unresolved}=result
  eq([total.maps,total.seats,total.entries,total.distinct,total.base,total.possible,total.unresolved],
    [15,52,1016,934,15,30,7])
  eq(unresolved.map(t=>t.i+'/'+t.seat),['468062/3','468067/1','468083/0','468109/1','468109/2','468112/2','468113/2'])
})
test('public frame drops post-hoc labels and rejects a seat or round mismatch',()=>{
  const x=get(directory(4),'commit').frames[0]
  const {v,targets}=x,m={players:3,config:{mode:v[4]?'city':'war'}}
  const trace=[[0,3],[0,4]],frame={seat:0,offset:1,choices:targets.map((x,i)=>({side:i+1,x})),
    get threat(){throw Error('future')},get winner(){throw Error('future')}}
  eq(checkFrame(m,0,frame,v,{trace}),x)
  assert.throws(()=>checkFrame(m,1,frame,v,{trace}))
  frame.offset=0
  assert.throws(()=>checkFrame(m,0,frame,v,{trace}))
})
test('trajectory audit rejects foreign intervention, wrong physical action and prefix drift',()=>{
  const trace=[[1,3,{kind:'end'}],[0,4,{kind:'attack'}]],data={repairs:[],trace,terrain:'a',combat:8,result:{commands:[1,1]}}
  const one={data:structuredClone(data),orders:[[{offset:1,round:4,action:trace[1][2]}],[]]}
  auditPath(one,data,0,1)
  const bad=mutate=>{
    const trial=structuredClone(one)
    mutate(trial)
    assert.throws(()=>auditPath(trial,data,0,1))
  }
  bad(t=>t.data.trace[0][0]=0)
  bad(t=>t.data.trace[1][1]=5)
  bad(t=>t.orders[1].push({offset:1}))
  bad(t=>t.data.combat++)
})
test('repeated actions are one label and conflicting labels cannot be merged',()=>{
  const y={hash:'a',win:false}
  eq(collapse({first:{y},other:{y}}),[{names:['first','other'],y}])
  assert.throws(()=>collapse({first:{y},other:{y:{...y,win:true}}}))
})
test('a truncated trial consumes the remainder without revealing the winner',()=>{
  const b={actions:10,win:false}
  const paidOne=paid(b,['a','b','c'],(a,room)=>{
    if(a==='a')return {cost:15,y:{actions:15,win:false}}
    eq([a,room],['b',5])
    return {cost:room}
  })
  eq([paidOne.spent,paidOne.cap,paidOne.hit],[20,20,null])
  assert.throws(()=>paid(b,['a'],()=>({cost:10,y:{actions:21,win:true}})))
  eq(paid(b,['a'],()=>({cost:20,y:{actions:20,win:true}})).hit,'a')
})
test('commit uses earlier whole maps only and computes post-hoc affordability separately',()=>{
  let chain=digest(plan)
  const history=[],affordable={3:[0,0,0],4:[0,0,0]}
  for(const j of [4,11,16,29,46,53,62,67,80,83,88,94,109,112,113]){
    const d=directory(j),p=get(d,'commit'),s=get(root,'closed-'+j)
    eq([p.chain,p.seen,s.chain,s.commit],[chain,history.length,chain,digest(p)])
    eq(p.choices,p.frames.map(x=>pick(history,x)))
    const outcomes=get(d,'decisions')
    for(const [k,x] of p.frames.entries()){
      const t=outcomes[k],y=t.y
      const order=queue(history,x,y.base.win)
      eq(order.slice(0,t.learned.steps.length),t.learned.steps.map(e=>e.a))
      if(!y.base.win)for(const [index,scale] of [1,1.5,2].entries())
        affordable[x.n][index]+=+Object.values(y).some(v=>v.win&&v.actions<=scale*y.base.actions)
    }
    history.push(...p.frames.map((x,k)=>({x,y:outcomes[k].y})))
    chain=digest(s)
  }
  eq(affordable,{3:[9,12,12],4:[10,18,18]})
  eq(chain,get(root,'summary').chain)
})

// Partial arms were only tried on hard cases. They are evidence about
// coverage, never extra labels for the blind or budgeted comparisons.
test('the separate SEARCH rescue archives contain wins for five of the seven gaps',()=>{
  const archives={'scout-lab':'fac5e7cc954e1d8cfff032db34769baa2ad583da3db2f77c8c588a575ab73d86',
    'scout-relay':'e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659'}
  const remaining=[]
  for(const {j,i,seat,base} of get(root,'summary').unresolved){
    let won=false
    for(const [name,version] of Object.entries(archives)){
      const dir=join(home,name,version),k=j<72?0:j,d=join(dir,'page-'+k)
      eq(get(dir,'plan').split,'search')
      const seal=get(dir,'closed-'+k),ticket=get(d,'ticket'),rows=get(d,'rows')
      eq([digest(ticket),digest(rows)],[seal.key,seal.rows])
      const index=rows.findIndex(r=>r.i===i&&r.seat===seat)
      if(index<0){assert.ok(won);continue}
      const {m,b}=ticket.jobs[index]
      eq([m.i,m.terrain,b,ticket.jobs[index].seat],[i,get(directory(j),'commit').terrain,base,seat])
      for(const t of rows[index].games){
        const game=verified(join(d,'map-'+j),seal.key,m,seat,t.name)
        eq([game.link,game.receipt.repairs,terminal(game.one.data,seat)],[t.link,0,t.y])
        won||=t.y.win
      }
    }
    if(!won)remaining.push([i,seat])
  }
  eq(remaining,[[468109,1],[468109,2]])
})
