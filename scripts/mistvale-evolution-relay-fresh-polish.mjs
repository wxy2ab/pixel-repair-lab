// One worker. Close the gaps in the verified 9–53 snapshot even when the
// live index advances. Never import a development matchup or run a gate.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {describe,simulate} from './mistvale-evolution-relay-games.mjs'
import {better,compare} from './mistvale-evolution-relay-learn.mjs'
import {select} from './mistvale-evolution-relay-focus.mjs'
import {loadIndex,root} from './mistvale-evolution-relay-fresh-index.mjs'
import {home,groupOf,sources} from './mistvale-evolution-relay-fresh-source.mjs'

const indexKey='a385a729e8001a9c5d7853464811c0af08afc127278bdd55cc4beab5cb8d1134'
const pulse='5c81023fc16083037a5d41e15383c942cf316f61151062096cc35f05f8364fc5'
const original='d85fc4f6f258267d8900978bc1413c9d50992ff09aba3a10b037686f0c063597'
const source=version([import.meta.url,...['fresh-index','fresh-source','learn','focus','games','policy','tactics']
  .map(n=>'mistvale-evolution-relay-'+n+'.mjs')])
const tie=(a,b)=>Number(b.first)-Number(a.first)||a.actions-b.actions||a.stage-b.stage||a.i-b.i
const last=(page,name)=>read(join(home,'focus',groupOf(page.stage),name+'-'+page.step+'.json'))

// Pulse used three protected parent wins. Only 9-35 also had no novel
// successor in Relay. Verify the actual commands changed before skipping it.
function external(){
  const dir=join(home,'../pulse',pulse),plan=read(join(dir,'plan.json'))
  assert.equal(digest(plan),pulse)
  assert.equal(plan.group,'river-9')
  const rows=read(join(dir,'rows.json')),summary=read(join(dir,'summary.json'))
  assert.equal(summary.key,pulse)
  assert.equal(summary.rows,digest(rows))
  const used=new Set()
  for(const [id,parent,,,win] of plan.assignments)if(win){
    assert.match(id,/^9-\d+$/)
    for(const {link,...row} of rows.filter(t=>t.id===id&&t.changed)){
      assert.ok(['approach','contact'].includes(row.arm))
      const game=packed(join(dir,id+'-'+row.arm+'.json.gz'))
      assert.equal(link,game.link)
      assert.equal(link,digest([pulse,row,game.data]))
      assert.equal(row.parent.hash,parent)
      assert.notEqual(row.result.hash,parent)
      used.add(parent)
    }
  }
  return used
}
export function priorities(pages,used){
  const jobs=[]
  for(const {page,round} of pages){
    assert.equal(digest(round),page.parent)
    for(const [index,t] of page.records.entries()){
      const win=t.wins.at(-1)
      if(!win)continue
      const g=round.games[index]
      assert.deepEqual([g.id,g.history[g.index].link],[t.id,win.link])
      if(used.has(win.hash)||g.history.slice(g.index+1).some(h=>!h.duplicate))continue
      jobs.push({stage:t.stage,i:t.i,id:t.id,index,first:t.wins.length===1,actions:win.actions,parent:win.link})
    }
  }
  return jobs.sort(tie)
}
export function plan(){
  const {pages}=loadIndex(indexKey)
  const tasks=priorities(pages.map(page=>({page,round:last(page,'round')})),external())
  assert.equal(tasks.length,232)
  assert.equal(tasks.filter(t=>t.first).length,58)
  const spec={source,indexKey,pulse,split:'search',tasks}
  return {pages,spec,key:digest(spec)}
}

export function verdict(parent,game,seen){
  const duplicate=seen.has(game.hash)
  const accepted=!duplicate&&game.win&&better(game,parent)
  return {duplicate,accepted}
}
// Validate legality and side/round alignment with the original engine.
// Rebuild from the opening, never reseed combat or repair an order.
export function replay(M,proof,data,combat){
  const {config,seat,terrain}=proof.row,g=open(config)
  try{
    assert.deepEqual([digest(M.mapOf(g.view()).tiles),g.s.rng>>>0,data.combat],[terrain,combat,combat])
    // play() owns mid-turn remnant handoffs and counts them. Allow the
    // native remnant driver to act and check its commands too.
    const view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    let offset=0
    const players=config.races.map(()=>()=>({next:()=>data.trace[offset]?.[2]}))
    const result=play(g,players,undefined,(v,k,a)=>{
      assert.ok(a)
      assert.equal(JSON.stringify([k,v.round,a]),JSON.stringify(data.trace[offset++]))
    })
    assert.equal(offset,data.trace.length)
    assert.deepEqual(result,data.result)
    return terminal(data,seat)
  }finally{g.dispose()}
}
function visit(M,shared,engine,dir,key,task,page,db,verify,closed){
  const {index,id,parent}=task,proof=db.proofs[index]
  const round=last(page,'round'),fit=last(page,'plan'),g=round.games[index]
  assert.equal(digest(round),page.parent)
  assert.equal(digest(fit),round.plan)
  assert.equal(db.db,page.db)
  const jobFor=program=>({engine,input:digest(proof),task:db.tasks[index],program,stream:0})
  const row=g.history.map(({generation,duplicate,source,offers,...expected})=>{
    const job=jobFor(expected.program)
    const {data,link}=packed(join(home,'games',id,digest(job)+'.json.gz'))
    const game=describe(job,proof,data,link),{events,...check}=game
    assert.deepEqual(check,expected)
    assert.equal(events.length,offers)
    return {...game,duplicate}
  })
  const old=row[g.index],record=page.records[index],best=record.wins.at(-1)
  assert.ok(old.win&&old.link===parent&&best.link===parent)
  const seen=new Set([proof.hash,...row.map(t=>t.hash)])
  const trials=[]
  let winner=best
  for(let n=0;;n++){
    const proposal=select(row,fit.model,proof.row.config,page.step+1+n,index)
    if(!proposal.program)break
    assert.equal(proposal.parent,g.index)
    assert.ok(compare(proposal.program,row,g.index),'Candidate follows a known path')
    const job=jobFor(proposal.program)
    const request=digest([key,task,n,proposal,job])
    const path=join(dir,id,'try-'+n+'.json.gz'),fresh=!existsSync(path)
    const run=()=>simulate(shared,proof,job)
    if(fresh){
      assert.ok(!verify&&!closed,'Missing archived attempt')
      // Reuse the four traces captured before the replay fix. No old
      // receipt is trusted. The current engine checks each trace below.
      const prior=join(root,'polish',original,id,'try-'+n+'.json.gz')
      if(existsSync(prior)){
        const saved=packed(prior)
        assert.equal(saved.request,digest([original,task,n,proposal,job]))
        assert.deepEqual(saved.job,job)
        assert.equal(saved.link,digest([job,saved.data]))
        compress(path,{...saved,request,recovered:original})
      }else{
        const data=run()
        compress(path,{request,job,data,link:digest([job,data])})
      }
    }
    const candidate=packed(path)
    assert.equal(candidate.request,request)
    assert.deepEqual(candidate.job,job)
    const {data,link}=candidate,game=describe(job,proof,data,link)
    assert.equal(game.combat,old.combat)
    const receipt=replay(M,proof,data,old.combat)
    const decision=verdict(old,game,seen)
    // Stronger acceptance test than the cheap legality replay. Recompute
    // the entire decision trace, including the opposing controllers.
    if(verify||decision.accepted&&!closed)assert.equal(digest([job,run()]),link)
    const entry={request,link,proposal,receipt,...decision}
    write(join(dir,id),'check-'+n,entry,verify||closed)
    trials.push(entry)
    if(decision.accepted)winner={link,path:id+'/try-'+n+'.json.gz',program:job.program,...receipt}
    if(!decision.duplicate)break
    // Both the decision path and the attempted program participate in
    // selecting the next move. Do not charge identical play as new coverage.
    row.push({...game,duplicate:true})
    seen.add(game.hash)
  }
  const novel=trials.some(t=>!t.duplicate),accepted=winner!==best
  return {key,task,trials,novel,accepted,winner}
}
export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {pages,spec,key}=plan(),dir=join(root,'polish',key)
  const {shared,source}=core(),engine=digest([source,shared,version(['mistvale-evolution-relay-games.mjs',
    'mistvale-evolution-relay-policy.mjs','mistvale-evolution-relay-tactics.mjs','mistvale-evolution-rank-cache.mjs'])])
  const M=runtime(),undo=installKnownForts(M),input=sources(),loaded=new Map()
  const release=verify?()=>{}:lock(dir)
  const totals={done:0,novel:0,accepted:0,trials:0,duplicates:0,exhausted:[]}
  let chain=key
  try{
    write(dir,'plan',spec,verify)
    console.log(JSON.stringify({key,worker:process.pid,queue:spec.tasks.length,first:spec.tasks[0].id}))
    for(const task of spec.tasks){
      const name='visit-'+(totals.done+1),file=join(dir,name+'.json')
      const closed=existsSync(file),page=pages[task.stage-9]
      if(verify&&!closed)break
      if(!loaded.has(task.stage))loaded.set(task.stage,input(task.stage,page.choice))
      const result=visit(M,shared,engine,dir,key,task,page,loaded.get(task.stage),verify,closed)
      const report={chain,...result}
      write(dir,name,report,verify||closed)
      chain=digest(report)
      totals.done++
      totals.novel+=Number(result.novel)
      totals.accepted+=Number(result.accepted)
      totals.trials+=result.trials.length
      totals.duplicates+=result.trials.filter(t=>t.duplicate).length
      if(!result.novel)totals.exhausted.push(task.id)
      if(!verify&&!closed)save(join(dir,'progress.json'),{key,chain,...totals})
      console.log(JSON.stringify({id:task.id,changed:result.novel,improved:result.accepted,
        before:task.actions,after:result.trials.at(-1)?.receipt,...totals}))
    }
    if(totals.done===spec.tasks.length)write(dir,'summary',{key,chain,...totals},verify)
    return totals
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:{verify,preview}}=parseArgs({options:{verify:{type:'boolean'},preview:{type:'boolean'}}})
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL)
  if(preview){
    const {spec,key}=plan()
    console.log(JSON.stringify({key,count:spec.tasks.length,first:spec.tasks[0]}))
  }else run(verify)
}
