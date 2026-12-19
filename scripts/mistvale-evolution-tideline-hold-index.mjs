// Independent receipt checks on each historical opener and all new
// attempts. Resolved seats are frozen when a new layer is appended.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {root,original,read,from,id} from './mistvale-evolution-tideline-hold.mjs'

export function audit(last,verify=false){
  assert.match(last,/^[a-f0-9]{64}$/)
  const {tasks,sourceRows}=original()
  const stages=[...read(last).p.keys,last]
  const recent=stages.map(read)
  const all=recent.at(-1).rows
  assert.deepEqual(all.map(id),tasks.map(id))
  const entries=[],selected=[],stats=[]
  let parent=sourceRows
  for(const [j,g] of recent.entries()){
    const {p,s,games,rows}=g
    assert.deepEqual([p.keys,p.parent,p.revision],[stages.slice(0,j),parent,version([...sources(p.script)])])
    parent=s.rows
    const earlier=j?recent[j-1].rows:tasks
    assert.deepEqual(p.tasks.map(t=>t.map.i+'/'+t.seat),earlier.filter(t=>!t.best).map(id))
    assert.deepEqual(earlier.map(id),rows.map(id))
    for(const [k,t] of rows.entries()){
      const before=earlier[k]
      if(before.best)assert.deepEqual(t,before)
      assert.deepEqual(t.paid,[...(before.paid??[]),...games.filter(g=>id(g)===id(t))])
    }
    stats.push({stage:p.stage,key:s.key,current:s.current,remaining:s.remaining,solved:s.solved,added:s.added})
  }
  for(const [j,t] of all.entries()){
    const {map,seat,seen}=tasks[j],prior=new Set(seen)
    let combat,commands=0
    const old=new Map()
    for(const a of t.old){
      const g=verified(join(home,'rescue',from),from,map,seat,a.arm),d=g.one.data
      combat??=d.combat
      assert.deepEqual([g.link,d.combat,d.hash,d.repairs,terminal(d,seat)],[a.link,combat,traceHash(d.trace),[],a.result])
      old.set(a.link,d)
    }
    for(const a of t.paid){
      const key=a.key,g=verified(join(root,key),key,map,seat,a.arm),d=g.one.data
      const prefix=old.get(a.priorLink).trace.slice(0,a.split)
      assert.deepEqual([g.link,g.receipt.n,d.combat,d.hash,d.repairs,terminal(d,seat),a.prefix,a.duplicate],
        [a.link,d.trace.length,combat,traceHash(d.trace),[],a.result,digest(prefix),prior.has(d.hash)])
      assert.deepEqual(prefix,d.trace.slice(0,a.split))
      assert.equal(a.file,key+'/games/'+[t.i,seat,a.arm].join('-')+'.json.gz')
      if(a.q.prior)assert.ok(t.paid.some(e=>e.link===a.q.prior&&e.key!==a.key))
      assert.equal(a.report.hash,a.result.hash)
      prior.add(d.hash)
      commands+=g.receipt.n
      entries.push({i:t.i,index:t.index,seat,players:t.players,key,arm:a.arm,mode:a.q.mode,terrain:map.terrain,
        original:a.priorLink,common:a.split,file:a.file,duplicate:a.duplicate,link:a.link,result:a.result,best:t.best?.link===a.link})
    }
    const wins=t.paid.filter(a=>a.result.win)
    assert.equal(!!wins.length,!!t.best)
    if(wins.length)assert.ok(wins.some(a=>a.link===t.best.link))
    assert.equal(t.distinct,prior.size-new Set(seen).size)
    selected.push({i:t.i,index:t.index,seat,players:t.players,mode:t.mode,fog:t.fog,terrain:map.terrain,
      original:t.old,attempts:t.paid.length,distinct:t.distinct,commands,wins:wins.length,
      best:t.best?entries.find(t0=>t0.link===t.best.link):null})
  }
  const plan={last,from,engine:environment(),split:'search',revision:version([import.meta.url]),stages,parent,sourceRows}
  const key=digest(plan),dir=join(root,'index',key)
  const closed=verify||existsSync(join(dir,'summary.json'))
  const pending=selected.filter(t=>!t.best)
  const winners=selected.filter(t=>t.best)
  const report={key,last,from,stats,rows:parent,entries:digest(entries),index:digest(selected),seats:selected.length,
    solved:winners.length,pending:pending.map(id),attempts:entries.length,distinct:entries.filter(t=>!t.duplicate).length,
    wins:entries.filter(t=>t.result.win).length,confirmed:entries.filter(t=>t.result.win&&!t.duplicate).length,
    commands:selected.reduce((n,t)=>n+t.commands,0),originals:selected.reduce((n,t)=>n+t.original.length,0),repairs:0}
  for(const [k,v] of Object.entries({plan,rows:all,index:selected,winners,entries,pending}))write(dir,k,v,closed)
  report.csv=table(dir,'seats',[['batch','map','seat','players','attempts','distinct','wins','best','rounds','losses','link','file'],
    ...selected.map(t=>[t.index,t.i,t.seat,t.players,t.attempts,t.distinct,t.wins,t.best?.arm,t.best?.result.rounds,t.best?.result.losses,t.best?.link,t.best?.file])],closed)
  write(dir,'summary',report,closed)
  console.log(JSON.stringify(report))
  return report
}
if(import.meta.main)audit(process.argv[2],process.argv.includes('--verify'))
