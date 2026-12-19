// Audit the immediate economic changes of *all* reserve trials. Re-use
// an engine snapshot only at the last common action in the same match.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {paused} from './mistvale-evolution-truce-pause.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-v136-forks.mjs',
  'mistvale-evolution-truce-pause.mjs','mistvale-evolution-pivot-source.mjs','mistvale-evolution-fork-play.mjs'])
const id=t=>t.i+'/'+t.seat
function observe(g,t,cut,data){
  const commands=[],units=new Set()
  const {offset,round}=cut
  const start=g.s.gold[0]
  const counts={},cost={},stocks=structuredClone(g.s.eco.stocks[0])
  let next=null
  for(let i=offset;i<data.trace.length;i++){
    const [seat,r,a]=data.trace[i]
    if(r>round+1)break
    assert.deepEqual([seat,r],[g.side,g.s.round])
    const ours=seat===t.seat
    const gold=g.s.gold[0]
    if(ours&&r===round+1&&next===null)next=gold
    assert.ok(g.act(a))
    if(!ours||a.kind==='end')continue
    const key=a.kind==='economy'?a.op:a.kind
    counts[key]=(counts[key]??0)+1
    if(a.kind==='attack')units.add(a.id)
    const spent=g.side===seat?gold-g.s.gold[0]:null
    if(spent!==null)cost[key]=(cost[key]??0)+spent
    commands.push({i,r,action:a,spent})
  }
  return {start,stocks,next,counts,cost,attackers:units.size,commands}
}
function compare(t,db,task,src){
  const {cut,link}=t.trials.reserve
  const b=baseline(task,src).data
  const a=packed(join(db.dir,'reserve',t.i+'-'+t.seat+'.json.gz'))
  assert.equal(link,digest([a.request,a.game]))
  const m=a.game.data
  assert.deepEqual(terminal(m,t.seat),t.results.reserve)
  assert.deepEqual(b.trace.slice(0,cut.offset),m.trace.slice(0,cut.offset))
  const g=open(src.proof.row.config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,b.combat)
    for(let j=0;j<cut.offset;j++)assert.ok(g.act(b.trace[j][2]))
    const snap=g.snapshot()
    const original=observe(g,t,cut,b)
    g.restore(snap)
    const later=observe(g,t,cut,m)
    assert.equal(original.start,later.start)
    assert.deepEqual(original.stocks,later.stocks)
    return {i:t.i,seat:t.seat,players:t.players,index:t.index,cut,original,later,
      before:t.results.base,after:t.results.reserve,link}
  }finally{g.dispose()}
}
export function contrasts(rows){
  const table={}
  for(const key of ['recruit','hireHero','train','upgrade','craft','use','attack','attackers','next']){
    const value=x=>key==='next'||key==='attackers'?x[key]:x.counts[key]??0
    const result={}
    for(const row of rows){
      const a=value(row.original),b=value(row.later)
      const sign=a===null||b===null?'missing':a<b?'more':a>b?'less':'same'
      const group=result[sign]??={seats:0,wins:0}
      group.seats++
      group.wins+=+row.after.win
    }
    table[key]=result
  }
  return table
}
if(import.meta.main){
  const db=paused(),verify=process.argv.includes('--verify'),fetch=input()
  const plan={revision,source:db.key,hash:db.summary.hash}
  const key=digest(plan),dir=join(home,'cost',key)
  write(dir,'plan',plan,verify)
  const tasks=new Map(db.tasks.map(t=>[id(t),t]))
  const rows=db.rows.filter(t=>t.trials.reserve).map(t=>{
    const task=tasks.get(id(t))
    return compare(t,db,task,fetch(task))
  })
  const summary={key,hash:digest(rows),seats:rows.length,wins:rows.filter(t=>t.after.win).length,
    comparison:contrasts(rows)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
