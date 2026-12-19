import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home} from './mistvale-evolution-sequence-source.mjs'
import {book,setup} from './mistvale-evolution-sequence-games.mjs'
import {design,decide,fit,flexible} from './mistvale-evolution-sequence-stop.mjs'

const revision=version([import.meta.url,...['sequence-stop','sequence-games','sequence-plan','sequence-driver',
  'campaign-stats','rendezvous-play','pivot-learn','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function data(db,t,k){
  const {request,game,link}=packed(join(db.dir,k,t.i+'-'+t.seat+'.json.gz'))
  assert.equal(link,t.trials[k].link)
  assert.equal(link,digest([request,game]))
  return game.data
}
export function decision(db,t,head){
  const {i,seat,players,results:r}=t
  const a=t.trials.solo?.info,b=t.trials.team?.info
  const eligible=!!(a?.changed&&a.sent.at(-1)?.kind==='attack'&&b.steps[1])
  let choice='team',offset=null,x=null
  if(eligible){
    const old=data(db,t,'solo'),full=data(db,t,'team')
    const event=old.events.filter(e=>e.stage==='sequence').at(-1)
    assert.deepEqual(event.action,a.sent.at(-1))
    offset=event.offset+1
    assert.deepEqual(full.trace.slice(0,offset),old.trace.slice(0,offset))
    assert.deepEqual(a.steps[0],b.steps[0])
    assert.equal(full.trace[offset][0],seat)
    assert.equal(b.steps[1].depth,2)
    x=design(a.steps[0],b.steps[1])
    choice=decide(head,a.steps[0],b.steps[1])
  }
  return {i,seat,players,eligible,choice,x,offset,results:{...r,adaptive:r[choice]}}
}
function check(M,fetch,db,t,target,head){
  const src=fetch(t),intent=frozen().model.x,log=[]
  const game=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,flexible(M,team,intent,head,e=>log.push(e)))
  })
  const entry=log[0]
  assert.equal(log.length,1)
  assert.equal(entry.choice,target.choice)
  assert.deepEqual(design(entry.first,entry.current),target.x)
  assert.deepEqual(game,data(db,t,target.choice))
  return {i:t.i,seat:t.seat,choice:target.choice,hash:game.hash}
}
function before(n,model,prev,verify){
  const plan={revision,n,prev,model:digest(model),source:setup(n).key}
  const key=digest(plan),dir=join(home,'stop',key)
  write(dir,'plan',plan,verify)
  write(dir,'before',model,verify)
  return {key,dir}
}
export function run(end,{verify=false,next=false,native=false}={}){
  assert.ok(Number.isInteger(end)&&end>=33&&end<=42)
  const M=runtime(),restore=installKnownForts(M),fetch=input(),all=[],history=[]
  try{
    let model={},prev=null
    for(let n=33;n<=end;n++){
      const {key,dir}=before(n,model,prev,verify),db=book(n)
      const rows=db.rows.map(t=>decision(db,t,model.after))
      if(native){
        const used=new Set(),checks=[]
        for(const [j,r] of rows.entries())if(r.eligible&&(!used.has(r.choice)||r.results.solo.win!==r.results.team.win)){
          checks.push(check(M,fetch,db,db.rows[j],r,model.after))
          used.add(r.choice)
        }
        write(dir,'native',checks,verify)
        console.log('checked',n,checks.length)
      }
      model=fit(model,rows)
      const summary={key,hash:digest(rows),model:digest(model),games:db.summary.hash,
        stop:rows.filter(t=>t.choice==='solo').length,eligible:rows.filter(t=>t.eligible).length}
      write(dir,'rows',rows,verify)
      write(dir,'after',model,verify)
      write(dir,'summary',summary,verify)
      prev=digest(summary)
      history.push(summary)
      all.push(...rows.map(t=>({...t,n})))
    }
    const plan={revision,end,history},key=digest(plan),dir=join(home,'stop-summary',key)
    const names=['base','solo','team','adaptive']
    const result={key,hash:digest(all),play:report(all,names),later:end>33?report(all.filter(t=>t.n>33),names):null}
    write(dir,'plan',plan,verify)
    write(dir,'rows',all,verify)
    write(dir,'summary',result,verify)
    console.log(JSON.stringify({key,full:result.play.all.arms,later:result.later?.all.arms,
      count:history.map(t=>[t.eligible,t.stop])}))
    if(next)console.log('frozen',end+1,before(end+1,model,prev,verify).key)
    return result
  }finally{restore()}
}
if(import.meta.main)run(Number(process.argv[2]),{verify:process.argv.includes('--verify'),
  next:process.argv.includes('--next'),native:process.argv.includes('--native')})
