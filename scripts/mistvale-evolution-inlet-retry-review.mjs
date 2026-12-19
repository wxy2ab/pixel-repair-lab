// Supplementary replay checks for the brief intervention phase and
// measurements of real training and combat after a capital upgrade.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {root,id,original} from './mistvale-evolution-inlet-retry.mjs'
import {audit} from './mistvale-evolution-inlet-retry-index.mjs'

export function inspect(last,verify=false){
  const proof=audit(last,verify),data=join(root,'index',proof.key),rows=get(data,'rows')
  const {tasks}=original(),records=[]
  let through=0,pre=0
  for(const [j,t] of rows.entries()){
    const {map,seat}=tasks[j]
    const game=a=>verified(join(root,a.key),a.key,map,seat,a.arm).one
    for(const a of t.paid){
      const q=a.q,g=game(a),trace=g.data.trace
      let exact=null
      if(q.through||q.origin){
        const parent=t.paid.find(z=>z.link===(q.prior??q.origin))
        assert.ok(parent)
        const d=game(parent).data
        if(q.through){
          const kills=parent.report.own.filter(t=>t.removed)
          assert.deepEqual([kills.length,kills.at(-1).offset+1],[q.count,q.through])
          exact=q.through
          through++
        }else{
          exact=d.trace.findIndex(([k,r])=>k===seat&&r>=q.at)
          if(exact<0)exact=d.trace.length
          pre++
        }
        assert.deepEqual(trace.slice(0,exact),d.trace.slice(0,exact))
      }
      const events=trace.map(([k,round,action],offset)=>({k,round,action,offset})).filter(t=>t.k===seat)
      const first=a.report.own[0]
      const trained=events.filter(t=>t.action.op==='train'&&t.action.type==='flurry')
      const label=(kind,u)=>events.filter(t=>t.action.kind===kind&&t.action.item===u).length
      const shooter=first&&trained.find(e=>e.offset<first.offset&&e.action.id===first.attacker)
      records.push({i:t.i,seat,key:a.key,link:a.link,mode:q.mode,exact,
        actualOrders:g.orders[seat].filter(o=>o.stage==='command/brief').length,
        flurry:trained.length,shooter:!!shooter,horns:label('use','skyhorn'),wind:label('use','tailwind'),
        kill:a.report.kills,hit:a.report.hit,won:a.result.win,duplicate:a.duplicate})
    }
  }
  assert.equal(records.length,proof.attempts)
  const stats=g=>{
    const n=f=>g.filter(f).length
    return {n:g.length,distinct:n(t=>!t.duplicate),flurry:n(t=>t.flurry),shooter:n(t=>t.shooter),horns:n(t=>t.horns),
      wind:n(t=>t.wind),touched:n(t=>t.hit),kill:n(t=>t.kill),wins:n(t=>t.won),ordered:n(t=>t.actualOrders)}
  }
  const plan={index:proof.key,last,rows:digest(rows),split:'search',engine:environment(),
    revision:version([...sources('mistvale-evolution-inlet-retry-review.mjs')])}
  const key=digest(plan),dir=join(root,'review',key),closed=verify||existsSync(join(dir,'summary.json'))
  const summary={key,index:proof.key,hash:digest(records),through,pre,
    stats:Object.fromEntries([...Map.groupBy(records,t=>t.key)].map(([k,g])=>[k,stats(g)])),
    byPlan:Object.fromEntries([...Map.groupBy(records,t=>t.mode)].map(([k,g])=>[k,stats(g)])),
    total:stats(records),pending:rows.filter(t=>!t.best).map(id)}
  for(const [k,v] of Object.entries({plan,rows:records,summary}))write(dir,k,v,closed)
  console.log(JSON.stringify({...summary,byPlan:undefined}))
}
if(import.meta.main)inspect(process.argv[2],process.argv.includes('--verify'))
