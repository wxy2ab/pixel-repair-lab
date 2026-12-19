// The SEARCH book is append-only. It verifies recorded commands, never plays a game.
// sweep optimizes relative to its own incumbent. This archive also keeps wins that
// trade rounds for losses, even if the sweep did not accept them as replacements.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {digest,get,home,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {audit,divergence} from './mistvale-evolution-inlet-lance-breakwater-evidence.mjs'
import {stream,root as sweep} from './mistvale-evolution-inlet-lance-breakwater-sweep.mjs'
import {loadParent} from './mistvale-evolution-inlet-lance-breakwater-source.mjs'
import {rank,reward} from './mistvale-evolution-inlet-lance-breakwater-search.mjs'
import {validateTrial} from './mistvale-evolution-inlet-lance-breakwater-game.mjs'
import {menu} from './mistvale-evolution-inlet-lance-breakwater-policy.mjs'

const eq=assert.deepEqual
const sweepKey='503d4d8a2a55ec671571002699c188a5d7020da56dc47091d2e71eebb551776a'
export const revision=version([...sources('mistvale-evolution-inlet-lance-breakwater-book.mjs')].sort())
export const root=join(home,'lance-breakwater-book',revision)
const trials=join(sweep,'trials')
const local=f=>relative(home,f).replaceAll('\\','/')
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const hash=/^[a-f0-9]{64}$/
const id=t=>t.i+'/'+t.seat
const count=(a,p)=>a.filter(p).length
const manifest=()=>({revision,split:'search',panel:9,sweep:sweepKey,seats:258,maps:182,
  protocol:'All wins. Deduplicate only within physical seat and exact command hash. Minimize rounds and losses jointly.'})

function valid(y,seat){
  assert.match(y.hash,hash)
  assert.ok(Number.isSafeInteger(y.rounds)&&y.rounds>0&&Number.isSafeInteger(y.losses)&&y.losses>=0)
  assert.ok(Number.isSafeInteger(y.actions)&&y.actions>0)
  eq(typeof y.timeout,'boolean')
  eq(y.win,y.winner===seat)
  assert.ok(!(y.win&&y.timeout))
}
const dominates=(a,b)=>a.rounds<=b.rounds&&a.losses<=b.losses&&(a.rounds<b.rounds||a.losses<b.losses)
export function pareto(wins){
  return wins.filter(t=>!wins.some(q=>dominates(q,t)))
    .sort((a,b)=>a.rounds-b.rounds||a.losses-b.losses||a.hash.localeCompare(b.hash))
}
export function include(seat,y,diff,source){
  valid(y,seat.seat)
  assert.ok(y.win&&diff&&diff.offset>=0&&diff.round>0)
  const old=seat.wins.find(t=>t.hash===y.hash)
  if(old){
    const {sources,...prior}=old
    eq(prior,{...y,diff})
    if(!sources.some(t=>digest(t)===digest(source)))sources.push(source)
  }else seat.wins.push({...y,diff,sources:[source]})
  seat.frontier=pareto(seat.wins).map(t=>t.hash)
}

// 'remaining' always refers to the specific Harbor parent and the sweep menu.
// Historical names like focus or screen can denote different controllers.
export function pending(seats){
  const tasks=seats.map(t=>{
    const tried=new Set(t.attempts.map(q=>q.arm))
    const remaining=menu.filter(a=>!tried.has(a))
    const won=t.wins.length>0
    return {k:t.k,i:t.i,seat:t.seat,terrain:t.terrain,parent:t.arm,goal:t.goal,n:t.n,
      type:won?'polish':'rescue',status:!remaining.length?'expand':t.stopped?'revisit':'scheduled',
      remaining,frontier:t.frontier,
      afterR5:won&&t.wins.some(y=>y.diff.round>5)}
  })
  return tasks.sort((a,b)=>Number(a.type==='polish')-Number(b.type==='polish')||a.k-b.k)
}
function stats(seats){
  const wins=seats.flatMap(t=>t.wins),rescued=seats.filter(t=>t.wins.length)
  const bySweep=t=>t.attempts.some(a=>a.y.win)
  const byPast=t=>t.wins.some(w=>w.sources.some(a=>a.kind==='history'))
  const total=seats.flatMap(t=>t.attempts)
  return {seats:seats.length,maps:new Set(seats.map(t=>t.i)).size,solved:rescued.length,
    unsolved:seats.length-rescued.length,history:count(seats,byPast),sweep:count(seats,bySweep),
    added:count(seats,t=>bySweep(t)&&!byPast(t)),overlap:count(seats,t=>bySweep(t)&&byPast(t)),
    afterR5:count(rescued,t=>t.wins.some(w=>w.diff.round>5)),unique:wins.length,
    frontier:seats.reduce((n,t)=>n+t.frontier.length,0),multiple:count(rescued,t=>t.frontier.length>1),
    played:total.length,changed:count(total,t=>t.diff!==null),actions:total.reduce((n,t)=>n+t.y.actions,0),
    exhausted:count(seats,t=>!t.wins.length&&t.attempts.length===menu.length)}
}
function baseline(rows){
  const {wins,summary}=audit()
  const seats=rows.map((r,k)=>({k,i:r.i,seat:r.seat,n:r.n,goal:r.view.c.goal,terrain:r.terrain,arm:r.arm,
    b:r.b,prefix:r.prefix,offset:r.offset,wins:[],frontier:[],attempts:[],stopped:false}))
  const bySeat=new Map(seats.map(t=>[id(t),t]))
  eq([seats.length,bySeat.size,summary.seats],[258,258,258])
  for(const [key,group] of Map.groupBy(wins,id)){
    const s=bySeat.get(key),r=rows[s.k],{ref}=loadParent(r)
    for(const t of group){
      eq([t.terrain,t.n,t.win],[s.terrain,s.n,true])
      const q=packed(join(home,t.file)),game=q.one.data,y=terminal(game,s.seat)
      eq([q.link??q.seal,digest([q.request,q.one,q.receipt]),q.receipt.hash,q.receipt.repairs],
        [t.link,t.link,t.hash,0])
      eq([y.hash,y.actions,y.rounds,y.losses],[t.hash,t.actions,t.rounds,t.losses])
      const diff=divergence(ref.one.data,game,s.seat)
      include(s,y,diff,{kind:'history',name:t.name,arm:t.arm,file:t.file,link:t.link,
        prior:t.prior,reference:t.reference,originalDiff:t.diff,parent:ref.link})
    }
  }
  const a=stats(seats)
  eq([a.maps,a.history,a.unique],[182,31,57])
  return {source:digest(summary),seats}
}
function apply(seats,event){
  const {k,step,attempt}=event,s=seats[k]
  if(!attempt){assert.ok(s.stopped);return}
  const {arm,y,diff,link,original,file}=attempt
  assert.ok(!s.stopped&&menu.includes(arm)&&!s.attempts.some(t=>t.arm===arm))
  valid(y,s.seat)
  if(diff)assert.ok(diff.offset>=s.offset&&diff.round>=5)
  else eq(y,s.b)
  if(y.win)include(s,y,diff,{kind:'sweep',step,arm,link,parent:original,file})
  if(s.attempts.some(t=>t.y.win))s.stopped=true
  s.attempts.push(attempt)
}
function receipts(r,ticket,step){
  const key=digest(ticket),{seat}=r,{m,ref}=loadParent(r),arm=ticket.arm
  const q=verified(trials,key,m,seat,arm)
  const outcome={link:q.link,original:ref.link,...validateTrial(r,ref.one.data,q.one)}
  const {link,original,y,off,first,count}=outcome
  eq([q.receipt.hash,q.receipt.repairs,q.receipt.n],[y.hash,0,y.actions])
  const diff=off===null?null:divergence(ref.one.data,q.one.data,seat)
  eq(diff?.offset??null,off)
  return {outcome,attempt:{step,arm,y,link,original,diff,first,count,file:local(path(trials,m,seat,arm))}}
}

// Reconstruct the upstream order and its reward update on local data only.
// Consume closed steps in sequence. Never inspect a pending commitment.
function advance(ctx,step,prior){
  const {state,rows,jobs,history,total}=ctx
  const {k,p}=jobs[step],r=rows[k],s=history[k],chain=ctx.chain
  const page=get(sweep,'closed-'+step)
  eq([page.chain,page.step,page.k,page.p],[chain,step,k,p])
  let attempt=null,record=null
  if(!s.stopped){
    eq(s.tried.length,p)
    const order=rank(state,r,s.tried,s.best.win),arm=order.arm
    const ticket={step,k,p,i:r.i,seat:r.seat,arm,order,chain,row:digest(r),prior:ctx.hash,best:s.best}
    eq(get(trials,'commit-'+step),ticket)
    const result=get(trials,'outcome-'+step),{y,link,off}=result
    if(prior){
      // On restart validate the committed receipt against the previous book.
      // --verify and every new step additionally reopen both full trajectories.
      attempt=prior.attempt
      eq([attempt.step,attempt.arm,attempt.y,attempt.link,attempt.original,attempt.diff?.offset??null,attempt.first,attempt.count],
        [step,arm,y,link,result.original,off,result.first,result.count])
    }else{
      const proof=receipts(r,ticket,step)
      eq(proof.outcome,result)
      attempt=proof.attempt
    }
    const hit=reward(state,r,order,s.best,y)
    if(s.best.win)s.stopped=true
    if(hit){
      if(s.best.win)total.polished++
      else total.rescued++
      s.win={step,arm,link};s.best=y
    }
    if(!p)total.visited++
    total.played++;total.changed+=+(off!==null);total.actions+=y.actions
    s.tried.push(arm);ctx.hash=digest(state)
    record={key:digest(ticket),arm,y:digest(result),off,hit,win:y.win,best:s.win,explore:order.explore}
  }
  eq(page,{step,k,p,chain,record,state:ctx.hash,total})
  ctx.chain=digest(page)
  return {step,k,seal:ctx.chain,attempt}
}

function steps(dir,prefix){
  const re=new RegExp('^'+prefix+'-(\\d+)\\.json$')
  const files=readdirSync(dir).map(t=>re.exec(t)).filter(Boolean).map(m=>+m[1]).sort((a,b)=>a-b)
  for(const [j,n] of files.entries())eq(n,j,'Missing '+prefix+' step '+j)
  return files.length
}
function openBook(){
  const base=get(root,'base'),plan=get(root,'plan')
  eq(plan,{...manifest(),base:digest(base)})
  eq(digest(get(sweep,'plan')),sweepKey)
  return {seats:base.seats,through:0,key:digest(plan),chain:sweepKey}
}
function append(book,event,verify){
  const {seats,through,key}=book
  eq(event.step,through)
  apply(seats,event)
  const data={previous:key,event,seat:digest(seats[event.k])}
  const out={key:digest(data),...data}
  save(root,'entry-'+through,out,verify)
  book.key=out.key;book.through++;book.chain=event.seal
}
function snapshot(book){
  const {key,seats,through}=book
  return {key,through,summary:stats(seats),seats,pending:pending(seats)}
}
export function read(){
  const book=openBook(),limit=steps(root,'entry')
  for(let i=0;i<limit;i++){
    const page=get(sweep,'closed-'+i),{event}=get(root,'entry-'+i)
    eq([page.step,page.k,page.chain,digest(page)],[i,event.k,book.chain,event.seal])
    if(page.record)eq([page.record.arm,page.record.win,page.record.off],
      [event.attempt.arm,event.attempt.y.win,event.attempt.diff?.offset??null])
    else eq(event.attempt,null)
    append(book,event,true)
  }
  return snapshot(book)
}
const status=({key,through,summary})=>({root,key,through,summary})
export async function run(mode){
  assert.ok(['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify',unlock=verify?()=>{}:lock(root)
  try{
    const ctx=stream(),{plan,rows,jobs}=ctx
    eq([digest(plan),get(sweep,'plan'),rows.length,plan.limit],[sweepKey,plan,258,1548])
    const base=verify||!exists(root,'base')?baseline(rows):get(root,'base')
    save(root,'base',base,verify)
    save(root,'plan',{...manifest(),base:digest(base)},verify)
    const book=openBook()
    eq(book.seats.map(t=>[t.i,t.seat,t.arm,t.terrain,t.b,t.offset,t.prefix]),
      rows.map(t=>[t.i,t.seat,t.arm,t.terrain,t.b,t.offset,t.prefix]))
    const existing=steps(root,'entry')
    assert.ok(existing<=jobs.length)
    Object.assign(ctx,{history:rows.map(r=>({tried:[],best:r.b,stopped:false,win:null})),
      total:{visited:0,played:0,changed:0,rescued:0,polished:0,actions:0},chain:sweepKey,hash:plan.initial})
    let reported=-1
    for(;;){
      const live=steps(sweep,'closed'),limit=verify?existing:live
      assert.ok(live>=Math.max(existing,book.through)&&live<=jobs.length)
      while(book.through<limit){
        const j=book.through
        if(!verify&&existsSync(join(root,'STOP')))return snapshot(book)
        const prior=!verify&&j<existing?get(root,'entry-'+j).event:null
        const event=advance(ctx,j,prior)
        append(book,event,verify||j<existing)
        if((j+1)%12===0||j+1===jobs.length){
          const summary=stats(book.seats)
          eq([summary.sweep,summary.played,summary.actions],[ctx.total.rescued,ctx.total.played,ctx.total.actions])
          save(root,'progress-'+j,{key:book.key,through:j+1,summary},verify)
        }
      }
      if(reported!==book.through){
        console.log(JSON.stringify(status(snapshot(book))))
        reported=book.through
      }
      if(book.through===jobs.length){
        if(exists(sweep,'summary')){
          const seal=get(sweep,'summary')
          eq(seal,{chain:ctx.chain,total:ctx.total,hash:ctx.hash})
          const end={key:book.key,through:book.through,chain:ctx.chain,summary:stats(book.seats)}
          save(root,'summary',end,verify)
          return snapshot(book)
        }
      }
      if(mode!=='--follow'||existsSync(join(root,'STOP')))return snapshot(book)
      await wait(20000)
    }
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]
  if(mode==='--status')console.log(JSON.stringify({...status(read()),alive:alive(root)}))
  else if(mode==='--pending')console.log(JSON.stringify(read().pending))
  else await run(mode)
}
