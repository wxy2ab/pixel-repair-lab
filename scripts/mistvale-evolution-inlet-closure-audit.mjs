// Read-only audit of closed SEARCH visits. Never issue a controller
// decision. Native validation replays the stored commands of wins only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {root,revision} from './mistvale-evolution-inlet-closure.mjs'
import {root as prior,revision as survey,first,last,inspect,roster} from './mistvale-evolution-inlet-closure-survey.mjs'
import {order,priority,critical,propose,learn} from './mistvale-evolution-inlet-closure-rank.mjs'
import {tactics} from './mistvale-evolution-inlet-closure-policy.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

const ranks=(a,b)=>order(b)[0].score-order(a)[0].score
const path=(m,s)=>join(root,m.i+'-'+s)
const has=(d,k)=>existsSync(join(d,k+'.json'))
const same=(a,b)=>assert.deepEqual(a,b)
const count=(ts,f)=>ts.filter(f).length

export function outcome(before,after){
  if(!before.win)return after.win?'rescued':'failed'
  if(!after.win)return 'lost'
  const r=before.rounds-after.rounds,l=before.losses-after.losses
  if(!r&&!l)return 'equal'
  if(r>=0&&l>=0)return 'improved'
  return r<=0&&l<=0?'worse':'trade'
}
export function prefixes(before,after,seat,p,orders){
  const {offset,round,step,action,was,method}=p
  assert.ok(Number.isSafeInteger(step)&&step>=0&&Number.isSafeInteger(offset)&&offset>=step)
  assert.ok(tactics.includes(method)&&round>=4)
  same([before.terrain,before.combat],[after.terrain,after.combat])
  same(before.trace[offset],[seat,round,was])
  same(after.trace[offset],[seat,round,action])
  assert.notDeepEqual(action,was)
  same(before.trace.slice(0,offset),after.trace.slice(0,offset))
  const first=before.trace.findIndex(([k,r])=>k===seat&&r===round)
  assert.equal(first,offset-step)
  for(let j=first;j<offset;j++)same(before.trace[j].slice(0,2),[seat,round])
  const issued=orders.find(e=>e.offset===offset)
  assert.ok(issued)
  same([issued.round,issued.action,issued.why],[round,action,method])
}
export function receiptOf(one,seat){
  const {data,orders,calls,observations}=one
  same(data.repairs,[])
  same(calls,orders.map(()=>null))
  assert.equal(orders.length,data.result.commands.length)
  assert.equal(data.combat,data.combat>>>0)
  for(const [s,list] of orders.entries()){
    if(s!==seat)assert.equal(list.length,0)
    let last=-1
    for(const t of list){
      assert.ok(Number.isSafeInteger(t.offset)&&t.offset>last)
      same(data.trace[t.offset],[s,t.round,t.action])
      last=t.offset
    }
  }
  for(const e of observations)assert.equal(data.trace[e.offset]?.[0],seat)
  return {hash:data.hash,n:data.trace.length,orderCount:count(data.trace,t=>t[2].kind==='order'),
    repairs:0,windows:null}
}
function validate(item,map,seat,expected,link){
  const {one}=item
  same([item.link,one.data.terrain,one.orders.length],[link,map.terrain,map.players])
  same(terminal(one.data,seat),expected)
  same(receiptOf(one,seat),item.receipt)
}
// The selected proposal must match its parent's critical turn and the
// pre-trial model, including stale, score and failure history. Exhaustive
// re-generation of all unchosen candidates belongs to the full verifier.
function validatePoint(t,study,edits,attempts,model){
  const p=t.proposal
  const turn=critical(study,edits).find(v=>v.round===p.round)
  assert.ok(turn)
  const {received,attacks,least,remaining,damage}=turn
  const goal=['retreat','wall','cover'].includes(p.method)?'protect':
    ['volley','rush'].includes(p.method)?'strike':'support'
  same([p.offset,p.priority,p.previous,p.goal],[turn.offset+p.step,priority(turn),
    {received,attacks,least,remaining,damage},goal])
  same(p,propose([p],model,attempts,t.before.hash))
  same(t.edits,[...edits,{round:p.round,step:p.step,method:p.method}].sort((a,b)=>a.round-b.round))
}
function training(t,visit,players,kind){
  const {method,round,step,goal,priority,previous,direct,stale,value,offset}=t.proposal
  const {before,after}=t
  return {visit,i:t.i,seat:t.seat,label:t.label,from:t.from,link:t.link,prior:t.prior,offset,
    // These features use a completed parent and are for offline search
    // ranking only. Keep branch outcomes strictly on the target side.
    x:{players,arm:t.arm,method,round,step,goal,priority,previous,direct,stale,value,
      depth:t.edits.length,parentWon:before.win,parentTimeout:before.timeout,
      parentRounds:before.rounds,parentLosses:before.losses},
    y:{kind,accepted:t.accepted,win:after.win,novel:t.novel,timeout:after.timeout,
      rounds:after.rounds,losses:after.losses,hash:after.hash}}
}
export function aggregate(rows){
  const countKind=kind=>count(rows,t=>t.y.kind===kind)
  const gained=rows.filter(t=>t.y.kind==='improved')
  return {attempts:rows.length,novel:count(rows,t=>t.y.novel),wins:count(rows,t=>t.y.win),
    rescued:countKind('rescued'),failed:countKind('failed'),improved:gained.length,
    equal:countKind('equal'),trade:countKind('trade'),worse:countKind('worse'),lost:countKind('lost'),
    timeout:count(rows,t=>t.y.timeout),prefixCommands:rows.reduce((n,t)=>n+t.offset,0),
    commands:rows.reduce((n,t)=>n+(t.commands??0),0),
    savedRounds:gained.reduce((n,t)=>n+t.x.parentRounds-t.y.rounds,0),
    savedLosses:gained.reduce((n,t)=>n+t.x.parentLosses-t.y.losses,0)}
}
function collect(M,stage,page,v,visit,key,model){
  const {seat,i,index,j,players}=page.job
  const map=stage.plan.maps.find(t=>t.i===i),row=stage.rows[j],folder=path(map,seat)
  same([row.i,row.seat,row.group,map.players],[i,seat,'leaders/limited/'+players,players])
  same(Object.keys(row.results).sort(),['base','caravan','foundry','guild','line'])
  const known=new Set(),sources=new Map()
  for(const [arm,result] of Object.entries(row.results)){
    assert.ok(!result.win)
    const item=artifact(stage,j,arm)
    validate(item,map,seat,result,row.links[arm])
    if(known.has(result.hash))continue
    const study=page.studies[sources.size]
    same([study.arm,study.link,study.y],[arm,item.link,result])
    const {outAt}=item.one.data.result
    same([study.out,study.alive],[outAt[seat],outAt[seat]==null])
    const starts=[]
    for(const [offset,[side,round]] of item.one.data.trace.entries())
      if(side===seat&&starts.at(-1)?.[0]!==round)starts.push([round,offset])
    same(study.turns.map(t=>[t.round,t.offset]),starts)
    sources.set(arm,{item,study,edits:[],arm})
    known.add(result.hash)
  }
  assert.equal(sources.size,page.studies.length)
  const arms=order(page).map(t=>t.arm),attempts=[],labels=[],wins=[],hits=[]
  let previous=-1,since=0,deadline=4,best
  same(v.labels,Array.from({length:v.labels.length},(_,k)=>'try'+(k+1)))
  for(const label of v.labels){
    assert.ok(attempts.length<Math.min(8,deadline))
    const t=get(folder,label),a=arms.indexOf(t.arm)
    assert.ok(a>=0&&a>=previous)
    if(a!==previous){previous=a;since=0}
    assert.ok(best?best.arm===t.arm:since<2)
    const parent=best??sources.get(t.arm)
    same([t.i,t.seat,t.label,t.prior,t.from,t.before],[i,seat,label,digest(model),parent.item.link,parent.study.y])
    const item=verified(folder,key,map,seat,label)
    validate(item,map,seat,t.after,t.link)
    validatePoint(t,parent.study,parent.edits,attempts,model)
    prefixes(parent.item.one.data,item.one.data,seat,t.proposal,item.one.orders[seat])
    const kind=outcome(t.before,t.after),accepted=kind==='rescued'||kind==='improved'
    same([t.accepted,t.novel],[accepted,!known.has(t.after.hash)])
    if(t.after.win){
      same(check(M,map,item.one,seat),item.receipt)
      wins.push({index,i,seat,label,arm:t.arm,link:t.link,kind,edits:t.edits,
        rounds:t.after.rounds,losses:t.after.losses,hash:t.after.hash})
    }
    attempts.push(t)
    since++
    if(accepted){
      hits.push(label)
      deadline=Math.max(deadline,attempts.length+2)
      const survey=attempts.length<v.labels.length?inspect(map,seat,item.one.data):{}
      best={arm:t.arm,edits:t.edits,item,study:{y:t.after,...survey}}
    }
    known.add(t.after.hash)
    labels.push({...training(t,visit,players,kind),commands:t.after.actions})
    learn(model,t)
  }
  same([v.hash,v.hits],[digest(attempts),hits])
  return {labels,wins,chosen:wins.find(t=>t.label===hits.at(-1))}
}
export function audit(limit){
  const input=stages(first,last),jobs=roster(input)
  const surveyPlan=get(prior,'plan'),plan=get(root,'plan')
  same(surveyPlan,{revision:survey,split:'search',stamps:input.map(t=>t.stamp),jobs})
  same(plan,{revision,split:'search',origin:digest(surveyPlan),window:8,size:jobs.length})
  const key=digest(plan)
  const files=readdirSync(root).filter(t=>/^visit-\d+\.json$/.test(t)).sort((a,b)=>parseInt(a.slice(6))-parseInt(b.slice(6)))
  same(files,Array.from({length:files.length},(_,k)=>'visit-'+(k+1)+'.json'))
  const n=limit??files.length
  assert.ok(files.length<=jobs.length&&Number.isSafeInteger(n)&&n>=0&&n<=files.length,'Visit not sealed')
  let origin=plan.origin,chain=key
  const pages=[],need=has(prior,'summary')?jobs.length:Math.min(jobs.length,Math.ceil(n/plan.window)*plan.window)
  for(let j=0;j<need;j++){
    const p=get(prior,'seat-'+(j+1))
    same([p.chain,p.job],[origin,jobs[j]])
    origin=digest(p)
    pages.push(p)
  }
  if(need===jobs.length&&has(prior,'summary'))same(get(prior,'summary'),{chain:origin,n:need})
  const visits=[]
  for(let j=0;j<need;j+=plan.window)visits.push(...pages.slice(j,j+plan.window).sort(ranks))
  const M=native(),undo=installKnownForts(M)
  const model={},labels=[],wins=[],chosen=[],empty=[]
  const stats={seats:0,attempts:0,novel:0,rescued:0,improved:0,empty:0}
  try{
    for(let z=0;z<n;z++){
      const page=visits[z],visit=z+1,v=get(root,'visit-'+visit)
      same([v.chain,v.job,v.source],[chain,page.job,digest(page)])
      const result=collect(M,input[v.job.index-first],page,v,visit,key,model)
      labels.push(...result.labels)
      wins.push(...result.wins)
      if(result.chosen)chosen.push(result.chosen)
      if(!result.labels.length)empty.push(v.job)
      stats.seats++
      stats.attempts+=result.labels.length
      stats.novel+=count(result.labels,t=>t.y.novel)
      stats.rescued+=Number(!!result.chosen)
      stats.improved+=count(result.labels,t=>t.y.kind==='improved')
      stats.empty+=Number(!result.labels.length)
      same([v.stats,v.model],[stats,model])
      chain=digest(v)
    }
    const complete=n===jobs.length&&has(root,'summary')
    if(complete)same(get(root,'summary'),{key,chain,stats,model})
    const by=f=>Object.fromEntries([...Map.groupBy(labels,f)].map(([k,ts])=>[k,aggregate(ts)]))
    const summary={revision,key,chain,split:'search',total:jobs.length,complete,stats,
      outcomes:aggregate(labels),byMethod:by(t=>t.x.method),byPlayers:by(t=>t.x.players),
      byParent:by(t=>t.x.parentWon?'refine':'rescue'),nativeWins:wins.length,empty,chosen,
      labels:digest(labels),model:digest(model)}
    return {summary,labels,wins,model}
  }finally{undo()}
}
if(import.meta.main){
  const args=process.argv.slice(2),labels=args.includes('--labels'),options=args.filter(t=>t!=='--labels')
  assert.ok(options.length<=1&&(!options.length||/^\d+$/.test(options[0])))
  const result=audit(options.length?Number(options[0]):undefined)
  console.log(JSON.stringify(labels?result:result.summary))
}
