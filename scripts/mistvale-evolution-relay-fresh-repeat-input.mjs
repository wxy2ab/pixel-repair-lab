// Inputs are restricted to the pinned training manifest, search rank
// observations and committed polish visits. Never read a mixed stage report.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {describe} from './mistvale-evolution-relay-games.mjs'
import {better} from './mistvale-evolution-relay-learn.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {features} from './mistvale-evolution-relay-fresh-rank.mjs'
import {loadIndex,root} from './mistvale-evolution-relay-fresh-index.mjs'
import {home,groupOf,sources} from './mistvale-evolution-relay-fresh-source.mjs'
import {verdict} from './mistvale-evolution-relay-fresh-polish.mjs'

export const index='a385a729e8001a9c5d7853464811c0af08afc127278bdd55cc4beab5cb8d1134'
export const polish='7bc901b1f6794000b2c82b5d3d2eebb48c3d6b039238a35c7c6fa4a3347b313c'
export const upstream=join(root,'polish',polish)
const rank=join(root,'rank','84c3feacacb61298b1e1515de65e6bc09065ad5ffdf2b2eee61040d3e8df2c9c')
const json=(dir,name)=>read(join(dir,name+'.json'))
const folder=p=>join(home,'focus',groupOf(p.stage))

function archive(rounds){
  const rows=json(rank,'observations')
  assert.equal(digest(rows),'391dbf53f3ac2a7d5495217578c701eafea95247440852d7bb11210e08cca424')
  const samples=[]
  for(const t of rows){
    const g=rounds.get(t.stage).games[t.slot]
    const trial=g.history.find(v=>v.link===t.trial),parent=g.history.find(v=>v.link===t.parent)
    assert.ok(g.id===t.id&&parent.win&&trial.generation===t.step&&parent.generation<t.step)
    assert.equal(t.y,trial.win&&better(trial,parent))
    if(!trial.duplicate)samples.push({id:g.id,hash:trial.hash,from:'history',x:t.x,y:t.y})
  }
  assert.equal(samples.length,1763)
  return samples
}
export function sealed(plan){
  const progress=json(upstream,'progress')
  assert.equal(progress.key,polish)
  assert.ok(Number.isSafeInteger(progress.done)&&progress.done>=0&&progress.done<=plan.tasks.length)
  let chain=polish
  const visits=[]
  for(let n=0;n<progress.done;n++){
    const item=json(upstream,'visit-'+(n+1))
    assert.deepEqual([item.key,item.chain,item.task],[polish,chain,plan.tasks[n]])
    chain=digest(item)
    visits.push(item)
  }
  assert.equal(chain,progress.chain)
  assert.equal(visits.filter(v=>v.accepted).length,progress.accepted)
  return visits
}
export function setup(){
  const {pages}=loadIndex(index),plan=json(upstream,'plan')
  assert.equal(digest(plan),polish)
  assert.deepEqual([plan.split,plan.indexKey],['search',index])
  const rounds=new Map()
  for(const p of pages){
    const r=json(folder(p),'round-'+p.step)
    assert.equal(digest(r),p.parent)
    rounds.set(p.stage,r)
  }
  const samples=archive(rounds),input=sources(),loaded=new Map()
  const cfg=json(join(home,'../river'),'config')
  assert.equal(digest(cfg),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const {source,shared}=core()
  const engine=digest([source,shared,version(['mistvale-evolution-relay-games.mjs','mistvale-evolution-relay-policy.mjs',
    'mistvale-evolution-relay-tactics.mjs','mistvale-evolution-rank-cache.mjs'])])
  assert.equal(engine,'082ba8d58c6d0f518d1623b8e9d57cdf21dbae96008b1cc30ad85affeb3414a5')

  function recover(visit){
    const {task}=visit,{stage,id,i}=task,page=pages[stage-9],slot=task.index
    const round=rounds.get(stage),g=round.games[slot],record=page.records[slot]
    const parent=g.history[g.index],win=record.wins.at(-1)
    assert.deepEqual([id,task.parent,task.parent],[g.id,parent.link,win.link])
    const original=packed(join(home,win.path))
    assert.equal(original.link,win.link)
    assert.equal(original.data.hash,win.hash)
    const events=original.data.events
    const row={...schedule(cfg,stage+8192,'search')[i],terrain:record.terrain}
    assert.deepEqual([row.seat,row.config.seed],[record.seat,record.seed])
    const proof={row,hash:record.base}
    const seen=new Set([record.base,...g.history.map(v=>v.hash)])
    const feedback=[],games=[]
    let promoted=null
    for(const [n,entry] of visit.trials.entries()){
      assert.deepEqual(json(join(upstream,id),'check-'+n),entry)
      const {job,request,data,link}=packed(join(upstream,id,'try-'+n+'.json.gz'))
      assert.equal(request,digest([polish,task,n,entry.proposal,job]))
      assert.deepEqual([request,link,job.engine,job.task,job.stream,job.program],
        [entry.request,entry.link,engine,{stage,i,origin:record.origin},0,entry.proposal.program])
      const game=describe(job,proof,data,link)
      assert.equal(game.combat,parent.combat)
      assert.deepEqual(terminal(data,row.seat),entry.receipt)
      const {duplicate,accepted}=verdict(parent,game,seen)
      assert.deepEqual([duplicate,accepted],[entry.duplicate,entry.accepted])
      seen.add(game.hash)
      games.push({game,job})
      if(duplicate)continue
      assert.equal(n,visit.trials.length-1)
      if(accepted)promoted=game
      feedback.push({id,hash:game.hash,from:'polish',x:features(events,entry.proposal,row.config),y:accepted})
    }
    assert.equal(!!promoted,visit.accepted)
    assert.equal(visit.winner.link,(promoted??parent).link)
    if(!promoted)return {feedback}

    // Resolve the original opponent models only for a branch that we will
    // actually extend. Recheck every job digest before simulating anything.
    if(!loaded.has(stage))loaded.set(stage,input(stage,page.choice))
    const db=loaded.get(stage),base=db.proofs[slot]
    assert.equal(db.db,page.db)
    const commitment=digest(base)
    const jobFor=program=>({engine,input:commitment,task:db.tasks[slot],program,stream:0})
    const history=g.history.map(({generation,source,offers,duplicate,...expected})=>{
      const job=jobFor(expected.program)
      const {data,link}=packed(join(home,'games',id,digest(job)+'.json.gz'))
      const game=describe(job,base,data,link),{events,...check}=game
      assert.deepEqual(check,expected)
      assert.equal(events.length,offers)
      return {...game,duplicate}
    })
    for(const {game,job} of games){
      assert.deepEqual(job,jobFor(game.program))
      history.push(game)
    }
    const model=json(folder(page),'plan-'+page.step)
    assert.equal(digest(model),round.plan)
    return {feedback,parent:promoted,proof:base,jobFor,history,seen,model:model.model,
      step:page.step+games.length+1}
  }
  return {plan,samples,recover,shared}
}
