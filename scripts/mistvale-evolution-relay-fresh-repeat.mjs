// Prospective matched comparison. Seal all picks before any continuation
// is played. Deduplicate computation without moving a selector's budget.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {describe,simulate} from './mistvale-evolution-relay-games.mjs'
import {better} from './mistvale-evolution-relay-learn.mjs'
import {replay} from './mistvale-evolution-relay-fresh-polish.mjs'
import {features} from './mistvale-evolution-relay-fresh-rank.mjs'
import {root} from './mistvale-evolution-relay-fresh-index.mjs'
import {index,polish,upstream,setup,sealed} from './mistvale-evolution-relay-fresh-repeat-input.mjs'
import {selectors,freeze} from './mistvale-evolution-relay-fresh-repeat-policy.mjs'

const revision=version([import.meta.url,...['fresh-repeat-policy','fresh-repeat-input','fresh-polish',
  'fresh-rank','fresh-index','fresh-source','focus','learn','policy','games','tactics']
  .map(n=>'mistvale-evolution-relay-'+n+'.mjs')])
const protocol={revision,index,polish,split:'search',selectors,penalty:160,visits:'accepted in upstream order'}
export const key=digest(protocol),dir=join(root,'repeat',key)
function waiting(){
  try{
    const pid=read(join(upstream,'trainer.pid'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){
    if(e.code==='ENOENT'||e.code==='ESRCH')return false
    throw e
  }
}
export function pickWinner(parent,results){
  let winner=parent
  for(const t of results)if(t.win&&better(t,winner))winner=t
  return winner
}
function attempt(M,shared,request,input,route,position,verify,closed){
  const {proposal}=route.options[position]
  const {proof,jobFor,parent,seen}=input
  const job=jobFor(proposal.program),file=join(dir,route.task.id,'option-'+position+'.json.gz')
  const play=()=>simulate(shared,proof,job)
  if(!existsSync(file)){
    assert.ok(!verify&&!closed,'Missing sealed result')
    const data=play()
    compress(file,{request,position,job,data,link:digest([job,data])})
  }
  const saved=packed(file)
  assert.deepEqual([saved.request,saved.position,saved.job],[request,position,job])
  const {data,link}=saved
  const game=describe(job,proof,data,link)
  const receipt=replay(M,proof,data,parent.combat)
  const known=seen.has(game.hash),improved=game.win&&better(game,parent)
  assert.ok(!improved||!known)
  if(verify||improved&&!closed)assert.equal(digest([job,play()]),link)
  const item={position,link,program:job.program,...receipt,known,improved}
  write(join(dir,route.task.id),'check-'+position,{request,item},verify||closed)
  return item
}
function comparePanel(M,shared,route,input,verify,closed){
  const request=digest(route),results=[],feedback=[]
  const {parent,proof}=input
  const positions=[...new Set(Object.values(route.selected??{}))]
  for(const j of positions)results.push(attempt(M,shared,request,input,route,j,verify,closed))
  const seen=new Set()
  for(const t of results){
    if(t.known||seen.has(t.hash))continue
    seen.add(t.hash)
    const x=features(parent.events,route.options[t.position].proposal,proof.row.config)
    feedback.push({id:route.task.id,hash:t.hash,from:'repeat',x,y:t.improved})
  }
  const winner=pickWinner(parent,results)
  const accepted=winner!==parent
  const report={request,results,novel:seen.size,accepted,best:accepted?winner:route.previous}
  return {report,feedback}
}

export async function run({verify=false,preview=false,follow=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([verify,preview,follow].filter(Boolean).length<=1)
  const {plan,samples,recover,shared}=setup(),M=runtime(),undo=installKnownForts(M)
  const release=verify||preview?()=>{}:lock(dir)
  let cursor=0,chain=key
  const stats={done:0,improved:0,plays:0,novel:0,exhausted:[],
    methods:Object.fromEntries(selectors.map(k=>[k,{wins:0,improved:0,sameAsOriginal:0}]))}
  try{
    if(!preview)write(dir,'protocol',protocol,verify)
    console.log(JSON.stringify({key,pid:process.pid,history:samples.length}))
    while(true){
      const active=follow&&waiting()
      const visits=sealed(plan)
      for(;cursor<visits.length;cursor++){
        const visit=visits[cursor],task=visit.task
        const name='panel-'+(stats.done+1),closed=existsSync(join(dir,name+'.json'))
        if(verify&&visit.accepted&&!closed)return stats
        const input=recover(visit)
        if(visit.accepted){
          const {parent,history,model,proof,step}=input
          const selected=freeze(samples,task,history,model,proof.row.config,step)
          const route={key,chain,cursor:cursor+1,upstream:digest(visit),previous:visit.winner,...selected}
          if(preview||!closed)console.log(JSON.stringify({id:task.id,visit:cursor+1,
            training:route.training,choices:route.options.length,picks:route.selected}))
          if(preview)return route
          assert.equal(parent.link,route.previous.link)
          write(join(dir,task.id),'route',route,verify||closed)
          const {report,feedback}=comparePanel(M,shared,route,input,verify,closed)
          const panel={chain,id:task.id,cursor:cursor+1,selected:route.selected,...report}
          write(dir,name,panel,verify||closed)
          chain=digest(panel)
          // Feedback becomes available only after all arms are committed.
          samples.push(...feedback)
          stats.done++
          stats.improved+=Number(report.accepted)
          stats.plays+=report.results.length
          stats.novel+=report.novel
          if(!route.selected)stats.exhausted.push(task.id)
          else for(const k of selectors){
            const g=report.results.find(t=>t.position===route.selected[k])
            stats.methods[k].wins+=Number(g.win)
            stats.methods[k].improved+=Number(g.improved)
            stats.methods[k].sameAsOriginal+=Number(route.selected[k]===0)
          }
          if(!verify&&!closed)save(join(dir,'progress.json'),{key,chain,cursor:cursor+1,...stats})
          console.log(JSON.stringify({id:task.id,accepted:report.accepted,...stats}))
        }
        samples.push(...input.feedback)
      }
      if(cursor===plan.tasks.length){
        if(!preview)write(dir,'summary',{key,chain,...stats},verify)
        break
      }
      if(!active)break
      await delay(30000)
    }
    return stats
  }finally{undo();release()}
}
if(import.meta.main){
  const options=Object.fromEntries(['verify','preview','follow'].map(k=>[k,{type:'boolean'}]))
  setPriority(constants.priority.PRIORITY_LOW)
  await run(parseArgs({options}).values)
}
