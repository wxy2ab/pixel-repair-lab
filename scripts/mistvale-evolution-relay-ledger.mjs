// Read-only inventory of stream-zero training records, before relay search.
// The column source is one witness, not necessarily the first by wall time.
// The original search and its continuations take precedence over programs.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {selectProbes} from './mistvale-evolution-search.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {auditTree} from './mistvale-evolution-ceiling.mjs'
import {inspect as inspectOrder} from './mistvale-evolution-expeditions.mjs'
import {inspect as inspectNode} from './mistvale-evolution-adaptive-tree.mjs'
import {choose} from './mistvale-evolution-adaptive-planner.mjs'
import {exploration} from './mistvale-evolution-adaptive-restart.mjs'
import {earlyInput} from './mistvale-evolution-relay-early.mjs'

const home=join(root,'training/mistvale/evolution'),river=join(home,'river')
const json=(d,k)=>read(join(d,k+'.json'))
const gz=(d,k)=>packed(join(d,k+'.json.gz'))
const idOf=({stage,i})=>stage+'-'+i
const paths={
  ceiling:'ceiling/river-4-12/summary',expeditions:'expeditions/river-4-12/until-16',
  validation:'validation/river-5-4/summary',deepening:'deepening/river-5-4/until-8',
  recruit:'recruit/river-45/until-2',residual:'residual/river-45/until-4',cross:'cross/river-45/until-8',
  hard:'adaptive/hard/until-12',restart:'adaptive/hard/restart-12/until-15',
  league:'reactive/league/until-8',escape:'campaign/escape/summary',campaign:'campaign/evolution/round-16',
  confirm:'campaign/confirm/10-16/summary',front7:'campaign/frontier/stage-7/round-2',
  paired:'adaptive/river-6-vs-hard-6-budget-4/until-4',front8:'campaign/frontier/stage-8/round-2',
  transfer:'reactive/transfer/summary'
}
const end='150742ae4ba60597b909fbac973ed831263754cf9537c655a7c125dd48683bb5'
const frozen='143af181d165ca5f4831ad897d2f0734e853f6c49303960de7f12f7d3084c407'

function archives(){
  const all={}
  for(const [name,path] of Object.entries(paths)){
    const dir=join(home,path.slice(0,path.lastIndexOf('/')))
    const cfg=json(dir,'config'),book=json(home,path)
    if(name==='escape')assert.equal(book.key,cfg.key)
    else if(name!=='campaign')assert.equal(book.key,digest(cfg))
    all[name]={name,dir,cfg,book,file:k=>gz(join(dir,'games'),k)}
  }
  assert.equal(digest(Object.values(all).map(t=>t.book)),frozen,'Changed historical search ledger')
  return all
}

function record(item,source,hash,overBudget=false){
  assert.match(hash,/^[a-f0-9]{64}$/)
  if(!item.win||item.overBudget&&!overBudget)Object.assign(item,{win:true,source,hash,overBudget})
}
function outcome(item,source,t,limit){
  assert.equal(t.win,t.winner===item.seat)
  if(!t.win)return
  if(limit)item.exceptions.push({id:item.id,source,hash:t.hash,...limit})
  record(item,source,t.hash,!!limit)
}
function original(item){
  const {row,hash}=gz(join(stagePath(river,item.stage),'search'),item.i)
  assert.equal(hash,item.origin)
  assert.equal(digest(row),hash)
  return row
}
function stream(){
  const hash=createHash('sha256').update('[')
  let n=0
  return {add:bytes=>hash.update(n++?',':'').update(bytes),finish:()=>hash.update(']').digest('hex')}
}

function training(items){
  const settings=json(river,'config'),champion=settings.baseline
  const file=(n,key)=>json(stagePath(river,n),key)
  let old=file(3,'summary')
  const stages={},programs=[]
  for(let stage=4;stage<=8;stage++){
    const dir=stagePath(river,stage),book=file(stage,'summary'),source=book.source
    assert.equal(book.hashes.prev,digest(old))
    assert.equal(old.champion,0)
    const previous=file(stage-1,'model'),planner=file(old.planner.active,'planner')
    assert.equal(digest(previous),old.hashes.model)
    assert.equal(digest(planner),file(old.planner.active,'summary').hashes.proposal)
    const challenger=file(stage,'planner')
    assert.equal(digest(challenger),book.hashes.proposal)
    const pool={champion,previous},player=digest({source,pool})
    const search=digest({source,pool:{...pool,planner,challenger:challenger??undefined}})
    const jobs=schedule(settings,stage+8192,'search'),probes=selectProbes(jobs,stage)
    const batch=stream(),tests=stream()
    for(const job of jobs){
      const {i}=job,probe=probes.has(i),id=idOf({stage,i})
      const {row,key,hash:origin}=gz(join(dir,'search'),i)
      assert.equal(key,digest([search,'search',{...job,probe},undefined,settings.budget]))
      const bytes=JSON.stringify(row)
      assert.equal(digest(bytes),origin)
      batch.add(bytes)
      const {config,seat,rival,terrain}=row
      assert.ok(config.seed>0&&config.seed<0x80000000)
      const item={id,stage,i,origin,seat,rival,config,terrain,root:row.root,exceptions:[]}
      items.set(id,item)
      outcome(item,'root',row.root)
      assert.equal(!!row.probe,probe)
      for(const [arm,path] of [['main',row],['probe',row.probe]])if(path){
        for(const k of Object.keys(job))assert.deepEqual(path[k],job[k])
        assert.equal(traceHash(path.trace),row.root.hash)
        assert.deepEqual(path.root,row.root)
        assert.equal(path.terrain,terrain)
        const traces=[]
        for(const [k,t] of path.trials.entries()){
          assert.ok(t.parent>=-1&&t.parent<k)
          const prefix=(t.parent===-1?path.trace:traces[t.parent]).slice(0,t.offset)
          assert.equal(traceHash(prefix),t.prefix)
          const trace=prefix.concat(t.suffix)
          assert.equal(traceHash(trace),t.after.hash)
          outcome(item,arm+'/'+k,t.after)
          traces.push(trace)
        }
      }
    }
    assert.equal(batch.finish(),book.hashes.search)
    const {plans,experiment}=file(stage,'plan')
    const assigned=jobs.flatMap(job=>plans.map((program,j)=>[job,j,{...champion,program}]))
    if(experiment)assigned.push(...jobs.map(job=>[job,'experiment',{...champion,...experiment.patch}]))
    for(const [job,arm,weights] of assigned){
      const {i}=job,item=items.get(stage+'-'+i)
      const {row,key,hash}=gz(join(dir,'program'),i+'-'+arm)
      assert.equal(key,digest([player,'play',job,weights,undefined]))
      const bytes=JSON.stringify(row)
      assert.equal(hash,digest(bytes))
      tests.add(bytes)
      for(const k of Object.keys(job))assert.deepEqual(row[k],job[k])
      assert.equal(row.terrain,item.terrain)
      assert.equal(traceHash(row.trace),row.outcome.hash)
      assert.equal(row.outcome.winner,row.result.winner)
      assert.equal(row.outcome.win,row.result.winner===row.seat)
      if(row.outcome.win)programs.push({item,arm,hash:row.outcome.hash})
    }
    assert.equal(tests.finish(),book.hashes.program)
    stages[stage]={pool,book}
    old=book
  }
  assert.equal(digest(old),end)
  return {stages,programs}
}

function continuations(items,stages,a){
  for(const [stage,first,next] of [[4,a.ceiling,a.expeditions],[5,a.validation,a.deepening]]){
    const {book,cfg,file}=first,hashes=[]
    assert.equal(cfg.archive,stages[stage].book.hashes.search)
    for(const study of [first,next])assert.deepEqual(study.cfg.pool,stages[stage].pool)
    for(const {i,origin} of cfg.jobs){
      const item=items.get(stage+'-'+i),{key,hash,result,origin:link}=file(i)
      assert.equal(origin,item.origin)
      assert.equal(link,origin)
      assert.equal(key,book.key)
      assert.equal(hash,digest(result))
      hashes.push(hash)
      const row=original(item),pair=result.pair??result
      auditTree(row,pair,cfg.budget)
      for(const name of ['greedy','beam']){
        const arm=pair[name]
        for(const [k,t] of arm.trials.entries())outcome(item,first.name+'/'+name+'/'+k,t.after,
          t.eligible?null:{spent:t.spent,cap:arm.cap})
      }
      if(result.extra){
        inspectOrder(row,result.extra)
        for(const [k,t] of result.extra.records.entries())outcome(item,'validation/extra/'+k,t.outcome)
      }
    }
    assert.equal(digest(hashes),book.games)
    assert.deepEqual(next.cfg.jobs.map(t=>t.i),next.book.games.map(t=>t.i))
    for(const [j,job] of next.cfg.jobs.entries()){
      const ref=next.book.games[j],item=items.get(stage+'-'+job.i)
      assert.equal(job.origin,item.origin)
      const records=[]
      if(stage===5){
        const {result}=file(job.i)
        assert.equal(digest(result),job.hash)
        records.push(...result.extra.records)
      }
      let link=digest([next.book.key,job]),win
      for(let k=records.length;k<=ref.attempts;k++){
        const data=next.file(job.i+'/'+k)
        assert.equal(data.prev,link)
        link=digest([link,data.record,data.restored,data.win])
        assert.equal(data.hash,link)
        records.push(data.record)
        win=data.win
      }
      assert.equal(link,ref.link??ref.hash)
      assert.equal(!!win,ref.win)
      inspectOrder(original(item),{records,win})
      outcome(item,next.name+'/'+ref.attempts,records.at(-1).outcome)
    }
  }
}

function menuTrials(items,studies){
  for(const {name,cfg,book,file} of [studies.recruit,studies.residual,studies.cross]){
    assert.deepEqual(cfg.jobs.map(idOf),book.games.map(idOf))
    for(const [i,job] of cfg.jobs.entries()){
      const ref=book.games[i],item=items.get(idOf(job)),row=original(item)
      let link=digest([book.key,job])
      const count=ref.trials?.length??ref.attempts
      for(let k=name==='cross'?1:0;k<=count;k++){
        const entry=file(item.id+'/'+k),t=entry.data
        assert.equal(entry.prev,link)
        link=digest([link,t])
        assert.equal(entry.hash,link)
        if(!k)continue
        let trace=t.trace
        if(name!=='cross'){
          const prefix=row.trace.slice(0,t.edit.offset)
          assert.equal(traceHash(prefix),t.edit.prefix)
          trace=prefix.concat(t.suffix)
        }
        assert.equal(traceHash(trace),t.outcome.hash)
        outcome(item,name+'/'+k,t.outcome)
      }
      assert.equal(link,ref.link)
    }
  }
}

function adaptive(items,studies){
  const {hard,paired,restart}=studies
  for(const study of [hard,paired]){
    const {cfg,book,file}=study
    assert.deepEqual(cfg.tasks.map(idOf),book.games.map(idOf))
    for(const [j,task] of cfg.tasks.entries()){
      const item=items.get(idOf(task)),g=book.games[j],row=original(item)
      assert.equal(task.origin,item.origin)
      assert.equal(g.root,row.trace.length)
      const cap=study===hard?Infinity:Math.ceil(.75*cfg.cap*g.root)
      for(const arm of study===hard?['plain']:['plain','guided']){
        const ref=g[arm],prior=arm==='guided'?cfg.prior:{},records=[],traces=[]
        let link=digest([book.key,task,arm]),spent=0
        function append(part,source){
          const {data,prev,cost,hash}=part
          assert.equal(prev,link)
          link=digest([link,data,cost])
          assert.equal(hash,link)
          const choice=records.length?choose(records,prior,cap-spent):null
          traces.push(inspectNode(row,records,data,choice,traces[data.parent]))
          if(records.length)spent+=data.cost.actions
          records.push(data)
          outcome(item,source,data.outcome,spent>cap?{spent,cap}:null)
        }
        for(let k=0;k<=ref.attempts;k++)append(file(item.id+'/'+arm+'-'+k),study.name+'/'+arm+'/'+k)
        assert.equal(link,ref.link)
        assert.equal(spent,ref.spent)
        assert.equal(ref.over,spent>cap)
        assert.equal(ref.win,records.at(-1).outcome.win&&!ref.over)
        if(study!==hard||ref.win)continue
        const info=restart.cfg.jobs.find(q=>idOf(q.job)===item.id)
        const tail=restart.book.games.find(q=>q.id===item.id)
        assert.deepEqual(info,{job:task,link,spent})
        link=digest([restart.book.key,info])
        for(let k=records.length;k<=restart.cfg.prefix+tail.moves.length;k++){
          Object.assign(prior,exploration(records))
          append(restart.file(item.id+'/'+k),'restart/'+k)
        }
        assert.equal(link,tail.link)
        assert.equal(spent,tail.spent+info.spent)
        assert.equal(tail.win,records.at(-1).outcome.win)
      }
    }
  }
}

function play(item,source,data,entry){
  if(data.terrain!==undefined)assert.equal(data.terrain,item.terrain)
  assert.equal(traceHash(data.trace),data.hash)
  assert.equal(data.hash,entry.hash)
  assert.equal(data.win,entry.win)
  assert.equal(data.win,data.result.winner===item.seat)
  if(data.win)record(item,source,data.hash)
}

function rounds({dir,cfg,book},start){
  let parent=digest(cfg)
  const plans=[]
  for(let step=start;step<=book.step;step++){
    const plan=json(dir,'plan-'+step),result=json(dir,'round-'+step)
    assert.equal(plan.parent,parent)
    assert.equal(result.plan,digest(plan))
    assert.equal(result.step,step)
    plans[step]=plan
    parent=digest(result)
  }
  assert.equal(parent,digest(book))
  return plans
}

function campaigns(items,{league,campaign,escape,confirm}){
  for(const [j,{id,history}] of league.book.games.entries()){
    const task=league.cfg.tasks[j],item=items.get(id)
    assert.equal(id,idOf(task))
    assert.equal(item.origin,task.origin)
    let prev=league.book.key
    for(const [index,entry] of history.entries()){
      const k=index+1,job={task,k,genome:entry.genome,prev}
      const {data,hash}=league.file(id+'/'+k)
      assert.equal(hash,digest([league.book.key,job,data]))
      assert.equal(hash,entry.link)
      play(item,'league/'+k,data,entry)
      prev=hash
    }
  }
  const {cfg,book}=campaign
  rounds(campaign,1)
  const ninth=json(campaign.dir,'round-9')
  assert.equal(escape.book.search,digest(ninth))
  for(const g of escape.book.games){
    const {id,attempt,program,parent,style}=g
    const i=cfg.tasks.findIndex(t=>idOf(t)===id)
    const job={i,task:cfg.tasks[i],attempt,program,parent,style}
    const {data,link}=escape.file(id+'-'+attempt)
    assert.equal(link,digest([escape.book.key,job,data]))
    assert.equal(link,g.link)
    play(items.get(id),'escape/'+attempt,data,g)
  }
  // One earlier starter was not selected by the evolution schedule.
  const extra=gz(join(home,'campaign/games/4-24'),'de091a2451c12f5422f308cd51247a2e90b67460c3142d8262ab04ef536ee043')
  assert.equal(digest(extra),'75c3b6894b6044a10ba23ab4d0651f6422ae3523f649c8c501f9eaaaa3015ccb')
  assert.equal(extra.data.win,false)
  for(const [j,{id,history}] of book.games.entries()){
    const task=cfg.tasks[j],item=items.get(id)
    assert.equal(id,idOf(task))
    assert.equal(task.origin,item.origin)
    for(const [k,entry] of history.entries()){
      const job={task,program:entry.program}
      const {data,hash}=gz(join(home,'campaign/games',id),digest([cfg.key,job]))
      assert.equal(hash,digest([cfg.key,job,data]))
      assert.equal(hash,entry.link)
      play(item,'campaign/'+k,data,entry)
    }
  }
  assert.equal(confirm.cfg.completed,digest(book))
  assert.equal(confirm.cfg.previous,digest(ninth))
  const fresh=[]
  for(const [j,job] of confirm.cfg.jobs.entries()){
    if(job.stream!==0)continue
    const id=idOf(job.task),item=items.get(id),ref=confirm.book.games[j]
    const {pair,link}=confirm.file(id+'-0')
    assert.equal(link,digest([confirm.book.key,job,pair]))
    assert.equal(link,ref.link)
    assert.equal(job.task.origin,item.origin)
    assert.equal(item.root.hash,pair.base.hash)
    assert.equal(item.hash,pair.winner.hash)
    for(const arm of ['base','winner'])play(item,'confirm/'+job.first,pair[arm],ref[arm])
    fresh.push(id)
  }
  assert.deepEqual(fresh,book.solved.filter(id=>!ninth.solved.includes(id)))
}

function frontiers(items,stages,{front7,front8,transfer}){
  for(const panel of [front7,front8]){
    const plans=rounds(panel,0),{cfg,book}=panel,stage=cfg.stage
    const pool=stages[stage].pool
    for(const [j,{i,history}] of book.games.entries()){
      const task=cfg.tasks[j],item=items.get(stage+'-'+i)
      assert.deepEqual(task,{stage,i,origin:item.origin})
      const {config,seat,rival,terrain}=item
      const input=digest({row:{i,config,seat,rival,terrain},pool})
      for(const entry of history){
        const {step}=entry,plan=plans[step],move=plan.moves[j]
        const job={stage,task,step,move,input,plan:digest(plan)}
        const {data,hash}=panel.file(i+'-'+step)
        assert.equal(hash,digest([book.key,job,data]))
        assert.equal(hash,entry.link)
        play(item,'frontier/'+step,data,entry)
      }
    }
  }
  for(const g of transfer.book.games){
    const item=items.get(idOf(g))
    assert.equal(g.baseHash,item.root.hash)
    assert.equal(g.base,item.root.win)
    if(g.at<0){
      assert.equal(g.candidateHash,g.baseHash)
      assert.equal(g.candidate,g.base)
      continue
    }
    const {stage,i,origin}=item,{data,hash}=transfer.file(item.id)
    assert.equal(hash,digest([transfer.book.key,{stage,i,origin},data]))
    assert.equal(hash,g.hash)
    play(item,'transfer',{...data,win:g.candidate},{hash:g.candidateHash,win:g.candidate})
  }
}

export function inventory(){
  const items=new Map(),a=archives()
  const {stages,programs}=training(items)
  continuations(items,stages,a)
  menuTrials(items,a)
  adaptive(items,a)
  campaigns(items,a)
  frontiers(items,stages,a)
  for(const {item,arm,hash} of programs)record(item,'program/'+arm,hash)
  const exceptions=[...items.values()].flatMap(t=>t.exceptions)
  const early=earlyInput()
  for(const t of early.tasks)items.set(idOf(t),{id:idOf(t),...t})
  for(const t of early.wins)items.set(idOf(t),{id:idOf(t),...t,win:true})
  const games=[...items.values()].sort((x,y)=>x.stage-y.stage||x.i-y.i).map(
    ({id,stage,i,origin,win=false,source=null,hash=null,overBudget=false})=>
      ({id,stage,i,origin,win,source,hash,overBudget}))
  const summary=Array.from({length:8},(_,k)=>{
    const stage=k+1,rows=games.filter(t=>t.stage===stage)
    assert.deepEqual(rows.map(t=>t.i),Array.from({length:128},(_,i)=>i))
    const won=rows.filter(t=>t.win).length
    return {stage,maps:rows.length,won,remaining:rows.length-won,
      overBudget:rows.filter(t=>t.overBudget).length,
      program:rows.filter(t=>t.source?.startsWith('program')).length}
  })
  const tasks=games.filter(t=>!t.win).map(({stage,i,origin})=>({stage,i,origin}))
  const hash=digest({stream:0,end,frozen,early:early.hash,games,exceptions})
  assert.equal(hash,'7efdb5f19ec6837469a1fe25501b912530490f06d4a2da4d2f53bf20a0f870e0',
    'Changed pre-relay evidence or assignment')
  return {hash,games,summary,tasks,exceptions}
}
